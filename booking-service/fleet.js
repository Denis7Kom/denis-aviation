import { OWNER_CID, observeNetwork } from '../src/live-flight/state.js';
import coordinates from './airport-coordinates.json' with { type: 'json' };
import { AWAITING, SCHEDULE_PATH, listed, ScheduleError } from './schedule.js';

// The fleet of individual aircraft (DA-FR-200 to 204). It is one document like the schedule, and
// it holds the flight that is being followed: `open` is this flight and its aircraft.
export const FLEET_PATH = 'fleet/current';
const CURRENT_PATH = 'liveFlight/current';
const LIMIT = 100;
const LOG = 10;
const SIMULATORS = ['', 'MSFS 2024', 'MSFS 2020', 'X-Plane 12', 'X-Plane 11', 'Prepar3D', 'FSX'];
const MINUTE = 60_000;

const refuse = (code) => {
  throw new ScheduleError(code);
};
const clean = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');

// Letters and digits identify a registration; the hyphen is only for display.
const letters = (registration) => registration.replace('-', '');
export const airframeId = (registration, aircraft) => letters(registration) + '-' + aircraft;
export const aircraftOf = (fleet) => (Array.isArray(fleet?.aircraft) ? fleet.aircraft : []);

const byRecent = (a, b) =>
  b.lastFlightAt - a.lastFlightAt || (a.registration < b.registration ? -1 : 1);

function landed(aircraft, flight, open) {
  const time = flight.timingReliable === true ? flight.blockOnAt - flight.blockOffAt : 0;
  const durationMs = Math.max(0, time);
  const entry = {
    id: flight.id,
    departure: flight.departure,
    arrival: flight.arrival,
    departedAt: flight.blockOffAt,
    durationMs,
  };
  return aircraft.map((item) =>
    item.id === open.id
      ? {
          ...item,
          // The landing of an earlier flight, entered later, does not move the aircraft back.
          location: flight.blockOnAt < item.lastFlightAt ? item.location : flight.arrival,
          flights: item.flights + 1,
          durationMs: item.durationMs + durationMs,
          lastFlightAt: Math.max(flight.blockOnAt, item.lastFlightAt),
          log: [entry, ...item.log].toSorted((a, b) => b.departedAt - a.departedAt).slice(0, LOG),
        }
      : item,
  );
}

// Flights that another one followed before their landing was known.
const lostOf = (fleet) => (Array.isArray(fleet?.lost) ? fleet.lost : []);

// The owner has ended a flight: with its landing, which counts for the aircraft, or without one,
// which only frees it (DA-FR-201, 394).
export async function endOpen(tx, id, now, completed = null) {
  const [fleet] = await tx.get(FLEET_PATH);
  const open = [fleet?.open, ...lostOf(fleet)].find((item) => item?.flight === id);
  if (!open) return [];
  return [
    tx.update(FLEET_PATH, {
      ...fleet,
      aircraft: completed ? landed(aircraftOf(fleet), completed, open) : aircraftOf(fleet),
      open: fleet.open?.flight === id ? null : (fleet.open ?? null),
      lost: lostOf(fleet).filter(({ flight }) => flight !== id),
      updatedAt: now,
    }),
  ];
}

// The next state of the fleet, or the same object when nothing is known to have changed.
// `followed` is the record of the open flight, `airframe` the aircraft that flies now.
function step(fleet, live, followed, airframe, now) {
  let next = fleet;
  const { open } = fleet;
  if (open && followed?.status === 'completed')
    next = { ...next, aircraft: landed(next.aircraft, followed, open), open: null };
  if (open && followed?.status === 'closed') next = { ...next, open: null };
  if (!airframe || live?.status !== 'active') return next;
  const id = airframeId(airframe.registration, live.aircraft);
  const { departure, arrival } = live;
  const { flight, ...seen } = next.open ?? {};
  if (flight === live.id && seen.id === id && seen.arrival === arrival) return next;
  const known = next.aircraft.some((item) => item.id === id);
  if (!known && next.aircraft.length >= LIMIT) return next;
  const added = {
    ...{ id, registration: airframe.registration, aircraft: live.aircraft, name: '' },
    ...{
      addon: '',
      simulator: '',
      stored: false,
      location: departure,
      durationMs: 0,
      flights: 0,
      lastFlightAt: 0,
      log: [],
    },
    createdAt: now,
  };
  // The flight before may still get its landing from the owner.
  const left = next.open && next.open.flight !== live.id ? [next.open] : [];
  return {
    ...next,
    lost: [...left, ...next.lost].slice(0, LOG),
    aircraft: known ? next.aircraft : [...next.aircraft, added],
    open: { flight: live.id, id, departure, arrival },
  };
}

// The aircraft of the flight in the feed: by its filed plan, otherwise by the planner.
async function flying(store, live, observation) {
  if (live?.status !== 'active' || observation.status !== 'live') return null;
  const { callsign, departure, registration } = observation.data;
  if (callsign !== live.callsign || departure !== live.departure) return null;
  if (registration) return { registration };
  const planned = listed(await store.get(SCHEDULE_PATH)).find(({ id }) => id === live.id);
  return planned?.airframe && planned.aircraft === live.aircraft
    ? { registration: planned.registration }
    : null;
}

// Once a minute after the tracker (DA-FR-201).
export async function settleFleet({ store, source, now }) {
  const observation = observeNetwork(source, OWNER_CID, now);
  const known = await store.get(FLEET_PATH);
  if (!known?.open && observation.status !== 'live') return 'idle';
  const live = await store.get(CURRENT_PATH);
  const airframe = await flying(store, live, observation);
  const flight = known?.open?.flight;
  const followed =
    !flight || flight === live?.id ? live : await store.get('flightHistory/' + flight);
  const run = (fleet) =>
    step(
      { aircraft: aircraftOf(fleet), open: fleet?.open ?? null, lost: lostOf(fleet) },
      live,
      fleet?.open?.flight === followed?.id ? followed : null,
      airframe,
      now,
    );
  const changed = (fleet, next) =>
    next.open !== (fleet?.open ?? null) || next.aircraft !== aircraftOf(fleet);
  if (!known ? !airframe : !changed(known, run(known))) return 'unchanged';
  return store.transaction(async (tx) => {
    const [current] = await tx.get(FLEET_PATH);
    const next = run(current);
    if (current && !changed(current, next)) return { result: 'unchanged', writes: [] };
    const data = { ...next, updatedAt: now };
    return {
      result: 'changed',
      writes: [current ? tx.update(FLEET_PATH, data) : tx.create(FLEET_PATH, data)],
    };
  });
}

// What everybody may see (DA-FR-202).
export function publicFleet(fleet) {
  const { open } = fleet ?? {};
  return {
    aircraft: aircraftOf(fleet)
      .toSorted((a, b) => (b.id === open?.id) - (a.id === open?.id) || byRecent(a, b))
      .map(({ createdAt: _, stored, ...item }) => ({
        ...item,
        state: open?.id === item.id ? 'flying' : stored ? 'stored' : 'active',
        ...(open?.id === item.id ? { route: [open.departure, open.arrival] } : {}),
      })),
  };
}

function hours(value) {
  const match = /^(\d{1,5})(?::([0-5]\d))?$/.exec(clean(value) || '0');
  return match ? (Number(match[1]) * 60 + Number(match[2] ?? 0)) * MINUTE : refuse('hours');
}

function read(input) {
  const registration = clean(input?.registration).toUpperCase();
  if (!/^[A-Z0-9]{1,4}-?[A-Z0-9]{1,6}$/.test(registration) || letters(registration).length < 3)
    refuse('registration');
  const aircraft = clean(input.aircraft).toUpperCase();
  if (!/^[A-Z0-9]{2,8}$/.test(aircraft)) refuse('aircraft');
  const location = clean(input.location).toUpperCase();
  if (!Object.hasOwn(coordinates.airports, location)) refuse('airport');
  const name = clean(input.name);
  const count = clean(input.flights) || '0';
  const addon = clean(input.addon);
  const simulator = clean(input.simulator);
  if (name.length > 40 || addon.length > 40 || !SIMULATORS.includes(simulator)) refuse('invalid');
  if (!/^\d{1,5}$/.test(count)) refuse('flights');
  return {
    ...{ registration, aircraft, name, addon, simulator },
    ...{ location, stored: input.stored === true },
    ...{ durationMs: hours(input.hours), flights: Number(count) },
  };
}

const coming = (schedule, id) =>
  listed(schedule).some(
    ({ airframe, status }) =>
      airframe === id &&
      status !== 'cancelled' &&
      [...AWAITING, 'draft', 'departed'].includes(status),
  );

async function change(store, owner, now, action, run) {
  return store.transaction(async (tx) => {
    const [fleet, schedule] = await tx.get(FLEET_PATH, SCHEDULE_PATH);
    const { aircraft, target } = run(aircraftOf(fleet), schedule, fleet?.open);
    const data = { ...fleet, aircraft, open: fleet?.open ?? null, updatedAt: now };
    return {
      result: publicFleet(data),
      writes: [
        fleet ? tx.update(FLEET_PATH, data) : tx.create(FLEET_PATH, data),
        tx.create('adminLog/' + crypto.randomUUID(), { action, target, by: owner, at: now }),
      ],
    };
  });
}

// The owner adds an aircraft or changes it (DA-FR-204).
export async function saveAircraft(store, owner, input, now) {
  const value = read(input);
  const id = airframeId(value.registration, value.aircraft);
  return change(store, owner, now, 'fleet-save', (aircraft, schedule) => {
    const previous = aircraft.find((item) => item.id === id);
    if (input.id ? input.id !== id || !previous : previous) refuse(input.id ? 'identity' : 'known');
    // A flight counted since the form was opened would be lost (DA-FR-394).
    if (previous && input.seen !== undefined && input.seen !== previous.lastFlightAt)
      refuse('flown');
    if (!previous && aircraft.length >= LIMIT) refuse('full');
    if (value.stored && coming(schedule, id)) refuse('planned');
    const item = {
      ...{ lastFlightAt: 0, log: [], createdAt: now, ...previous },
      ...{ id, ...value },
    };
    return { aircraft: [...aircraft.filter((other) => other !== previous), item], target: id };
  });
}

export async function removeAircraft(store, owner, input, now) {
  return change(store, owner, now, 'fleet-remove', (aircraft, schedule, open) => {
    if (!aircraft.some(({ id }) => id === input.id)) refuse('notFound');
    if (open?.id === input.id || coming(schedule, input.id)) refuse('planned');
    return { aircraft: aircraft.filter(({ id }) => id !== input.id), target: input.id };
  });
}

// The aircraft that the owner gives to a planned flight (DA-FR-203).
export function assign(fleet, flights, flight, airframe) {
  if (!airframe) return { flight, away: '' };
  const item = aircraftOf(fleet).find(({ id }) => id === airframe);
  if (!item) refuse('airframe');
  if (item.stored) refuse('stored');
  if (item.aircraft !== flight.aircraft) refuse('airframeType');
  const before = flights
    .filter(
      (other) =>
        other.id !== flight.id &&
        other.airframe === airframe &&
        [...AWAITING, 'departed'].includes(other.status) &&
        other.departsAt < flight.departsAt,
    )
    .sort((a, b) => b.departsAt - a.departsAt)[0];
  const place = before?.arrival ?? item.location;
  return {
    flight: { ...flight, airframe, registration: item.registration },
    away: place === flight.departure ? '' : place,
  };
}
