// A private bounded projection of available SkyMiles, never the wallet authority.
export const HISTORY_SEED_LIMIT = 16;
const SIZE = 5;
const EPOCH = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const EVENT = /^[A-Za-z0-9_-]{1,256}$/;
const categories = [
  'booking',
  'seat-change',
  'refund',
  'reward',
  'review',
  'daily-spin',
  'recalculation',
];
const available = (wallet) => wallet.sm - wallet.reservedSm;
const integer = Number.isSafeInteger;
const positiveTime = (at) => integer(at) && at > 0;
const order = (a, b) => b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);
export function walletHistoryEpoch(env) {
  return env.SKYCLUB_WALLET_HISTORY === 'true' && EPOCH.test(env.SKYCLUB_WALLET_HISTORY_EPOCH ?? '')
    ? env.SKYCLUB_WALLET_HISTORY_EPOCH
    : '';
}
function validEntry(entry) {
  return (
    entry &&
    EVENT.test(entry.id ?? '') &&
    positiveTime(entry.at) &&
    categories.includes(entry.category) &&
    integer(entry.delta) &&
    entry.delta !== 0
  );
}
function validProjection(wallet, epoch) {
  const h = wallet?.history;
  return Boolean(
    h &&
    EPOCH.test(epoch) &&
    h.epoch === epoch &&
    h.schema === 1 &&
    integer(h.availableSm) &&
    h.availableSm === available(wallet) &&
    typeof h.partial === 'boolean' &&
    (!h.partial || (EVENT.test(h.cutoff?.id ?? '') && positiveTime(h.cutoff?.at))) &&
    Array.isArray(h.entries) &&
    h.entries.length <= SIZE &&
    h.entries.every(validEntry) &&
    (!h.partial || h.entries.every((entry) => order(entry, h.cutoff) <= 0)) &&
    new Set(h.entries.map(({ id }) => id)).size === h.entries.length &&
    h.entries.every((e, i) => !i || order(h.entries[i - 1], e) <= 0),
  );
}
// Returns null for a genuine zero available-balance change, throws on malformed ledger rows.
// Opening balances have no timestamp and are intentionally not a displayed transaction.
export function movement({ id, action, at, sm, reservedSm }) {
  if (!EVENT.test(id ?? '') || !positiveTime(at)) throw Error('wallet history event');
  let category;
  if (['reward', 'review', 'daily-spin', 'admin-adjustment'].includes(action)) {
    if (!integer(sm) || (reservedSm !== undefined && reservedSm !== 0))
      throw Error('wallet history event');
    category = action === 'admin-adjustment' ? 'recalculation' : action;
  } else if (['reserve', 'held', 'released', 'captured'].includes(action)) {
    if (!integer(reservedSm) || (sm !== undefined && !integer(sm)))
      throw Error('wallet history event');
    if (action === 'captured') {
      if (sm !== reservedSm || sm > 0) throw Error('wallet history capture');
      return null;
    }
    if (
      (sm ?? 0) !== 0 ||
      (action === 'reserve' && reservedSm <= 0) ||
      (action === 'released' && reservedSm > 0)
    )
      throw Error('wallet history hold');
    category = { reserve: 'booking', held: 'seat-change', released: 'refund' }[action];
  } else throw Error('wallet history event');
  const delta = (sm ?? 0) - (reservedSm ?? 0);
  if (!integer(delta)) throw Error('wallet history delta');
  return delta ? { id, at, category, delta } : null;
}
const invalid = (epoch) => ({ epoch, schema: 1, invalid: true });
export function seedWalletHistory(wallet, epoch, rows) {
  if (!EPOCH.test(epoch)) return wallet;
  try {
    if (!Array.isArray(rows) || rows.length > HISTORY_SEED_LIMIT || !integer(available(wallet)))
      throw Error('wallet history seed');
    const entries = rows.map(movement).filter(Boolean).sort(order).slice(0, SIZE);
    if (new Set(entries.map(({ id }) => id)).size !== entries.length)
      throw Error('wallet history seed');
    const partial = rows.length === HISTORY_SEED_LIMIT && entries.length < SIZE;
    const cutoff = partial ? [...rows].sort(order).at(-1) : null;
    return {
      ...wallet,
      history: {
        schema: 1,
        epoch,
        availableSm: available(wallet),
        entries,
        partial,
        ...(cutoff ? { cutoff: { id: cutoff.id, at: cutoff.at } } : {}),
      },
    };
  } catch {
    return { ...wallet, history: invalid(epoch) };
  }
}
export function appendWalletMovement(before, after, event) {
  // Before the account has been explicitly initialized, every existing wallet write is unchanged.
  const epoch = before.history?.epoch;
  if (!EPOCH.test(epoch ?? '')) return after;
  try {
    if (!validProjection(before, epoch)) throw Error('wallet history stale');
    const entry = movement(event);
    if (available(after) - available(before) !== (entry?.delta ?? 0))
      throw Error('wallet history delta');
    const entries = [...before.history.entries];
    // A transaction may commit after initialization but carry an earlier request time.
    // While seed coverage is partial, do not claim a row older than the verified cutoff.
    if (entry && (!before.history.partial || order(entry, before.history.cutoff) <= 0)) {
      if (entries.some(({ id }) => id === entry.id)) throw Error('wallet history duplicate');
      entries.push(entry);
      entries.sort(order);
    }
    const partial = before.history.partial && entries.length < SIZE;
    return {
      ...after,
      history: {
        schema: 1,
        epoch,
        availableSm: available(after),
        entries: entries.slice(0, SIZE),
        partial,
        ...(partial ? { cutoff: before.history.cutoff } : {}),
      },
    };
  } catch {
    return { ...after, history: invalid(epoch) };
  }
}
export function publicWalletHistory(wallet, epoch) {
  if (!validProjection(wallet, epoch)) return null;
  return {
    partial: wallet.history.partial,
    entries: wallet.history.entries.map(({ at, category, delta }) => ({ at, category, delta })),
  };
}
