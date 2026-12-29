import { icao, knowsAirport, learnAirports, recent } from './state.js';

const NETWORK = 'https://data.vatsim.net/v3/vatsim-data.json';
const AUDIO = 'https://data.vatsim.net/v3/transceivers-data.json';
const METAR = 'https://metar.vatsim.net/';
export const WEATHER_INTERVAL = 600_000;
export const SCHEDULE_INTERVAL = 300_000;
const HOUR = 3600_000;

async function response(url, signal) {
  const result = await fetch(url, {
    signal,
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  if (!result.ok) throw new Error('VATSIM HTTP ' + result.status);
  return result;
}

// Address of the booking service, or null when the configuration cannot be trusted.
export async function serviceAddress(signal) {
  const config = await (
    await fetch(
      new URL((document.body?.dataset?.siteRoot ?? '') + 'booking-config.json', document.baseURI),
      { signal, cache: 'no-store' },
    )
  ).json();
  const base = new URL(config.apiBase);
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash)
    return null;
  return base.href.replace(/\/$/, '');
}

// The published flights with the journeys that they make (DA-FR-184, 217), or null when the service
// does not answer.
export async function fetchTimetable(signal) {
  const base = await serviceAddress(signal);
  if (!base) return null;
  const result = await fetch(base + '/schedule', {
    signal,
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  if (!result.ok) return null;
  const { flights, journeys } = await result.json();
  if (!Array.isArray(flights)) return null;
  const known = flights.filter(
    (flight) =>
      Number.isSafeInteger(flight?.departsAt) &&
      icao(flight.departure) &&
      icao(flight.arrival) &&
      /^[A-Z0-9]{2,8}$/.test(flight.aircraft),
  );
  const ids = new Set(known.map(({ id }) => id));
  const complete = (journey) => journey?.flights?.every((id) => ids.has(id));
  return { flights: known, journeys: (journeys ?? []).filter(complete) };
}

export const fetchSchedule = async (signal) => (await fetchTimetable(signal))?.flights ?? null;

async function fetchList(path, name, signal) {
  const base = await serviceAddress(signal);
  if (!base) return null;
  const result = await fetch(base + path, {
    signal,
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  if (!result.ok) return null;
  const { [name]: list } = await result.json();
  return Array.isArray(list) ? list : null;
}

// Each list is null when the service does not answer.
// Individual aircraft of the fleet (DA-FR-202).
export const fetchFleet = (signal) => fetchList('/fleet', 'aircraft', signal);
// Completed flights that the site has recorded (DA-FR-210).
export const fetchLog = (signal) => fetchList('/log', 'flights', signal);

// Hours of the pilot from the history of the network (DA-FR-296). An answer older than the copy of
// this site, or an unclear one, is not used.
export async function fetchPilotMinutes(known, signal) {
  const base = await serviceAddress(signal);
  if (!base) return null;
  const result = await fetch(base + '/pilot-hours', { signal, credentials: 'omit' });
  if (result.status !== 200) return null;
  const { pilotMinutes } = await result.json();
  return Number.isSafeInteger(pilotMinutes) && pilotMinutes >= known ? pilotMinutes : null;
}

// The nearest published flight within 24 hours, for the home card (DA-FR-185).
export function nextOfSchedule(flights, now) {
  const next = (flights ?? [])
    .filter(
      ({ status, departsAt }) =>
        status === 'published' && departsAt > now - 3 * HOUR && departsAt <= now + 24 * HOUR,
    )
    .sort((a, b) => a.departsAt - b.departsAt)[0];
  return next ? { ...next, callsign: '', arrivesAt: next.arrivesAt ?? null, unfiled: true } : null;
}

// Values entered by hand by the administrator for the current flight (DA-FR-131).
export async function fetchManual(id, signal) {
  const base = await serviceAddress(signal);
  if (!base) return null;
  const result = await fetch(base + '/flight-manual', {
    signal,
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  if (!result.ok) return null;
  const data = await result.json();
  return data?.flightId === id ? data : null;
}

// The site knows the airports of the pilot's log. A new route needs the full list, once.
let placesLoaded = false;
export async function fetchPlaces(codes, signal) {
  if (placesLoaded || codes.every((code) => !code || knowsAirport(code))) return;
  const result = await fetch(new URL('assets/airports.json', document.baseURI), { signal });
  if (!result.ok) return;
  learnAirports(await result.json());
  placesLoaded = true;
}

export async function fetchNetwork(signal) {
  return (await response(NETWORK, signal)).json();
}

export function radioFrequencies(rows, pilot) {
  if (!pilot?.uniqueCallsign || !Array.isArray(rows)) return [];
  const matches = rows.filter((entry) => entry?.callsign === pilot.callsign);
  if (matches.length !== 1 || !Array.isArray(matches[0].transceivers)) return [];
  const frequencies = matches[0].transceivers
    .map((entry) => entry?.frequency)
    .filter(
      (frequency) =>
        Number.isInteger(frequency) &&
        frequency >= 118_000_000 &&
        frequency <= 136_990_000 &&
        frequency % 1000 === 0,
    );
  return [...new Set(frequencies)].slice(0, 4);
}

export async function fetchRadio(pilot, signal) {
  if (!pilot.uniqueCallsign) return [];
  const result = await response(AUDIO, signal);
  const sourceTime = Date.parse(result.headers.get('Last-Modified') ?? '');
  if (!recent(sourceTime, Date.now())) return [];
  return radioFrequencies(await result.json(), pilot);
}

export async function fetchMetar(airport, signal) {
  if (!icao(airport)) return null;
  const result = await response(METAR + airport + '?format=json', signal);
  if (result.status === 204) return null;
  const entries = await result.json();
  if (!Array.isArray(entries)) return null;
  const report = entries.find((entry) => entry?.id === airport)?.metar;
  return typeof report === 'string' && report.length <= 2048 ? report : null;
}
