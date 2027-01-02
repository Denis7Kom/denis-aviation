import { publicWalletHistory } from './wallet-history.js';
import { POLICY_VERSION } from '../src/data/policy-version.js';
import { accountSummary, eligibleFlight } from './loyalty.js';
import { routeKm } from './fare.js';
import { rankingDirtyWrite, refreshPublicEntry } from './ranking.js';
import { recorded } from './flight-track.js';
import { withTransfers } from './connections.js';
import { currentTicket, readBookingRows } from './prebooking.js';
import { dailySpinStatus } from './daily-spin.js';
import { reportFailure } from './diagnostics.js';
import { listed, SCHEDULE_PATH } from './schedule.js';
import { CREDITS_PATH } from './tracker.js';
import { ticketCourse } from './ticket-course.js';
import { captureSkyMiles, flownEvidence } from './skyclub-booking.js';
import {
  applyReward,
  completedReward,
  migrateWallet,
  openingWallet,
  readWallet,
  walletPath,
  walletSummary,
} from './skyclub-wallet.js';

const referencePattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function journeyPath(uid, flight) {
  return `reservationUsers/${uid}/journeys/${flight}`;
}

// Ranking is derived data: the same authoritative mutation marks it for a durable retry.
// Try immediately without making the already-committed credit/profile action fail.
const publish = (store, uid) => refreshPublicEntry(store, uid).catch(() => {});

function ledgerPath(uid, flight, revision) {
  return `reservationUsers/${uid}/ledger/${flight}-${revision}`;
}

function completed(ticket, flight, start, end, revision, source) {
  return {
    reference: ticket.reference,
    flight: flight.id,
    departure: ticket.departure,
    arrival: flight.arrival,
    aircraft: ticket.aircraft,
    callsign: ticket.callsign || flight.callsign,
    seat: ticket.seat,
    blockOffAt: start,
    blockOnAt: end,
    durationMs: end - start,
    distanceKm: routeKm(ticket.departure, flight.arrival) ?? 0,
    status: 'credited',
    revision,
    source,
  };
}

// The planner remembers the observed id until removal; the private reservation record keeps it
// afterwards so an old ticket can still be reconciled or reviewed.
async function flownAs(store, id, scheduleRead = null) {
  const schedule = await (scheduleRead ?? store.get(SCHEDULE_PATH));
  const planned = schedule?.flights?.find((flight) => flight.id === id);
  if (planned) return planned.flight || id;
  return (await store.get('reservationFlights/' + id))?.completedFlight || id;
}

export async function reconcileTicket(
  store,
  uid,
  reference,
  now = Date.now(),
  skyclub = false,
  { listedTicket, scheduleRead, onAttempt } = {},
) {
  const ticketPath = `reservationUsers/${uid}/tickets/${reference}`;
  const ticket = listedTicket ?? (await store.get(ticketPath));
  if (!ticket || ticket.status === 'cancelled') return false;
  const flown = ticket.scheduled ? await flownAs(store, ticket.id, scheduleRead) : ticket.id;
  const flightPath = `flightHistory/${flown}`;
  const flight = await store.get(flightPath);
  if (!eligibleFlight(ticket, flight, flown)) return false;
  const path = journeyPath(uid, flown);
  // A concurrent credit can win even when our own transaction returns false.
  onAttempt?.();
  const credited = await store.transaction(async (tx) => {
    const [existing, ownTicket, currentFlight, owner] = await tx.get(
      path,
      ticketPath,
      flightPath,
      `reservationUsers/${uid}`,
    );
    if (existing || owner?.removing || !eligibleFlight(ownTicket, currentFlight, flown))
      return { result: false, writes: [] };
    const journey = completed(
      ownTicket,
      currentFlight,
      currentFlight.blockOffAt,
      currentFlight.blockOnAt,
      1,
      'collector',
    );
    if (ownTicket.skyclubPrice || skyclub) {
      const [bound] = await tx.get('reservationFlights/' + ownTicket.id);
      if (bound?.replacing) throw new Error('cabinChanging');
    }
    const capture = ownTicket.skyclubHold ? await captureSkyMiles(tx, uid, ownTicket, now) : null;
    const wallet = await readWallet(tx, uid, skyclub);
    const capturedWallet = capture?.wallet(uid);
    if (capturedWallet) wallet.wallet = capturedWallet;
    if (wallet) journey.reward = completedReward(journey, currentFlight, ownTicket);
    return {
      result: true,
      writes: [
        tx.create(path, journey),
        ...(capture?.writes({ wallets: false }) ?? []),
        ...(wallet ? applyReward(tx, uid, wallet, null, journey, flown + '-1', now) : []),
        rankingDirtyWrite(tx, uid, owner),
        // The live record goes to the next flight, so the ticket keeps the callsign itself.
        ...(ownTicket.scheduled && !ownTicket.callsign
          ? [tx.update(ticketPath, { ...ownTicket, callsign: journey.callsign })]
          : []),
        tx.create(ledgerPath(uid, flown, 1), {
          action: 'credit',
          actor: 'collector',
          reference,
          flight: flown,
          durationMs: journey.durationMs,
          recordedAt: Date.now(),
        }),
      ],
    };
  });
  if (credited) await publish(store, uid);
  return credited;
}

// The state of the flight at every valid ticket whose hours are not credited yet (DA-FR-370).
const withCourse = (store, tickets, journeys, flights, now) => {
  const counted = new Set(journeys.map(({ reference }) => reference));
  return Promise.all(
    tickets.map(async (ticket) => {
      if (ticket.status === 'cancelled' || counted.has(ticket.reference)) return ticket;
      const flight = ticket.scheduled ? flights.find(({ id }) => id === ticket.id) : null;
      const flown =
        flight?.flight ||
        (ticket.scheduled && !flight ? await flownAs(store, ticket.id, { flights }) : ticket.id);
      const record = await store.get('flightHistory/' + flown);
      const course = ticketCourse(ticket, record, flight, now);
      const withState = course ? { ...ticket, course } : ticket;
      if (!ticket.skyclubPrice) return withState;
      return {
        ...withState,
        skyclubCanChange:
          !flownEvidence(null, record) &&
          !['uncertain', 'closed'].includes(record?.status) &&
          !['completed', 'cancelled'].includes(flight?.status),
      };
    }),
  );
};

export async function ticketOwnership(store, uid, requested) {
  const root = `reservationUsers/${uid}`;
  const [owner, schedule] = await store.getAll([root, SCHEDULE_PATH]);
  if (owner?.removing) throw new Error('removing');

  const requestedIds = new Set(requested);
  const planned = listed(schedule);
  const candidates = [
    ...new Set([
      ...requested,
      ...planned.filter(({ flight }) => requestedIds.has(flight)).map(({ id }) => id),
    ]),
  ];
  const owned = new Set();
  // The ticket keeps its planned ID when the schedule links to a VATSIM flight.
  for (let start = 0; start < candidates.length; start += 30) {
    const tickets = await store.findDocuments(
      root + '/tickets',
      'id',
      candidates.slice(start, start + 30),
    );
    for (const { id, reference, seat, status, scheduled } of tickets) {
      if (
        !referencePattern.test(reference ?? '') ||
        typeof seat !== 'string' ||
        status === 'cancelled'
      )
        continue;
      if (requestedIds.has(id)) owned.add(id);
      const observed = scheduled && planned.find((flight) => flight.id === id)?.flight;
      if (requestedIds.has(observed)) owned.add(observed);
    }
  }
  return { flightIds: requested.filter((id) => owned.has(id)) };
}

export async function accountData(
  store,
  uid,
  now = Date.now(),
  skyclub = false,
  dailySpin = false,
  snapshot = {},
  historyEpoch = '',
) {
  const root = `reservationUsers/${uid}`;
  if ((await store.get(root))?.removing) throw new Error('removing');
  const tickets = snapshot.tickets ?? (await store.listDocuments(root + '/tickets'));
  const journeys = snapshot.journeys ?? (await store.listDocuments(root + '/journeys'));
  const profile = await store.get(root + '/profile/current');
  const wallet = skyclub ? ((await store.get(walletPath(uid))) ?? openingWallet(journeys)) : null;
  const replays = journeys.length ? await recorded(store) : new Set();
  const coming = tickets.some(({ scheduled, status }) => scheduled && status !== 'cancelled');
  const [live, schedule] = coming
    ? await Promise.all([store.get('liveFlight/current'), store.get(SCHEDULE_PATH)])
    : [];
  const flights = schedule?.flights ?? [];
  const known = await withCourse(
    store,
    tickets.map((ticket) => {
      const shown = currentTicket(ticket, live, flights);
      const liveFlightId = ticket.scheduled && flights.find(({ id }) => id === ticket.id)?.flight;
      return liveFlightId && liveFlightId !== ticket.id ? { ...shown, liveFlightId } : shown;
    }),
    journeys,
    flights,
    now,
  );
  return {
    nickname: profile?.nickname ?? '',
    consentVersion: profile?.consent?.version ?? '',
    ...(skyclub ? { skyclubRanking: profile?.skyclubRanking === true } : {}),
    tickets: withTransfers(known, flights).sort((a, b) => b.confirmedAt - a.confirmedAt),
    journeys: journeys
      .map((journey) => (replays.has(journey.flight) ? { ...journey, replay: true } : journey))
      .sort((a, b) => b.blockOnAt - a.blockOnAt),
    summary: accountSummary(journeys),
    ...(wallet ? { skyclub: walletSummary(wallet) } : {}),
    ...(wallet && historyEpoch ? { smHistory: publicWalletHistory(wallet, historyEpoch) } : {}),
    ...(wallet && dailySpin ? { dailySpin: dailySpinStatus(wallet, now) } : {}),
  };
}

export { POLICY_VERSION };

export async function acceptPolicy(store, uid, version, now) {
  if (version !== POLICY_VERSION) throw new Error('details');
  const root = `reservationUsers/${uid}`;
  return store.transaction(async (tx) => {
    const [owner, profile] = await tx.get(root, root + '/profile/current');
    if (owner?.removing) throw new Error('removing');
    if (profile?.consent?.version === version)
      return { result: { consentVersion: version }, writes: [] };
    const consent = { version, at: now };
    return {
      result: { consentVersion: version },
      writes: [
        profile
          ? tx.update(root + '/profile/current', { ...profile, consent })
          : tx.create(root + '/profile/current', { consent }),
      ],
    };
  });
}

export async function reconcileAccount(
  store,
  uid,
  now = Date.now(),
  skyclub = false,
  snapshot,
  historyEpoch = '',
) {
  const root = `reservationUsers/${uid}`;
  if ((await store.get(root))?.removing) throw new Error('removing');
  const tickets = await store.listDocuments(root + '/tickets');
  const journeys = await store.listDocuments(root + '/journeys');
  const recorded = new Set(journeys.flatMap((item) => [item.flight, item.reference]));
  let reusable = !(skyclub && (await migrateWallet(store, uid, historyEpoch)));
  let credits = 0;
  let scheduleRead;
  for (const ticket of tickets)
    if (
      ticket.status !== 'cancelled' &&
      !recorded.has(ticket.id) &&
      !recorded.has(ticket.reference) &&
      (await reconcileTicket(store, uid, ticket.reference, now, skyclub, {
        listedTicket: ticket,
        scheduleRead: ticket.scheduled ? (scheduleRead ??= store.get(SCHEDULE_PATH)) : undefined,
        onAttempt: () => {
          reusable = false;
        },
      }))
    )
      credits++;
  if (snapshot && reusable) Object.assign(snapshot, { tickets, journeys });
  return { credits };
}

// Manual completion starts this flight immediately. The normal queue still retries failures.
export async function creditCompletedFlight(store, flown, scheduled, now, skyclub = false) {
  const bookings = await readBookingRows(store, [flown, scheduled]);
  for (let start = 0; start < bookings.length; start += 4) {
    const results = await Promise.allSettled(
      bookings
        .slice(start, start + 4)
        .map(({ uid, id }) => reconcileTicket(store, uid, id, now, skyclub)),
    );
    const failed = results.find(({ status }) => status === 'rejected');
    if (failed) reportFailure('credit-manual', failed.reason);
  }
}

// A small minute batch retries without dropping an unfinished flight. After repeated failures
// cool down, or rotate behind the other completed flights. Replaying a cursor is idempotent.
const RETRY_DELAY = 5 * 60_000;
const MAX_FAST_ATTEMPTS = 9;

async function advanceCredits(store, queue, next, rotate = false) {
  await store.transaction(async (tx) => {
    const [current] = await tx.get(CREDITS_PATH);
    // Another minute or manual completion may have changed the queue while we credited tickets.
    const same =
      current?.flight === queue.flight &&
      current.after === queue.after &&
      current.attempts === queue.attempts &&
      current.retryAt === queue.retryAt;
    if (!same) return { result: null, writes: [] };
    const [first, ...rest] = current.next ?? [];
    const data = { ...current, ...next };
    if (first && (rotate || !next.flight)) {
      return {
        result: null,
        writes: [
          tx.update(CREDITS_PATH, {
            ...data,
            flight: first,
            queued: first,
            after: '',
            attempts: 0,
            retryAt: 0,
            next: rotate ? [...rest, current.flight] : rest,
          }),
        ],
      };
    }
    return { result: null, writes: [tx.update(CREDITS_PATH, data)] };
  });
}

// DA-FR-155 and DA-FR-391: credit every eligible ticket, even without an account visit.
export async function creditNextTickets(store, limit = 3, now = Date.now(), skyclub = false) {
  const queue = await store.get(CREDITS_PATH);
  if (!queue?.flight) return 0;
  if ((queue.retryAt ?? 0) > now) {
    if (queue.next?.length) await advanceCredits(store, queue, {}, true);
    return 0;
  }
  const planned = (await store.get(SCHEDULE_PATH))?.flights ?? [];
  const names = [
    queue.flight,
    ...planned.filter(({ flight }) => flight === queue.flight).map(({ id }) => id),
  ];
  const waiting = await readBookingRows(store, names, { after: queue.after, limit: limit + 1 });
  const batch = waiting.slice(0, limit);
  let next = { flight: '', after: '', attempts: 0, retryAt: 0 };
  let rotate = false;
  try {
    for (const { id, uid } of batch) await reconcileTicket(store, uid, id, now, skyclub);
    if (waiting.length > batch.length)
      next = { ...next, flight: queue.flight, after: batch.at(-1).id };
  } catch (error) {
    reportFailure('credit-retry', error);
    const attempts = Math.min((queue.attempts ?? 0) + 1, MAX_FAST_ATTEMPTS + 1);
    rotate = attempts > MAX_FAST_ATTEMPTS;
    next = {
      flight: queue.flight,
      after: queue.after,
      attempts,
      retryAt: rotate ? now + RETRY_DELAY : 0,
    };
  }
  await advanceCredits(store, queue, next, rotate);
  return batch.length;
}

export async function setSkyClubRanking(store, uid, enabled, now) {
  if (typeof enabled !== 'boolean') throw new Error('invalid');
  const root = 'reservationUsers/' + uid;
  const path = root + '/profile/current';
  await store.transaction(async (tx) => {
    const [owner, profile, entry] = await tx.get(root, path, 'publicPassengers/' + uid);
    if (owner?.removing) throw new Error('removing');
    const data = { ...profile, skyclubRanking: enabled };
    const cleanup =
      !enabled && entry?.values
        ? [
            tx.update('publicPassengers/' + uid, {
              nickname: entry.nickname,
              tier: entry.tier,
              durationMs: entry.durationMs,
              reachedAt: entry.reachedAt,
            }),
          ]
        : [];
    return {
      result: null,
      writes: [
        profile ? tx.update(path, data) : tx.create(path, data),
        rankingDirtyWrite(tx, uid, owner),
        ...cleanup,
      ],
    };
  });
  await refreshPublicEntry(store, uid, now);
  return { enabled };
}

export async function setNickname(store, uid, nickname, explicit = false) {
  if (
    typeof nickname !== 'string' ||
    !nickname.trim() ||
    nickname.length > 60 ||
    /[\p{Cc}\p{Cf}]/u.test(nickname)
  )
    throw new Error('details');
  const normalized = nickname.trim().normalize('NFC');
  const root = `reservationUsers/${uid}`;
  const saved = await store.transaction(async (tx) => {
    const [owner, profile] = await tx.get(root, root + '/profile/current');
    if (owner?.removing) throw new Error('removing');
    if (profile?.nickname === normalized) return { result: { nickname: normalized }, writes: [] };
    if (!explicit) throw new Error('profileName');
    return {
      result: { nickname: normalized },
      writes: [
        profile
          ? tx.update(root + '/profile/current', { ...profile, nickname: normalized })
          : tx.create(root + '/profile/current', { nickname: normalized }),
        rankingDirtyWrite(tx, uid, owner),
      ],
    };
  });
  await publish(store, uid);
  return saved;
}

export async function reviewJourney(store, actor, input, now, skyclub = false) {
  if (!referencePattern.test(input.reference ?? '')) throw new Error('invalid');
  if (!['reverse', 'correct'].includes(input.action)) throw new Error('invalid');
  if (
    typeof input.reason !== 'string' ||
    input.reason.trim().length < 10 ||
    input.reason.length > 500 ||
    /[\p{Cc}\p{Cf}]/u.test(input.reason)
  )
    throw new Error('details');
  const index = await store.get('reservationBookings/' + input.reference);
  if (!index?.uid || !referencePattern.test(index.flight ?? '')) throw new Error('notFound');
  const uid = index.uid;
  const ticketPath = `reservationUsers/${uid}/tickets/${input.reference}`;
  const flown = await flownAs(store, index.flight);
  const flightPath = `flightHistory/${flown}`;
  const path = journeyPath(uid, flown);
  const reviewed = await store.transaction(async (tx) => {
    const [mapping, ticket, flight, prior, owner] = await tx.get(
      'reservationBookings/' + input.reference,
      ticketPath,
      flightPath,
      path,
      `reservationUsers/${uid}`,
    );
    if (!mapping || mapping.uid !== uid || !ticket || ticket.id !== index.flight || owner?.removing)
      throw new Error('notFound');
    if (input.action === 'correct' && ticket.status === 'cancelled') throw new Error('invalid');
    if (input.action === 'reverse' && prior?.status !== 'credited') throw new Error('invalid');
    if (input.action === 'correct' && (flight?.status !== 'completed' || flight.phase !== 'parked'))
      throw new Error('invalid');
    const start = input.blockOffAt;
    const end = input.blockOnAt;
    if (
      input.action === 'correct' &&
      (!Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        // After a reconnection the login is later than the departure.
        start < Math.min(flight.logon, flight.blockOffAt || flight.logon) ||
        end <= start ||
        end > flight.telemetryTime)
    )
      throw new Error('invalid');
    const revision = (prior?.revision ?? 0) + 1;
    const next =
      input.action === 'correct'
        ? completed(ticket, flight, start, end, revision, 'owner-review')
        : { ...prior, status: 'reversed', revision };
    const capture =
      next.status === 'credited' && ticket.skyclubHold
        ? await captureSkyMiles(tx, uid, ticket, now)
        : null;
    const wallet = await readWallet(tx, uid, skyclub);
    const capturedWallet = capture?.wallet(uid);
    if (capturedWallet) wallet.wallet = capturedWallet;
    if (wallet && next.status === 'credited') next.reward = completedReward(next, flight, ticket);
    const event = {
      action: input.action,
      actor,
      reference: input.reference,
      flight: flown,
      reason: input.reason.trim().normalize('NFC'),
      previousDurationMs: prior?.status === 'credited' ? prior.durationMs : 0,
      durationMs: next.status === 'credited' ? next.durationMs : 0,
      recordedAt: now,
    };
    return {
      result: next,
      writes: [
        prior ? tx.update(path, next) : tx.create(path, next),
        tx.create(ledgerPath(uid, flown, revision), event),
        ...(capture?.writes({ wallets: false }) ?? []),
        ...(wallet ? applyReward(tx, uid, wallet, prior, next, `${flown}-${revision}`, now) : []),
        rankingDirtyWrite(tx, uid, owner),
      ],
    };
  });
  await publish(store, uid);
  return reviewed;
}
