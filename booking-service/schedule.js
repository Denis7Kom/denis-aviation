import coordinates from './airport-coordinates.json' with { type: 'json' };
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { routeKm } from './fare.js';

// The owner's flight planner (DA-FR-183 to 186). All flights are in one document: the schedule
// is read every minute, and a document per flight would use up the free quota of reads.
export const SCHEDULE_PATH = 'flightSchedule/current';
const CURRENT_PATH = 'liveFlight/current';
const HOUR = 3600_000;
const MATCH_WINDOW = 3 * HOUR;
const FOLLOWED_FOR = 48 * HOUR;
const AHEAD = 366 * 24 * HOUR;
const LIMIT = 200;
const EDITABLE = ['draft', 'scheduled', 'published'];
const AWAITING = ['scheduled', 'published'];

const refuse = (code) => {
  throw new ScheduleError(code);
};
export class ScheduleError extends Error {}

const clean = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
const code = (value) => clean(value).toUpperCase();
const listed = (current) => (Array.isArray(current?.flights) ? current.flights : []);
const byDeparture = (a, b) => a.departsAt - b.departsAt;

function departureTime(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const value = Date.parse(date + 'T' + time + ':00.000Z');
  // A day that does not exist, such as 30 February, is refused and not moved to March.
  return Number.isFinite(value) && new Date(value).toISOString().startsWith(date) ? value : null;
}

function read(input, now) {
  const departsAt = departureTime(clean(input?.date), clean(input?.time));
  if (departsAt === null || departsAt > now + AHEAD) refuse('time');
  const departure = code(input.departure);
  const arrival = code(input.arrival);
  for (const airport of [departure, arrival])
    if (!Object.hasOwn(coordinates.airports, airport)) refuse('airport');
  if (departure === arrival) refuse('sameAirport');
  const aircraft = code(input.aircraft);
  if (!resolveCabinLayout(aircraft)) refuse('aircraft');
  const callsign = code(input.callsign);
  const note = clean(input.note);
  if (callsign && !/^[A-Z0-9]{2,12}$/.test(callsign)) refuse('callsign');
  if (note.length > 120 || !EDITABLE.includes(input.status)) refuse('invalid');
  return { departsAt, departure, arrival, aircraft, callsign, note, status: input.status };
}

// A rough block time, enough to see that two flights of one pilot overlap.
const endsAt = ({ departsAt, departure, arrival }) =>
  departsAt + ((routeKm(departure, arrival) ?? 0) / 830 + 0.5) * HOUR;

const overlaps = (flight, flights) =>
  flights.some(
    (other) =>
      other.id !== flight.id &&
      [...EDITABLE, 'departed'].includes(other.status) &&
      other.departsAt < endsAt(flight) &&
      flight.departsAt < endsAt(other),
  );

async function change(store, owner, now, run) {
  return store.transaction(async (tx) => {
    const [current] = await tx.get(SCHEDULE_PATH);
    const { flights, action, target, result } = run(listed(current));
    const data = { flights: flights.toSorted(byDeparture), updatedAt: now };
    return {
      result: { ...result, flights: data.flights },
      writes: [
        current ? tx.update(SCHEDULE_PATH, data) : tx.create(SCHEDULE_PATH, data),
        tx.create('adminLog/' + crypto.randomUUID(), { action, target, by: owner, at: now }),
      ],
    };
  });
}

export async function saveFlight(store, owner, input, now, allocateId = () => crypto.randomUUID()) {
  const value = read(input, now);
  const id = input.id ? clean(input.id) : allocateId();
  return change(store, owner, now, (flights) => {
    const previous = flights.find((flight) => flight.id === id);
    if (input.id && !previous) refuse('notFound');
    if (previous && !EDITABLE.includes(previous.status)) refuse('closed');
    if (!previous && flights.length >= LIMIT) refuse('full');
    // A late flight keeps its time while its other details are changed.
    const kept = AWAITING.includes(previous?.status) && previous.departsAt === value.departsAt;
    if (value.status !== 'draft' && value.departsAt <= now && !kept) refuse('past');
    const flight = { id, createdAt: previous?.createdAt ?? now, ...value };
    return {
      flights: [...flights.filter((other) => other.id !== id), flight],
      action: 'schedule-save',
      target: id,
      result: { overlap: overlaps(flight, flights) },
    };
  });
}

// The owner ends a flight: «Отменить рейс», or «Завершить» when Live Flight has lost its end.
export async function endFlight(store, owner, input, now) {
  const { status } = input;
  const from = { cancelled: [...AWAITING, 'departed'], completed: ['departed'] }[status];
  if (!from) refuse('invalid');
  return change(store, owner, now, (flights) => {
    const flight = flights.find(({ id }) => id === input.id);
    if (!flight) refuse('notFound');
    if (!from.includes(flight.status)) refuse('closed');
    const ended = { ...flight, status, wasPublic: flight.status === 'published' };
    return {
      flights: flights.map((other) => (other === flight ? ended : other)),
      action: 'schedule-' + status,
      target: flight.id,
    };
  });
}

export async function removeFlight(store, owner, input, now) {
  return change(store, owner, now, (flights) => {
    if (!flights.some(({ id }) => id === input.id)) refuse('notFound');
    return {
      flights: flights.filter(({ id }) => id !== input.id),
      action: 'schedule-remove',
      target: input.id,
    };
  });
}

export const ownSchedule = async (store) => ({ flights: listed(await store.get(SCHEDULE_PATH)) });

// What a visitor may know: no draft, no scheduled flight, no callsign and no note.
export async function publicSchedule(store, now) {
  const flights = listed(await store.get(SCHEDULE_PATH))
    .filter(
      ({ status, wasPublic, departsAt }) =>
        (status === 'published' && departsAt > now - MATCH_WINDOW) ||
        (status === 'cancelled' && wasPublic === true && departsAt > now),
    )
    .map(({ departsAt, departure, arrival, aircraft, status }) => ({
      departsAt,
      departure,
      arrival,
      aircraft,
      status,
    }));
  return { flights };
}

// The planned flight that this live flight is: the same route, off blocks near the planned time.
function planOf(live, flights) {
  if (!live?.blockOffAt || flights.some(({ flight }) => flight === live.id)) return null;
  const arrival = live.divertedFrom || live.arrival;
  const distance = ({ departsAt }) => Math.abs(live.blockOffAt - departsAt);
  return (
    flights
      .filter(
        (flight) =>
          AWAITING.includes(flight.status) &&
          flight.departure === live.departure &&
          flight.arrival === arrival &&
          // A flight planned after this departure is another one.
          flight.createdAt <= live.blockOffAt &&
          distance(flight) <= MATCH_WINDOW,
      )
      .sort((a, b) => distance(a) - distance(b))[0] ?? null
  );
}

const over = (record) => ['completed', 'closed'].includes(record?.status);

function advance(flights, live, records, now, observed) {
  const departing = planOf(live, flights);
  return flights.map((flight) => {
    if (flight === departing)
      return {
        ...flight,
        status: over(live) ? 'completed' : 'departed',
        flight: live.id,
        departedAt: live.blockOffAt,
      };
    if (flight.status === 'departed')
      return over(flight.flight === live?.id ? live : records.get(flight.flight))
        ? { ...flight, status: 'completed' }
        : flight;
    if (observed && AWAITING.includes(flight.status) && now - flight.departsAt > MATCH_WINDOW)
      return { ...flight, status: 'cancelled' };
    return flight;
  });
}

// Once a minute after the tracker. `observed` is false while the VATSIM feed does not answer:
// a departure may have been missed, so nothing is cancelled then.
export async function settleSchedule({ store, now, observed = true }) {
  const followed = ({ status, departedAt }) =>
    status === 'departed' && departedAt > now - FOLLOWED_FOR;
  const known = listed(await store.get(SCHEDULE_PATH));
  const due = known.some(
    (flight) =>
      followed(flight) ||
      (AWAITING.includes(flight.status) && flight.departsAt - now <= MATCH_WINDOW),
  );
  if (!due) return 'idle';
  const live = await store.get(CURRENT_PATH);
  const records = new Map();
  for (const { flight } of known.filter(followed))
    if (flight !== live?.id) records.set(flight, await store.get('flightHistory/' + flight));
  const changed = (before, after) => after.some((flight, i) => flight !== before[i]);
  if (!changed(known, advance(known, live, records, now, observed))) return 'unchanged';
  return store.transaction(async (tx) => {
    const [current] = await tx.get(SCHEDULE_PATH);
    const before = listed(current);
    const after = advance(before, live, records, now, observed);
    if (!changed(before, after)) return { result: 'unchanged', writes: [] };
    return {
      result: 'changed',
      writes: [tx.update(SCHEDULE_PATH, { flights: after, updatedAt: now })],
    };
  });
}
