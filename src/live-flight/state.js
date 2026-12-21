import { airports } from '../data/airports.js';

export const OWNER_CID = 1942713;
export const POLL_INTERVAL = 30_000;
export const LIVE_MAX_AGE = 90_000;
const MINUTE = 60_000;
const airportCoordinates = new Map(airports.map((airport) => [airport[0], airport.slice(6, 8)]));
const radians = Math.PI / 180;

export function icao(value) {
  return typeof value === 'string' && /^[A-Z]{4}$/.test(value) ? value : null;
}

function text(value, limit) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function inRange(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
}

function stamp(value) {
  return typeof value === 'string' ? Date.parse(value) : NaN;
}

export function recent(time, now, maxAge = LIVE_MAX_AGE) {
  return Number.isFinite(time) && time <= now + 15_000 && now - time <= maxAge;
}

export function observeNetwork(feed, cid, now) {
  const snapshot = stamp(feed?.general?.update_timestamp);
  if (
    !Number.isSafeInteger(cid) ||
    !Array.isArray(feed?.pilots) ||
    !Number.isFinite(snapshot) ||
    snapshot > now + 15_000
  ) {
    return { status: 'unavailable' };
  }

  if (!recent(snapshot, now)) return { status: 'stale', time: snapshot };

  const matching = feed.pilots.filter((pilot) => pilot?.cid === cid);
  if (matching.length > 1 || feed.pilots.some((pilot) => !Number.isSafeInteger(pilot?.cid))) {
    return { status: 'unavailable' };
  }
  if (!matching.length) return { status: 'offline', time: snapshot };

  const pilot = matching[0];
  const time = stamp(pilot.last_updated);
  if (!Number.isFinite(time) || time > now + 15_000) return { status: 'unavailable' };
  if (!recent(time, now)) return { status: 'stale', time };
  const callsign = text(pilot.callsign, 12);
  const plan = pilot.flight_plan;
  const logon = stamp(pilot.logon_time);
  const duration =
    typeof plan?.enroute_time === 'string' && /^(\d{2})([0-5]\d)$/.exec(plan.enroute_time);
  const departureTime =
    typeof plan?.deptime === 'string' && /^([01]\d|2[0-3])([0-5]\d)$/.exec(plan.deptime);
  return {
    status: 'live',
    time,
    data: {
      callsign,
      uniqueCallsign:
        Boolean(callsign) &&
        feed.pilots.filter((row) => row.callsign === callsign).length === 1 &&
        !(
          Array.isArray(feed.controllers) &&
          feed.controllers.some((row) => row?.callsign === callsign)
        ),
      aircraft: text(plan?.aircraft_short || plan?.aircraft_faa, 16),
      departure: icao(plan?.departure),
      arrival: icao(plan?.arrival),
      route: text(plan?.route, 600),
      filedDuration: duration ? Number(duration[1]) * 60 + Number(duration[2]) : null,
      filedDeparture: departureTime
        ? Number(departureTime[1]) * 60 + Number(departureTime[2])
        : null,
      latitude: inRange(pilot.latitude, -90, 90),
      longitude: inRange(pilot.longitude, -180, 180),
      altitude: inRange(pilot.altitude, -2_000, 100_000),
      speed: inRange(pilot.groundspeed, 0, 3_000),
      heading: inRange(pilot.heading, 0, 359),
      logon: Number.isFinite(logon) && logon <= time ? logon : null,
    },
  };
}

// Great-circle distance in nautical miles from [latitude, longitude] to the aircraft.
export function milesBetween(coordinates, data) {
  if (!coordinates || data.latitude === null || data.longitude === null) return Infinity;
  const [latitude, longitude] = coordinates;
  const a =
    Math.sin(((latitude - data.latitude) * radians) / 2) ** 2 +
    Math.cos(latitude * radians) *
      Math.cos(data.latitude * radians) *
      Math.sin(((longitude - data.longitude) * radians) / 2) ** 2;
  return 3440.065 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export const knowsAirport = (code) => airportCoordinates.has(code);

export function learnAirports(places) {
  for (const [code, point] of Object.entries(places))
    if (!airportCoordinates.has(code)) airportCoordinates.set(code, point);
}

export function distanceTo(airport, data) {
  return milesBetween(airportCoordinates.get(airport), data);
}

export function weatherContext(observation, previous, context) {
  if (observation.status !== 'live') return null;
  const { data, time } = observation;
  if (
    !data.logon ||
    !data.callsign ||
    !data.departure ||
    !data.arrival ||
    data.departure === data.arrival ||
    data.altitude === null ||
    data.speed === null
  ) {
    return null;
  }
  const session = JSON.stringify([data.logon, data.callsign, data.departure, data.arrival]);
  const continuity = context?.session === session;
  const departureDistance = distanceTo(data.departure, data);
  const arrivalDistance = distanceTo(data.arrival, data);

  const prior = previous?.status === 'live' ? previous.data : null;
  if (
    continuity &&
    context.side === 'arrival' &&
    prior?.altitude != null &&
    data.altitude > prior.altitude + 400 &&
    data.speed > 60
  )
    return null;
  if (continuity && context.side === 'arrival' && arrivalDistance <= context.distance + 8) {
    return { ...context, distance: Math.min(arrivalDistance, context.distance) };
  }

  if (departureDistance <= 4 && data.speed <= 45) {
    return { side: 'departure', airport: data.departure, fieldAltitude: data.altitude, session };
  }
  if (
    continuity &&
    context.side === 'departure' &&
    departureDistance <= 6 &&
    data.altitude <= context.fieldAltitude + 800
  ) {
    return context;
  }

  // Sufficient evidence for a display estimate, without a flight-lifecycle decision.
  if (
    prior &&
    prior.logon === data.logon &&
    prior.callsign === data.callsign &&
    prior.departure === data.departure &&
    prior.arrival === data.arrival &&
    time > previous.time &&
    time - previous.time <= 2 * MINUTE &&
    prior.altitude !== null &&
    data.altitude < prior.altitude - 400 &&
    arrivalDistance <= 170 &&
    distanceTo(data.arrival, prior) > arrivalDistance + 1
  ) {
    return { side: 'arrival', airport: data.arrival, distance: arrivalDistance, session };
  }
  return null;
}
