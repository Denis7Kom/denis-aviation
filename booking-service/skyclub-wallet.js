import { appendWalletMovement, seedWalletHistory } from './wallet-history.js';
import { skyclubProgress, skyclubReward } from '../src/data/skyclub-economy.js';
import { skyclubPoints } from '../src/data/skyclub-points.js';
import { estimatedMinutes } from './fare.js';

export const walletPath = (uid) => `reservationUsers/${uid}/wallet/current`;
const eventPath = (uid, event) => `reservationUsers/${uid}/walletEvents/${event}`;

const legacyJourney = ({ status, reward }) => status === 'credited' && !reward;

export function openingWallet(journeys) {
  const historical = journeys.filter(legacyJourney);
  const legacyDurationMs = historical.reduce((sum, item) => sum + item.durationMs, 0);
  return {
    sm: skyclubPoints(legacyDurationMs),
    reservedSm: 0,
    xp: historical.reduce((sum, item) => sum + skyclubReward(item.durationMs).xp, 0),
    legacyDurationMs,
  };
}

export function walletSummary(wallet) {
  const { sm, reservedSm, xp, lastAward } = wallet;
  return { availableSm: sm - reservedSm, reservedSm, ...skyclubProgress(xp), lastAward };
}

// A manual completion with no observed start uses the duration saved by the trusted booking
// service. For legacy flights without a duration snapshot use the same estimate as scheduled sales.
export function completedReward(journey, flight, ticket) {
  if (flight.manualCompletion?.start !== 'planned') return skyclubReward(journey.durationMs);
  const minutes =
    flight.plannedMinutes ||
    ticket.skyclubPrice?.plannedMinutes ||
    ticket.filedMinutes ||
    estimatedMinutes(ticket.departure, ticket.arrival);
  return skyclubReward(minutes * 60_000);
}

export async function readWallet(tx, uid, enabled) {
  const [stored] = await tx.get(walletPath(uid));
  if (stored) return { stored, wallet: stored, opening: [] };
  if (!enabled) return null;
  const wallet = openingWallet(await tx.list(`reservationUsers/${uid}/journeys`));
  return {
    stored: null,
    wallet,
    opening: [
      tx.create(eventPath(uid, 'opening'), { action: 'opening', sm: wallet.sm, xp: wallet.xp }),
    ],
  };
}

export function walletWrites(tx, uid, state, next) {
  const write = state.stored ? tx.update : tx.create;
  return [...state.opening, write(walletPath(uid), next)];
}

export async function migrateWallet(store, uid, historyEpoch = '') {
  return store.transaction(async (tx) => {
    const [account, profile] = await tx.get(
      `reservationUsers/${uid}`,
      `reservationUsers/${uid}/profile/current`,
    );
    if (account?.removing || !profile) return { result: false, writes: [] };
    const state = await readWallet(tx, uid, true);
    if (state.stored && (!historyEpoch || state.wallet.history?.epoch === historyEpoch))
      return { result: false, writes: [] };
    let next = state.wallet;
    if (historyEpoch) {
      let rows;
      try {
        rows = state.stored ? await tx.recentWalletEvents(uid) : [];
      } catch (error) {
        // Retry conflicts via the existing transaction adapter. An unavailable optional
        // projection query must not hide an otherwise readable account.
        if (error?.code === 'ABORTED') throw error;
        return { result: false, writes: [] };
      }
      next = seedWalletHistory(state.wallet, historyEpoch, rows);
    }
    // Initializing history does not change tickets/journeys: preserve reconciliation read reuse.
    return { result: !state.stored, writes: walletWrites(tx, uid, state, next) };
  });
}

// Keep legacy rounding on the sum of historical durations when a credited old journey is corrected
// or reversed. New flights have a recorded per-flight award that can be reversed exactly.
export function applyReward(tx, uid, state, previous, next, event, now) {
  const wallet = state.wallet;
  const priorCredit = previous?.status === 'credited' ? previous : null;
  const legacy = priorCredit && !priorCredit.reward ? priorCredit.durationMs : 0;
  const legacyDurationMs = wallet.legacyDurationMs - legacy;
  const priorXp = priorCredit?.reward?.xp ?? (legacy ? skyclubReward(legacy).xp : 0);
  const priorSm =
    priorCredit?.reward?.sm ??
    skyclubPoints(wallet.legacyDurationMs) - skyclubPoints(legacyDurationMs);
  const reward = next.status === 'credited' ? next.reward : { sm: 0, xp: 0 };
  const sm = reward.sm - priorSm;
  const xp = reward.xp - priorXp;
  const award = { id: event, sm, xp, at: now };
  return [
    ...walletWrites(
      tx,
      uid,
      state,
      appendWalletMovement(
        wallet,
        {
          ...wallet,
          sm: wallet.sm + sm,
          xp: wallet.xp + xp,
          legacyDurationMs,
          ...(previous || (sm === 0 && xp === 0) ? {} : { lastAward: award }),
        },
        { id: event, action: previous ? 'review' : 'reward', sm, at: now },
      ),
    ),
    tx.create(eventPath(uid, event), { action: previous ? 'review' : 'reward', sm, xp, at: now }),
  ];
}
