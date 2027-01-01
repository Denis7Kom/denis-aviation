import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import coordinates from './airport-coordinates.json' with { type: 'json' };
import { FLEET_PATH, aircraftOf, airframeId } from './fleet.js';
import { nauticalMiles, nightTime } from './night.js';
import { SCHEDULE_PATH, ScheduleError, listed } from './schedule.js';
import { CREDITS_PATH, queuedFlights } from './tracker.js';
import { readBookingRows } from './prebooking.js';

// The structured log of completed flights (DA-FR-209 to 212). It is one document; a small second
// one remembers the last flight, so that a minute without a landing does not read the whole log.
export const LOG_PATH = 'flightLog/current';
export const STATE_PATH = 'flightLog/state';
const HISTORY = 'flightHistory';
const LIMIT = 1500;
const HARDEST = 3000;

const refuse = (code) => {
  throw new ScheduleError(code);
};
const entriesOf = (log) => (Array.isArray(log?.flights) ? log.flights : []);
const byArrival = (a, b) => b.onAt - a.onAt;

function entry(flight, { flights, aircraft, bookings, cabins }) {
  const { id, departure, arrival, blockOffAt, blockOnAt } = flight;
  const from = coordinates.airports[departure];
  const to = coordinates.airports[arrival];
  const timed = flight.timingReliable === true && blockOffAt > 0 && blockOnAt > blockOffAt;
  const plan = flights.find((item) => item.id === id || item.flight === id);
  const cabin =
    resolveCabinLayout(flight.aircraft, cabins.get(plan?.id) ?? cabins.get(id)) ??
    resolveCabinLayout(flight.aircraft);
  const flown = aircraft.find(({ log }) => log.some((item) => item.id === id));
  return {
    ...{ id, departure, arrival, aircraft: flight.aircraft },
    ...(cabin ? { cabinVersion: cabin.version } : {}),
    registration: flown?.registration ?? '',
    ...{ offAt: timed ? blockOffAt : 0, onAt: blockOnAt },
    plannedOffAt: plan?.departsAt ?? 0,
    plannedMinutes: plan?.blockMinutes ?? 0,
    distance: from && to ? Math.round(nauticalMiles(from, to)) : 0,
    nightMs: timed && from && to ? nightTime(from, to, blockOffAt, blockOnAt) : 0,
    passengers: bookings.filter((item) => !item.cancelled && [id, plan?.id].includes(item.flight))
      .length,
    // Known when the collector followed the landing in the simulator (DA-FR-231).
    landingRate: flight.landingRate > 0 && flight.landingRate <= HARDEST ? flight.landingRate : 0,
  };
}

// Once a minute after the tracker and the fleet. The first run takes all completed flights.
export async function settleLog({ store, now }) {
  const [credits, state] = await Promise.all([store.get(CREDITS_PATH), store.get(STATE_PATH)]);
  const known = queuedFlights(credits);
  const seen = state?.known ?? [state?.flight].filter(Boolean);
  const fresh = known.filter((id) => !seen.includes(id));
  if (state && !fresh.length) return 'unchanged';
  const records = state
    ? await Promise.all(fresh.map(async (id) => ({ ...(await store.get(HISTORY + '/' + id)), id })))
    : await store.listDocuments(HISTORY);
  const completed = records.filter(({ status }) => status === 'completed');
  const [schedule, fleet] = await Promise.all([store.get(SCHEDULE_PATH), store.get(FLEET_PATH)]);
  const flights = listed(schedule);
  const ids = completed.flatMap(({ id }) => [
    id,
    flights.find((item) => item.id === id || item.flight === id)?.id,
  ]);
  const flightIds = [...new Set(ids.filter(Boolean))];
  const [bookings, cabins] = await Promise.all([
    readBookingRows(store, ids),
    Promise.all(flightIds.map(async (id) => [id, await store.get('reservationFlights/' + id)])),
  ]);
  const facts = { flights, aircraft: aircraftOf(fleet), bookings, cabins: new Map(cabins) };
  const added = completed.map((flight) => entry(flight, facts));
  return store.transaction(async (tx) => {
    const [log, current] = await tx.get(LOG_PATH, STATE_PATH);
    const flights = entriesOf(log);
    const missing = added.filter(({ id }) => !flights.some((item) => item.id === id));
    const set = (path, exists, data) => (exists ? tx.update(path, data) : tx.create(path, data));
    const writes = [set(STATE_PATH, current, { flight: known[0] ?? '', known, updatedAt: now })];
    if (missing.length)
      writes.push(
        set(LOG_PATH, log, {
          flights: [...missing, ...flights].toSorted(byArrival).slice(0, LIMIT),
          updatedAt: now,
        }),
      );
    return { result: missing.length, writes };
  });
}

// Every airport of the log.
export const visited = (log) =>
  new Set(entriesOf(log).flatMap(({ departure, arrival }) => [departure, arrival]));

// What everybody may see (DA-FR-212). The simulator and the add-on belong to the aircraft.
export function publicLog(log, fleet) {
  const aircraft = new Map(aircraftOf(fleet).map((item) => [item.id, item]));
  return {
    flights: entriesOf(log).map((flight) => {
      const own = aircraft.get(airframeId(flight.registration, flight.aircraft));
      return { ...flight, simulator: own?.simulator ?? '', addon: own?.addon ?? '' };
    }),
  };
}

export async function readLog(store) {
  const [log, fleet] = await Promise.all([store.get(LOG_PATH), store.get(FLEET_PATH)]);
  return publicLog(log, fleet);
}

function landing(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return 0;
  // Simulators write the rate of descent with a minus.
  const rate = /^[-−–]?\d{1,4}$/.test(text) ? Number(text.replace(/^\D/, '')) : 0;
  return rate > 0 && rate <= HARDEST ? rate : refuse('landing');
}

// The owner completes one flight of the log.
export async function saveLogged(store, owner, input, now) {
  const landingRate = landing(input?.landingRate);
  return store.transaction(async (tx) => {
    const [log, fleet] = await tx.get(LOG_PATH, FLEET_PATH);
    const flights = entriesOf(log);
    const flight = flights.find(({ id }) => id === input.id) ?? refuse('notFound');
    const own = aircraftOf(fleet).find(({ id }) => id === input.airframe);
    if (input.airframe && own?.aircraft !== flight.aircraft) refuse('airframeType');
    const registration = own?.registration ?? '';
    const data = {
      flights: flights.map((item) =>
        item === flight ? { ...item, landingRate, registration } : item,
      ),
      updatedAt: now,
    };
    return {
      result: publicLog(data, fleet),
      writes: [
        tx.update(LOG_PATH, data),
        tx.create('adminLog/' + crypto.randomUUID(), {
          ...{ action: 'log-save', target: flight.id, by: owner, at: now },
        }),
      ],
    };
  });
}
