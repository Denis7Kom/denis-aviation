import { POLICY_VERSION } from '../src/data/policy-version.js';
import { accountSummary, eligibleFlight } from './loyalty.js';
import { routeKm } from './fare.js';
import { refreshPublicEntry } from './ranking.js';
import { recorded } from './flight-track.js';
import { withTransfers } from './connections.js';
import { currentTicket } from './prebooking.js';
import { SCHEDULE_PATH } from './schedule.js';
import { CREDITS_PATH } from './tracker.js';
import { ticketCourse } from './ticket-course.js';

const referencePattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function journeyPath(uid, flight) {
  return `reservationUsers/${uid}/journeys/${flight}`;
}

// The ranking entry is derived data: a failed refresh never fails the account action,
// and the next credit, review or nickname change recomputes it.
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

// A departure recognised by route and time only has its own id; the schedule remembers it.
async function flownAs(store, id) {
  const schedule = await store.get(SCHEDULE_PATH);
  return schedule?.flights?.find((flight) => flight.id === id)?.flight || id;
}

const arrivalPending = (flight, now) => Boolean(flight?.manualCompletion) && flight.blockOnAt > now;

export async function reconcileTicket(store, uid, reference, now = Date.now()) {
  const ticketPath = `reservationUsers/${uid}/tickets/${reference}`;
  const ticket = await store.get(ticketPath);
  if (!ticket || ticket.status === 'cancelled') return false;
  const flown = ticket.scheduled ? await flownAs(store, ticket.id) : ticket.id;
  const flightPath = `flightHistory/${flown}`;
  const flight = await store.get(flightPath);
  if (!eligibleFlight(ticket, flight, flown) || arrivalPending(flight, now)) return false;
  const path = journeyPath(uid, flown);
  const credited = await store.transaction(async (tx) => {
    const [existing, ownTicket, currentFlight, owner] = await tx.get(
      path,
      ticketPath,
      flightPath,
      `reservationUsers/${uid}`,
    );
    if (
      existing ||
      owner?.removing ||
      !eligibleFlight(ownTicket, currentFlight, flown) ||
      arrivalPending(currentFlight, now)
    )
      return { result: false, writes: [] };
    const journey = completed(
      ownTicket,
      currentFlight,
      currentFlight.blockOffAt,
      currentFlight.blockOnAt,
      1,
      'collector',
    );
    return {
      result: true,
      writes: [
        tx.create(path, journey),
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
      const record = await store.get('flightHistory/' + (flight?.flight || ticket.id));
      const course = ticketCourse(ticket, record, flight, now);
      return course ? { ...ticket, course } : ticket;
    }),
  );
};

export async function accountData(store, uid, now = Date.now()) {
  const root = `reservationUsers/${uid}`;
  if ((await store.get(root))?.removing) throw new Error('removing');
  const tickets = await store.listDocuments(root + '/tickets');
  const journeys = await store.listDocuments(root + '/journeys');
  const profile = await store.get(root + '/profile/current');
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
    tickets: withTransfers(known, flights).sort((a, b) => b.confirmedAt - a.confirmedAt),
    journeys: journeys
      .map((journey) => (replays.has(journey.flight) ? { ...journey, replay: true } : journey))
      .sort((a, b) => b.blockOnAt - a.blockOnAt),
    summary: accountSummary(journeys),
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

export async function reconcileAccount(store, uid, now = Date.now()) {
  const root = `reservationUsers/${uid}`;
  if ((await store.get(root))?.removing) throw new Error('removing');
  const tickets = await store.listDocuments(root + '/tickets');
  const journeys = await store.listDocuments(root + '/journeys');
  const recorded = new Set(journeys.flatMap((item) => [item.flight, item.reference]));
  let credits = 0;
  for (const ticket of tickets)
    if (
      !recorded.has(ticket.id) &&
      !recorded.has(ticket.reference) &&
      (await reconcileTicket(store, uid, ticket.reference, now))
    )
      credits++;
  return { credits };
}

// Credits the passengers of a completed flight without waiting for them to open the cabinet
// (DA-FR-155). A few tickets per run keep one scheduled call small; a failed run is repeated,
// and opening the cabinet stays the fallback after the last attempt.
export async function creditNextTickets(store, limit = 3, now = Date.now()) {
  const queue = await store.get(CREDITS_PATH);
  if (!queue?.flight) return 0;
  const flight = await store.get('flightHistory/' + queue.flight);
  if (arrivalPending(flight, now)) {
    if (queue.next?.length)
      await store.transaction(async (tx) => {
        const [current] = await tx.get(CREDITS_PATH);
        if (
          current?.flight !== queue.flight ||
          current.after !== queue.after ||
          !current.next?.length
        )
          return { result: null, writes: [] };
        const [first, ...rest] = current.next;
        return {
          result: null,
          writes: [
            tx.update(CREDITS_PATH, {
              ...current,
              flight: first,
              queued: first,
              after: '',
              attempts: 0,
              next: [...rest, current.flight],
            }),
          ],
        };
      });
    return 0;
  }
  const planned = (await store.get(SCHEDULE_PATH))?.flights ?? [];
  const names = [
    queue.flight,
    ...planned.filter(({ flight }) => flight === queue.flight).map(({ id }) => id),
  ];
  const waiting = (await store.listDocuments('reservationBookings'))
    .filter(({ id, flight, cancelled }) => !cancelled && names.includes(flight) && id > queue.after)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const batch = waiting.slice(0, limit);
  let next = { flight: '', after: '', attempts: 0 };
  try {
    for (const { id, uid } of batch) await reconcileTicket(store, uid, id, now);
    if (waiting.length > batch.length)
      next = { ...next, flight: queue.flight, after: batch.at(-1).id };
  } catch {
    if (queue.attempts < 9)
      next = { flight: queue.flight, after: queue.after, attempts: queue.attempts + 1 };
  }
  await store.transaction(async (tx) => {
    const [current] = await tx.get(CREDITS_PATH);
    // Another flight may have been completed meanwhile.
    const same = current?.flight === queue.flight && current.after === queue.after;
    if (!same) return { result: null, writes: [] };
    const [first, ...rest] = current.next ?? [];
    const data = { ...current, ...next };
    const done = !next.flight && first;
    return {
      result: null,
      writes: [
        tx.update(
          CREDITS_PATH,
          done ? { ...data, flight: first, queued: first, next: rest } : data,
        ),
      ],
    };
  });
  return batch.length;
}

export async function setNickname(store, uid, nickname) {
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
    return {
      result: { nickname: normalized },
      writes: [
        profile
          ? tx.update(root + '/profile/current', { ...profile, nickname: normalized })
          : tx.create(root + '/profile/current', { nickname: normalized }),
      ],
    };
  });
  await publish(store, uid);
  return saved;
}

export async function reviewJourney(store, actor, input, now) {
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
    if (
      input.action === 'correct' &&
      (flight?.status !== 'completed' || flight.phase !== 'parked' || arrivalPending(flight, now))
    )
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
      ],
    };
  });
  await publish(store, uid);
  return reviewed;
}
