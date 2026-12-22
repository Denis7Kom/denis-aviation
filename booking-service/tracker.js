import { OWNER_CID, milesBetween, observeNetwork } from '../src/live-flight/state.js';
import coordinates from './airport-coordinates.json' with { type: 'json' };

// The site knows only the airports of the pilot's log; a new route needs the full list.
const distanceTo = (code, data) => milesBetween(coordinates.airports[code], data);

// Fixed observer id kept in the private flight record. It tells a flight followed from the
// public VATSIM feed from one followed by the collector on the owner's computer.
export const NETWORK_OBSERVER = '00000000-0000-4000-8000-000000001942';
export const STATE_PATH = 'flightTracker/current';
// Flight whose tickets still have to be credited (DA-FR-155).
export const CREDITS_PATH = 'flightTracker/credits';
const CURRENT_PATH = 'liveFlight/current';
const historyPath = (id) => 'flightHistory/' + id;

const MINUTE = 60_000;
const NEAR_AIRPORT_NM = 4;
const PUSHBACK_MAX_KT = 5;
const TAXI_MAX_KT = 45;
const COLLECTOR_FRESH_MS = 2 * MINUTE;
const RECONNECT_MS = 10 * MINUTE;
const PARKED_AFTER_MS = 5 * MINUTE;
const OFFLINE_CONFIRM_MS = 2 * MINUTE;
const CLIMB_RATE = 300;
const AIRBORNE = ['takeoff', 'climb', 'cruise', 'descent', 'approach'];
const ARRIVING = [...AIRBORNE, 'landing', 'taxiIn'];

function verticalRate(state, observation) {
  const elapsed = observation.time - state.time;
  if (!(elapsed >= 15_000 && elapsed <= 5 * MINUTE)) return null;
  return ((observation.data.altitude - state.altitude) * MINUTE) / elapsed;
}

function airbornePhase(last, state, observation) {
  const { data } = observation;
  const rate = verticalRate(state, observation);
  const toArrival = distanceTo(data.arrival, data);
  if (rate === null) {
    if (AIRBORNE.includes(last)) return last;
    return last !== 'unknown' || distanceTo(data.departure, data) <= 10 ? 'takeoff' : 'cruise';
  }
  if (rate >= CLIMB_RATE) return 'climb';
  if (rate <= -CLIMB_RATE) return toArrival <= 15 ? 'approach' : 'descent';
  if (toArrival <= 15 && ['descent', 'approach'].includes(last)) return 'approach';
  if (!AIRBORNE.includes(last)) return 'takeoff';
  return last === 'climb' && data.altitude < 10_000 ? 'climb' : 'cruise';
}

function phaseFromFeed(last, state, observation) {
  const { data } = observation;
  if (data.speed > TAXI_MAX_KT) return airbornePhase(last, state, observation);
  if (ARRIVING.includes(last)) {
    if (last !== 'takeoff' && distanceTo(data.arrival, data) <= NEAR_AIRPORT_NM) return 'taxiIn';
    if (last !== 'takeoff' || distanceTo(data.departure, data) > NEAR_AIRPORT_NM) return last;
    return 'taxiOut';
  }
  if (distanceTo(data.departure, data) > NEAR_AIRPORT_NM) return 'unknown';
  if (last === 'taxiOut' || data.speed > PUSHBACK_MAX_KT) return 'taxiOut';
  // The feed reports whole knots; one knot can be drift of a parked aircraft.
  if (last === 'pushback' || data.speed > 1) return 'pushback';
  return 'gate';
}

const trackable = ({ data }) =>
  Boolean(data.callsign && data.logon && data.departure && data.arrival && data.aircraft) &&
  data.departure !== data.arrival &&
  [data.speed, data.altitude, data.latitude, data.longitude].every((value) => value !== null);

const uncertain = (flight) => ({
  ...flight,
  status: 'uncertain',
  arrivalStationary: false,
  timingReliable: false,
});

function parked(flight, since) {
  return {
    ...flight,
    status: 'completed',
    phase: 'parked',
    arrivalStationary: true,
    blockOnAt: since,
    telemetryTime: since,
  };
}

function begin(observation, id) {
  const { data, time } = observation;
  const phase = phaseFromFeed('unknown', {}, observation);
  if (phase === 'unknown') return null;
  const atGate = phase === 'gate';
  return {
    id,
    status: 'active',
    phase,
    callsign: data.callsign,
    logon: data.logon,
    departure: data.departure,
    arrival: data.arrival,
    aircraft: data.aircraft,
    boardingClosed: !['gate', 'pushback'].includes(phase),
    telemetryTime: time,
    collector: NETWORK_OBSERVER,
    autoDepartureGate: '',
    autoArrivalGate: '',
    arrivalStationary: false,
    blockOffAt: atGate ? 0 : time,
    blockOnAt: 0,
    // The start of a flight first seen while moving was missed.
    timingReliable: atGate,
  };
}

// Is the observed connection the flight already being followed?
function continues(flight, observation) {
  const { data, time } = observation;
  const sameRoute =
    flight.callsign === data.callsign &&
    flight.departure === data.departure &&
    flight.arrival === data.arrival;
  if (flight.logon !== data.logon) return sameRoute && time - flight.telemetryTime <= RECONNECT_MS;
  // Before the aircraft moves, another plan is another flight: tickets are bound to the plan.
  const unmoved = !flight.blockOffAt;
  if (unmoved && !(sameRoute && flight.aircraft === data.aircraft)) return false;
  return flight.callsign === data.callsign && flight.departure === data.departure;
}

function sample(id, observation, stationarySince) {
  const { altitude } = observation.data;
  return { id, altitude, time: observation.time, stationarySince };
}

// One step of the flight followed from the feed. Returns the next flight and the observer's
// private state, or the same `flight` object when nothing is known to have changed.
export function stepNetwork(flight, state, observation, now, allocateId) {
  const followed = flight && ['active', 'uncertain'].includes(flight.status);
  const known = state?.id === flight?.id ? state : {};

  if (observation.status === 'offline') {
    if (flight?.status !== 'active') return { flight, state };
    const silence = observation.time - flight.telemetryTime;
    if (known.stationarySince && silence >= OFFLINE_CONFIRM_MS)
      return { flight: parked(flight, known.stationarySince), state };
    return { flight: silence > RECONNECT_MS ? uncertain(flight) : flight, state };
  }
  if (observation.status !== 'live' || !trackable(observation)) return { flight, state };

  const { data, time } = observation;
  if (followed && continues(flight, observation)) {
    if (time <= flight.telemetryTime) return { flight, state };
    const phase = phaseFromFeed(flight.phase, known, observation);
    if (phase === 'unknown') return { flight: uncertain(flight), state };
    const stationary = phase === 'taxiIn' && data.speed <= 1;
    const stationarySince = stationary ? known.stationarySince || time : 0;
    const moved = !['gate', 'unknown'].includes(phase);
    const next = {
      ...flight,
      status: 'active',
      phase,
      logon: data.logon,
      arrival: data.arrival,
      aircraft: data.aircraft,
      boardingClosed: flight.boardingClosed || !['gate', 'pushback'].includes(phase),
      telemetryTime: time,
      collector: NETWORK_OBSERVER,
      arrivalStationary: false,
      blockOffAt: flight.blockOffAt || (moved ? time : 0),
      timingReliable:
        flight.timingReliable === true &&
        (flight.collector === NETWORK_OBSERVER || !flight.blockOffAt) &&
        // The first movement must be seen soon after the last look at the parked aircraft.
        (flight.blockOffAt > 0 || !moved || time - flight.telemetryTime <= 3 * MINUTE),
    };
    return {
      flight:
        stationary && time - stationarySince >= PARKED_AFTER_MS
          ? parked(next, stationarySince)
          : next,
      state: sample(flight.id, observation, stationarySince),
    };
  }

  // A finished flight on the same connection is followed only by its turnaround.
  if (flight && !followed && flight.logon === data.logon && data.departure !== flight.arrival)
    return { flight, state };
  if (flight && data.logon < flight.logon) return { flight, state };
  const next = begin(observation, allocateId());
  if (!next || (flight?.logon === data.logon && next.phase !== 'gate')) return { flight, state };
  return { flight: next, state: sample(next.id, observation, 0) };
}

// Follows the owner's flight once a minute while the collector on the owner's computer is
// silent (DA-FR-145). The collector has better evidence, so its fresh record is never touched.
export async function trackFlight({ store, feed, now, allocateId = () => crypto.randomUUID() }) {
  const observation = observeNetwork(await feed(), OWNER_CID, now);
  if (!['live', 'offline'].includes(observation.status)) return 'skipped';
  if (observation.status === 'offline') {
    const flight = await store.get(CURRENT_PATH);
    if (flight?.status !== 'active') return 'idle';
  }
  return store.transaction(async (tx) => {
    const [current, state, credits] = await tx.get(CURRENT_PATH, STATE_PATH, CREDITS_PATH);
    const [archive] = current ? await tx.get(historyPath(current.id)) : [null];
    const flight = current ? { ...current, collector: archive?.collector ?? '' } : null;
    if (
      flight?.status === 'active' &&
      flight.collector !== NETWORK_OBSERVER &&
      now - flight.telemetryTime < COLLECTOR_FRESH_MS
    )
      return { result: 'collector', writes: [] };
    const step = stepNetwork(flight, state, observation, now, allocateId);
    if (step.flight === flight) return { result: 'unchanged', writes: [] };

    const updatedAt = new Date(now);
    const { collector, ...projection } = step.flight;
    const set = (path, exists, data) => (exists ? tx.update(path, data) : tx.create(path, data));
    const same = step.flight.id === flight?.id;
    const writes = [
      set(CURRENT_PATH, current, { ...projection, updatedAt }),
      set(historyPath(step.flight.id), same && archive, { ...projection, collector, updatedAt }),
    ];
    if (step.state !== state) writes.push(set(STATE_PATH, state, step.state));
    // Queued in the same transaction, so a completed flight never misses its credits.
    if (step.flight.status === 'completed') {
      const queue = { flight: step.flight.id, after: '', attempts: 0 };
      writes.push(set(CREDITS_PATH, credits, queue));
    }
    // A flight left behind by a new one ends without a completion.
    if (!same && archive?.status === 'active')
      writes.push(tx.update(historyPath(flight.id), { ...uncertain(archive), updatedAt }));
    return { result: step.flight.status + ' ' + step.flight.phase, writes };
  });
}
