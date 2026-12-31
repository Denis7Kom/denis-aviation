import { LIVE_MAX_AGE, recent, distanceTo } from '../live-flight/state.js';

export const PHASES = [
  'unknown',
  'gate',
  'pushback',
  'taxiOut',
  'takeoff',
  'climb',
  'cruise',
  'descent',
  'approach',
  'landing',
  'taxiIn',
  'parked',
];
const DEPARTURE_PHASES = ['gate', 'pushback'];
const ARRIVAL_PHASES = ['climb', 'cruise', 'descent', 'approach', 'landing', 'taxiIn', 'parked'];
const LANDED_PHASES = ['landing', 'taxiIn', 'parked'];
const AIRBORNE_PHASES = ['climb', 'cruise', 'descent', 'approach'];
export const isAirborne = (phase) => phase === 'takeoff' || AIRBORNE_PHASES.includes(phase);
export const DISPLAY_PUSHBACK_AFTER = 30 * 60_000;
const SENSOR_MAX_AGE = 20_000;
// A published phase comes every 10 s from the collector or once a minute from the VATSIM feed.
export const TELEMETRY_MAX_AGE = 150_000;

function airportDistance(code, position) {
  return distanceTo(code, {
    latitude: position.latitude,
    longitude: position.longitude,
  });
}

function networkIdentity(data) {
  return data?.callsign &&
    data.logon &&
    data.departure &&
    data.arrival &&
    data.departure !== data.arrival &&
    data.aircraft
    ? JSON.stringify([data.callsign, data.logon, data.departure, data.arrival])
    : '';
}

export function estimateDeparturePhase(observation, stationary, now, prior) {
  const data = observation.data;
  const key = networkIdentity(data);
  const recentObservation = observation.status === 'live' && recent(observation.time, now);
  if (
    !recentObservation ||
    !key ||
    data.speed === null ||
    data.speed > 2 ||
    data.altitude === null ||
    airportDistance(data.departure, data) > 4
  ) {
    const before = prior?.data;
    const elapsed = observation.time - (prior?.time ?? NaN);
    if (
      recentObservation &&
      key &&
      prior?.status === 'live' &&
      networkIdentity(before) === key &&
      elapsed > 0 &&
      elapsed <= LIVE_MAX_AGE &&
      data.speed >= 100 &&
      before.speed >= 100 &&
      data.altitude !== null &&
      before.altitude !== null
    ) {
      const rate = ((data.altitude - before.altitude) * 60_000) / elapsed;
      const phase =
        rate >= 400
          ? 'climb'
          : rate <= -400
            ? 'descent'
            : data.altitude >= 10_000 && Math.abs(rate) <= 150
              ? 'cruise'
              : null;
      if (phase) return { stationary: null, display: { phase, estimated: true } };
    }
    return { stationary: null, display: null };
  }
  // With public telemetry alone, only a continuous observation near departure can be timed.
  // A monotonic source update prevents counting a provider's repeated snapshot as new evidence.
  const continuous =
    stationary?.key === key &&
    observation.time >= stationary.last &&
    observation.time - stationary.last <= LIVE_MAX_AGE &&
    Math.abs(data.altitude - stationary.altitude) <= 150 &&
    airportDistanceBetween(data, stationary) <= 0.02;
  const next = continuous
    ? { ...stationary, last: observation.time }
    : {
        key,
        since: observation.time,
        last: observation.time,
        altitude: data.altitude,
        latitude: data.latitude,
        longitude: data.longitude,
      };
  return {
    stationary: next,
    display: {
      phase: next.last - next.since >= DISPLAY_PUSHBACK_AFTER ? 'pushback' : 'gate',
      estimated: true,
    },
  };
}

function sensorUsable(sample, now) {
  return (
    sample &&
    recent(sample.time, now, SENSOR_MAX_AGE) &&
    typeof sample.onGround === 'boolean' &&
    typeof sample.pushback === 'boolean' &&
    typeof sample.parkingBrake === 'boolean' &&
    [
      sample.latitude,
      sample.longitude,
      sample.agl,
      sample.speed,
      sample.forward,
      sample.vertical,
    ].every(Number.isFinite) &&
    Math.abs(sample.latitude) <= 90 &&
    Math.abs(sample.longitude) <= 180 &&
    sample.speed >= 0
  );
}

function stationaryAtArrival(last, sample, nearArrival) {
  return (
    last === 'taxiIn' &&
    sample.onGround &&
    nearArrival &&
    sample.speed <= 1 &&
    sample.parkingBrake &&
    Number.isFinite(sample.stationarySince) &&
    sample.time - sample.stationarySince >= 3000
  );
}

function nextPhase(last, sample, data) {
  const nearDeparture = airportDistance(data.departure, sample) <= 4;
  const nearArrival = airportDistance(data.arrival, sample) <= 4;
  if (!sample.onGround) {
    if (sample.agl <= 400 && sample.vertical >= 0 && !ARRIVAL_PHASES.includes(last))
      return 'takeoff';
    if (sample.vertical < -350) return sample.agl <= 3000 && nearArrival ? 'approach' : 'descent';
    if (sample.vertical > 350 || sample.agl < 3000) return 'climb';
    return 'cruise';
  }
  if (AIRBORNE_PHASES.includes(last)) return 'landing';
  if (last === 'landing' || last === 'taxiIn') {
    if (last === 'landing' && sample.speed > 45) return 'landing';
    if (stationaryAtArrival(last, sample, nearArrival) && sample.arrivalStand) return 'parked';
    return 'taxiIn';
  }
  if (last === 'takeoff' || last === 'taxiOut') return 'taxiOut';
  if (!nearDeparture) return 'unknown';
  if (sample.pushback) return 'pushback';
  if (sample.forward > 1.7 && sample.speed > 1) return 'taxiOut';
  if (sample.forward > 0.5 && sample.speed > 0.3) return 'unknown';
  if (last === 'pushback' && sample.speed <= 2) return 'pushback';
  if (sample.parkingBrake && sample.speed <= 2) return 'gate';
  return 'unknown';
}

export function stepFlight(current, observation, sample, now, allocateId) {
  const data = observation.data;
  const sameConnection =
    current && data?.logon === current.logon && data?.callsign === current.callsign;
  const valid =
    observation.status === 'live' &&
    recent(observation.time, now) &&
    networkIdentity(data) &&
    sensorUsable(sample, now);
  const matchingPosition = valid && samePlace(observation, sample);
  if (!valid || !matchingPosition) {
    return current?.status === 'active'
      ? { ...current, status: 'uncertain', arrivalStationary: false, timingReliable: false }
      : current;
  }
  const terminal = current?.status === 'completed' || current?.status === 'closed';
  const turnaround =
    current?.status === 'completed' &&
    sameConnection &&
    data.departure === current.arrival &&
    data.arrival !== current.arrival &&
    sample.onGround &&
    sample.speed <= 2 &&
    sample.parkingBrake;
  if (terminal && sameConnection && !turnaround) return current;

  // A brief new network connection can reattach only while the same local sensor stream
  // is independently continuous and the filed identity is compatible.
  const reconnect =
    !sameConnection &&
    (current?.status === 'active' || current?.status === 'uncertain') &&
    current.collector === sample.collector &&
    now - current.telemetryTime <= LIVE_MAX_AGE &&
    data.callsign === current.callsign &&
    data.departure === current.departure &&
    data.arrival === current.arrival &&
    data.aircraft === current.aircraft;

  if (current && !sameConnection && !reconnect && !terminal) {
    return current.status === 'active'
      ? { ...current, status: 'uncertain', arrivalStationary: false, timingReliable: false }
      : current;
  }

  const matched = !terminal && (sameConnection || reconnect);
  if (matched && data.departure !== current.departure) {
    return current.status === 'uncertain'
      ? current
      : { ...current, status: 'uncertain', arrivalStationary: false, timingReliable: false };
  }
  if (
    matched &&
    sample.onGround &&
    (AIRBORNE_PHASES.includes(current.phase) || ['landing', 'taxiIn'].includes(current.phase)) &&
    (current.status === 'uncertain' ||
      current.collector !== sample.collector ||
      now - current.telemetryTime > LIVE_MAX_AGE)
  ) {
    return current.status === 'uncertain'
      ? current
      : { ...current, status: 'uncertain', arrivalStationary: false, timingReliable: false };
  }
  const previous = matched ? current.phase : 'unknown';
  const phase = nextPhase(previous, sample, data);
  if (!matched && phase === 'unknown') return current;
  if (turnaround && phase !== 'gate') return current;
  const parked = phase === 'parked';
  const airborneObservedAt =
    (matched && current.airborneObservedAt) ||
    (!sample.onGround && isAirborne(phase) ? sample.time : 0);
  const moving = phase === 'pushback' || phase === 'taxiOut';
  const blockOffAt = matched
    ? current.blockOffAt || (moving ? sample.time : 0)
    : moving
      ? sample.time
      : 0;
  const timingReliable = matched
    ? Number.isFinite(current.blockOffAt) &&
      current.timingReliable !== false &&
      (current.blockOffAt === 0 ||
        // Timing stays reliable only while the same collector session observed the flight
        // without a long gap. A restarted collector gets a new id: owner review decides.
        (current.collector === sample.collector &&
          sample.time >= current.telemetryTime &&
          sample.time - current.telemetryTime <= LIVE_MAX_AGE))
    : true;
  // Only the simulator knows it; a go-around forgets it (DA-FR-231).
  const landingRate = LANDED_PHASES.includes(phase)
    ? sample.landingRate || (matched && current.landingRate) || 0
    : 0;
  const boardingClosed =
    (matched && current.boardingClosed) ||
    (!DEPARTURE_PHASES.includes(phase) && phase !== 'unknown');
  return {
    id: matched ? current.id : allocateId(),
    status: parked ? 'completed' : 'active',
    phase,
    callsign: data.callsign,
    logon: data.logon,
    departure: data.departure,
    arrival: data.arrival,
    aircraft: data.aircraft,
    boardingClosed,
    telemetryTime: sample.time,
    collector: sample.collector,
    autoDepartureGate: matched ? current.autoDepartureGate || '' : '',
    autoArrivalGate: parked ? sample.arrivalStand : '',
    arrivalStationary: stationaryAtArrival(
      previous,
      sample,
      airportDistance(data.arrival, sample) <= 4,
    ),
    blockOffAt,
    ...(airborneObservedAt ? { airborneObservedAt } : {}),
    blockOnAt: parked ? sample.time : 0,
    timingReliable,
    ...(landingRate ? { landingRate } : {}),
  };
}

// The VATSIM position is up to a minute older than the sensor's, so the aircraft may be ahead of it
// by the distance flown in that time (DA-FR-181).
function samePlace({ data, time }, sample) {
  const flown =
    (Math.max(data.speed ?? 0, sample.speed) * Math.abs(sample.time - time)) / 3_600_000;
  return airportDistanceBetween(data, sample) <= 5 + flown;
}

function airportDistanceBetween(a, b) {
  if (a.latitude === null || a.longitude === null) return Infinity;
  const radians = Math.PI / 180;
  const lat = ((b.latitude - a.latitude) * radians) / 2;
  const lon = ((b.longitude - a.longitude) * radians) / 2;
  const s =
    Math.sin(lat) ** 2 +
    Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) * Math.sin(lon) ** 2;
  return 3440.065 * 2 * Math.asin(Math.sqrt(Math.min(1, s)));
}

// A flight announced by a filed plan waits this long after its planned departure (DA-FR-156).
export const PLAN_KEPT = 6 * 60 * 60_000;

export function awaitsDeparture(flight, now) {
  return (
    flight?.status === 'planned' &&
    Number.isSafeInteger(flight.departsAt) &&
    now <= flight.departsAt + PLAN_KEPT
  );
}

// Registration is open from the filed plan until the aircraft starts to taxi.
export function phasePermitsBooking(flight, now) {
  // The owner may have taken the flight of this plan off the sale (DA-FR-330).
  if (awaitsDeparture(flight, now)) return !flight.boardingClosed;
  return (
    flight?.status === 'active' &&
    !flight.boardingClosed &&
    recent(flight.telemetryTime, now, TELEMETRY_MAX_AGE) &&
    DEPARTURE_PHASES.includes(flight.phase)
  );
}

export function stationaryArrival(flight, observation) {
  return (
    flight.status === 'completed' &&
    flight.phase === 'parked' &&
    observation.data.arrival === flight.arrival &&
    observation.data.speed !== null &&
    observation.data.speed <= 2 &&
    airportDistance(flight.arrival, observation.data) <= 4
  );
}

export function visibleGate(flight, gates, observation, now) {
  if (
    !flight ||
    observation.status !== 'live' ||
    flight.callsign !== observation.data.callsign ||
    flight.logon !== observation.data.logon ||
    flight.status === 'uncertain' ||
    flight.status === 'closed' ||
    (!recent(flight.telemetryTime, now, TELEMETRY_MAX_AGE) &&
      !stationaryArrival(flight, observation))
  )
    return null;
  const departure =
    (gates?.departureAirport === flight.departure && gates.departureGate) ||
    flight.autoDepartureGate;
  if (DEPARTURE_PHASES.includes(flight.phase) && departure)
    return { kind: 'departure', airport: flight.departure, gate: departure };
  if (!ARRIVAL_PHASES.includes(flight.phase)) return null;
  const arrival = gates?.arrivalAirport === flight.arrival ? gates : {};
  const actual = arrival.actualArrivalGate || flight.autoArrivalGate;
  if (flight.phase === 'parked' && actual)
    return { kind: 'actual', airport: flight.arrival, gate: actual };
  return arrival.plannedArrivalGate
    ? { kind: 'planned', airport: flight.arrival, gate: arrival.plannedArrivalGate }
    : null;
}
