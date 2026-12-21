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

export function estimatedArrival(data, phase, reference) {
  if (!AIRBORNE.includes(phase) || !Number.isFinite(reference)) return null;
  if (data?.speed === null || !(data.speed >= MIN_ESTIMATE_SPEED)) return null;
  const distance = distanceTo(data.arrival, data);
  if (!Number.isFinite(distance)) return null;
  return Math.round(reference + (distance / data.speed) * 60 * MINUTE);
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
