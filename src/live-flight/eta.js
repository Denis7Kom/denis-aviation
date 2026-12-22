import { distanceTo } from './state.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const AIRBORNE = ['climb', 'cruise', 'descent', 'approach'];
export const MIN_ESTIMATE_SPEED = 100;

// The filed departure time is a UTC time of day without a date. Use the instant with that
// time of day nearest to the reference time (within 12 hours). Exactly 12 hours away is
// ambiguous, so no date is guessed.
export function plannedDeparture(minuteOfDay, reference) {
  if (!Number.isInteger(minuteOfDay) || !Number.isFinite(reference)) return null;
  const midnight = Math.floor(reference / DAY) * DAY;
  const candidates = [-1, 0, 1].map((offset) => midnight + offset * DAY + minuteOfDay * MINUTE);
  const distances = candidates.map((candidate) => Math.abs(candidate - reference));
  const nearest = Math.min(...distances);
  if (nearest * 2 >= DAY || distances.filter((distance) => distance === nearest).length > 1)
    return null;
  return candidates[distances.indexOf(nearest)];
}

export function resolvePlan(data, reference) {
  if (!Number.isInteger(data?.filedDuration) || data.filedDuration <= 0) return null;
  const departure = plannedDeparture(data.filedDeparture, reference);
  if (departure === null) return null;
  return { departure, arrival: departure + data.filedDuration * MINUTE };
}

const sessionKey = (data) =>
  JSON.stringify([data.logon, data.callsign, data.departure, data.arrival]);
const planKey = (data) => JSON.stringify([data.filedDeparture, data.filedDuration]);

// Keeps the first valid plan of a flight session as the delay baseline. A plan resolved once
// is not re-dated as time passes; only a changed filing is resolved again, as a revision.
export function trackPlan(state, data, reference) {
  if (!data || !data.callsign || !data.departure || !data.arrival) return null;
  const session = sessionKey(data);
  const key = planKey(data);
  const same = state?.session === session;
  if (same && state.key === key && state.current) return state;
  const current = resolvePlan(data, reference);
  if (!current)
    return same ? { ...state, key, current: null } : { session, key, first: null, current: null };
  return {
    session,
    key,
    first: same && state.first ? state.first : current,
    current,
  };
}

// Typical figures of an airliner for the part of the flight that is still ahead. They are
// checked against recorded VATSIM landings (docs/TEST_STRATEGY.md, DA-TF-LIVE-04-B).
const APPROACH_SPEED = 150;
const APPROACH_MILES = 12;
const DESCENT_MILES_PER_1000_FT = 3;
const CLIMB_FEET_PER_MINUTE = 1_800;
const EXTRA_MILES = 10;

// Hours to fly the miles over which the speed changes evenly from one value to the other.
function hoursBetweenSpeeds(miles, from, to) {
  if (Math.abs(from - to) < 1) return miles / to;
  return (miles * Math.log(from / to)) / (from - to);
}

// Level flight at the given speed, then the descent with braking and the final approach.
function hoursToLand(miles, altitude, speed) {
  if (speed <= APPROACH_SPEED) return miles / speed;
  const approach = Math.min(miles, APPROACH_MILES);
  const descent = Math.min(
    miles - approach,
    (Math.max(altitude, 0) / 1000) * DESCENT_MILES_PER_1000_FT,
  );
  return (
    (miles - approach - descent) / speed +
    hoursBetweenSpeeds(descent, speed, APPROACH_SPEED) +
    approach / APPROACH_SPEED
  );
}

// In the climb the speed still grows to the cruise speed of the plan. A short flight does not
// reach the planned level: the climb ends where the descent has to begin.
function hoursFromClimb(miles, data) {
  const cruise = Math.max(data.speed, data.cruiseSpeed);
  const average = (data.speed + cruise) / 2;
  const climbMiles = (feet) => (feet / CLIMB_FEET_PER_MINUTE / 60) * average;
  const descentMiles = (feet) => (feet / 1000) * DESCENT_MILES_PER_1000_FT;
  const room = miles - APPROACH_MILES - descentMiles(data.altitude);
  const feet = Math.min(
    Math.max(data.cruiseAltitude - data.altitude, 0),
    Math.max(room, 0) / (climbMiles(1) + descentMiles(1)),
  );
  const climb = climbMiles(feet);
  return climb / average + hoursToLand(miles - climb, data.altitude + feet, cruise);
}

// Estimated landing time, only for an airborne flight with usable speed and distance.
export function estimatedArrival(data, phase, reference) {
  if (!AIRBORNE.includes(phase) || !Number.isFinite(reference)) return null;
  if (data?.speed === null || !(data.speed >= MIN_ESTIMATE_SPEED)) return null;
  const distance = distanceTo(data.arrival, data);
  if (!Number.isFinite(distance)) return null;
  const altitude = data.altitude ?? 0;
  // Near the runway the detour is mostly flown already.
  const miles = distance + Math.min(EXTRA_MILES, distance / 5);
  const climbing = phase === 'climb' && data.cruiseSpeed && data.cruiseAltitude;
  const hours = climbing
    ? hoursFromClimb(miles, { ...data, altitude })
    : hoursToLand(miles, altitude, data.speed);
  return Math.round(reference + hours * 60 * MINUTE);
}

export function actualArrival(flight, data) {
  if (
    !flight ||
    flight.status !== 'completed' ||
    flight.phase !== 'parked' ||
    flight.callsign !== data.callsign ||
    flight.logon !== data.logon ||
    !Number.isSafeInteger(flight.blockOnAt) ||
    flight.blockOnAt <= 0
  )
    return null;
  return flight.blockOnAt;
}

export function delayMinutes(baseline, latest) {
  if (!Number.isFinite(baseline) || !Number.isFinite(latest)) return null;
  return Math.round((latest - baseline) / MINUTE);
}
