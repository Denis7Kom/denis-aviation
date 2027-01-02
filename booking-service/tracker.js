import { liveMetadataChanged } from './cabin-publication.js';
import {
  OWNER_CID,
  milesBetween,
  observeNetwork,
  observePrefile,
} from '../src/live-flight/state.js';
import { awaitsDeparture } from '../src/flight-lifecycle/phase.js';
import { plannedDeparture } from '../src/live-flight/eta.js';
import { SCHEDULE_PATH, adoptedId } from './schedule.js';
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
export const RECONNECT_MS = 10 * MINUTE;
// The longest silence in the air after which the same flight goes on (DA-FR-333).
export const SILENCE_MS = 12 * 60 * MINUTE;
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

// A VATSIM takeoff label can mean a fast runway roll. A payment needs a sustained
// height gain over the observed ground or a fast track away from both airports.
function observedAirborne(phase, state, observation) {
  if (!AIRBORNE.includes(phase)) return false;
  const { data } = observation;
  if (Number.isFinite(state.groundAltitude) && data.altitude - state.groundAltitude >= 350)
    return true;
  return (
    distanceTo(data.departure, data) > NEAR_AIRPORT_NM &&
    distanceTo(data.arrival, data) > NEAR_AIRPORT_NM
  );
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
    ...(observedAirborne(phase, {}, observation) ? { airborneObservedAt: time } : {}),
    blockOnAt: 0,
    // The start of a flight first seen while moving was missed.
    timingReliable: atGate,
  };
}

const samePlan = (flight, plan) =>
  ['callsign', 'departure', 'arrival', 'aircraft'].every((key) => flight?.[key] === plan[key]);

// The flight announced by the owner's filed plan while the owner is offline (DA-FR-156).
// Returns the same `flight` object when there is nothing new to announce.
export function stepPlan(flight, plan, now, allocateId) {
  if (!plan || flight?.status === 'active') return flight;
  if (!/^[A-Z0-9]{2,12}$/.test(plan.callsign) || !/^[A-Z0-9]{2,8}$/.test(plan.aircraft))
    return flight;
  const same = samePlan(flight, plan);
  const kept = same && (awaitsDeparture(flight, now) || waitsAtStand(flight, now));
  if (kept && flight.status === 'planned' && flight.departsAt === plan.departsAt) return flight;
  // The plan of a flight that has already been flown can stay in the feed after the landing.
  if (same && !kept && flight.status !== 'planned' && plan.departsAt <= flight.telemetryTime)
    return flight;
  return {
    id: kept ? flight.id : allocateId(),
    status: 'planned',
    phase: 'unknown',
    callsign: plan.callsign,
    logon: 0,
    departure: plan.departure,
    arrival: plan.arrival,
    aircraft: plan.aircraft,
    boardingClosed: kept && flight.boardingClosed === true,
    telemetryTime: now,
    departsAt: plan.departsAt,
    collector: NETWORK_OBSERVER,
    autoDepartureGate: '',
    autoArrivalGate: '',
    arrivalStationary: false,
    blockOffAt: 0,
    blockOnAt: 0,
    timingReliable: false,
  };
}

// The arrival airport planned before a diversion, while the plan names another one (DA-FR-172).
function diversion(flight, arrival) {
  const planned = flight.divertedFrom || flight.arrival;
  return planned === arrival ? {} : { divertedFrom: planned };
}

// A flight whose connection was lost at the stand goes on from there (DA-FR-392).
const waitsAtStand = (flight, now) =>
  flight?.status === 'uncertain' && !flight.blockOffAt && now - flight.telemetryTime <= SILENCE_MS;

// Is the observed connection the flight already being followed?
function continues(flight, observation) {
  const { data, time } = observation;
  const sameRoute =
    flight.callsign === data.callsign &&
    flight.departure === data.departure &&
    flight.arrival === data.arrival;
  if (flight.logon !== data.logon) {
    const silence = time - flight.telemetryTime;
    // After a longer silence the flight goes on only in the air, away from the departure airport:
    // on the ground it may be a new attempt, or a landing that nobody has seen (DA-FR-333).
    const flying =
      flight.blockOffAt > 0 &&
      ARRIVING.includes(flight.phase) &&
      data.speed > TAXI_MAX_KT &&
      distanceTo(data.departure, data) > NEAR_AIRPORT_NM;
    const waiting =
      waitsAtStand(flight, time) &&
      flight.aircraft === data.aircraft &&
      distanceTo(data.departure, data) <= NEAR_AIRPORT_NM;
    return sameRoute && (silence <= RECONNECT_MS || waiting || (flying && silence <= SILENCE_MS));
  }
  // Before the aircraft moves, another plan is another flight: tickets are bound to the plan.
  const unmoved = !flight.blockOffAt;
  if (unmoved && !(sameRoute && flight.aircraft === data.aircraft)) return false;
  return flight.callsign === data.callsign && flight.departure === data.departure;
}

function sample(id, observation, stationarySince, phase, groundAltitude) {
  const { altitude } = observation.data;
  const ground = ['gate', 'pushback', 'taxiOut'].includes(phase) ? altitude : groundAltitude;
  return {
    id,
    altitude,
    time: observation.time,
    stationarySince,
    ...(Number.isFinite(ground) ? { groundAltitude: ground } : {}),
  };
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
    // The first movement was seen: its time stays good when the flight goes on (DA-FR-333).
    const lost = { ...uncertain(flight), timingReliable: flight.timingReliable };
    return { flight: silence > RECONNECT_MS ? lost : flight, state };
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
    const { divertedFrom, ...kept } = flight;
    const airborneObservedAt =
      flight.airborneObservedAt || (observedAirborne(phase, known, observation) ? time : 0);
    const next = {
      ...kept,
      ...diversion(flight, data.arrival),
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
      ...(airborneObservedAt ? { airborneObservedAt } : {}),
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
      state: sample(flight.id, observation, stationarySince, phase, known.groundAltitude),
    };
  }

  // A finished flight on the same connection is followed only by its turnaround.
  if (flight && !followed && flight.logon === data.logon && data.departure !== flight.arrival)
    return { flight, state };
  if (flight && data.logon < flight.logon) return { flight, state };
  // Tickets sold for the filed plan stay valid when the owner connects with the same plan.
  const announced = awaitsDeparture(flight, now) && samePlan(flight, data);
  const next = begin(observation, announced ? flight.id : allocateId());
  if (next && announced && flight.boardingClosed) next.boardingClosed = true;
  if (!next || (flight?.logon === data.logon && next.phase !== 'gate')) return { flight, state };
  return { flight: next, state: sample(next.id, observation, 0, next.phase) };
}

// A published flight and the live flight are one record (DA-FR-191).
async function recognised(tx, step, previous, flights, observation) {
  const { flight, state } = step;
  if (!flight || !['planned', 'active'].includes(flight.status) || !flights.length) return step;
  const fresh = flight.id !== previous?.id;
  if (!fresh && flight.blockOffAt) return step;
  const [sold] = await tx.get('reservationFlights/' + flight.id);
  const times = departures(flight, observation);
  const id = adoptedId({ flights, flight, fresh, sold, times });
  if (id === flight.id) return step;
  return {
    // A flight taken off the sale leaves no trace on the next one.
    flight: { ...flight, id, boardingClosed: Boolean(flight.blockOffAt) && flight.boardingClosed },
    state: state?.id === flight.id ? { ...state, id } : state,
  };
}

const REMEMBERED = 20;
// The latest completed flights that were given to the queue, the newest first.
export const queuedFlights = (credits) => credits?.known ?? [credits?.queued].filter(Boolean);

// A flight is queued once, whoever completed it: this service, the collector or the owner by hand.
const unqueued = (flight, credits) =>
  flight?.status === 'completed' && !queuedFlights(credits).includes(flight.id);

// The queue with one more flight. While another flight is credited, the new one waits (DA-FR-391).
export function enqueue(credits, id) {
  const known = [id, ...queuedFlights(credits).filter((flight) => flight !== id)].slice(
    0,
    REMEMBERED,
  );
  return credits?.flight
    ? { ...credits, known, next: [...(credits.next ?? []), id] }
    : { flight: id, queued: id, after: '', attempts: 0, known, next: [] };
}

const listed = (schedule) => (Array.isArray(schedule?.flights) ? schedule.flights : []);

// The instants at which the feed says that this flight leaves.
function departures(flight, { data, time }) {
  if (flight.status === 'planned') return [flight.departsAt];
  const filed = plannedDeparture(data?.filedDeparture, time);
  return filed === null ? [time] : [time, filed];
}

// Follows the owner's flight once a minute while the collector on the owner's computer is
// silent (DA-FR-145). The collector has better evidence, so its fresh record is never touched.
export async function trackFlight({ store, feed, now, allocateId = () => crypto.randomUUID() }) {
  const source = await feed();
  const observation = observeNetwork(source, OWNER_CID, now);
  const plan = observePrefile(source, OWNER_CID, now);
  if (!['live', 'offline'].includes(observation.status)) return 'skipped';
  if (observation.status === 'offline') {
    const flight = await store.get(CURRENT_PATH);
    const waiting =
      flight?.status === 'completed' && unqueued(flight, await store.get(CREDITS_PATH));
    const next = stepPlan(flight, plan, now, allocateId);
    if (flight?.status !== 'active' && !waiting && next === flight) {
      // The owner may publish the flight after its plan was filed (DA-FR-191).
      const flights =
        plan && flight?.status === 'planned' ? listed(await store.get(SCHEDULE_PATH)) : [];
      const times = [flight?.departsAt];
      if (!flights.length || adoptedId({ flights, flight, times }) === flight.id) return 'idle';
    }
  }
  return store.transaction(async (tx) => {
    const [current, state, credits, schedule] = await tx.get(
      CURRENT_PATH,
      STATE_PATH,
      CREDITS_PATH,
      SCHEDULE_PATH,
    );
    const [archive] = current ? await tx.get(historyPath(current.id)) : [null];
    const flight = current ? { ...current, collector: archive?.collector ?? '' } : null;
    if (
      flight?.status === 'active' &&
      flight.collector !== NETWORK_OBSERVER &&
      now - flight.telemetryTime < COLLECTOR_FRESH_MS
    )
      return { result: 'collector', writes: [] };
    const planned =
      observation.status === 'offline' ? stepPlan(flight, plan, now, allocateId) : flight;
    const observed =
      planned === flight
        ? stepNetwork(flight, state, observation, now, allocateId)
        : { flight: planned, state };
    const step = await recognised(tx, observed, flight, listed(schedule), observation);
    const set = (path, exists, data) => (exists ? tx.update(path, data) : tx.create(path, data));
    // Queued in the same transaction, so a completed flight never misses its credits.
    const landed = [step.flight, flight].find((item) => unqueued(item, credits));
    const queue = landed ? [set(CREDITS_PATH, credits, enqueue(credits, landed.id))] : [];
    if (step.flight === flight) return { result: landed ? 'queued' : 'unchanged', writes: queue };

    liveMetadataChanged(tx, flight, step.flight);
    const updatedAt = new Date(now);
    const { collector, ...projection } = step.flight;
    const same = step.flight.id === flight?.id;
    // A plan filed again returns to the record of its flight.
    const [record] = same ? [archive] : await tx.get(historyPath(step.flight.id));
    const writes = [
      set(CURRENT_PATH, current, { ...projection, updatedAt }),
      set(historyPath(step.flight.id), record, { ...projection, collector, updatedAt }),
    ];
    if (step.state !== state) writes.push(set(STATE_PATH, state, step.state));
    writes.push(...queue);
    // A flight left behind by a new one ends without a completion.
    if (!same && ['active', 'planned'].includes(archive?.status))
      writes.push(tx.update(historyPath(flight.id), { ...uncertain(archive), updatedAt }));
    return { result: step.flight.status + ' ' + step.flight.phase, writes };
  });
}
