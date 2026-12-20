import { icao, recent } from './state.js';

const NETWORK = 'https://data.vatsim.net/v3/vatsim-data.json';
const AUDIO = 'https://data.vatsim.net/v3/transceivers-data.json';
const METAR = 'https://metar.vatsim.net/';
export const WEATHER_INTERVAL = 600_000;

async function response(url, signal) {
  const result = await fetch(url, {
    signal,
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  if (!result.ok) throw new Error('VATSIM HTTP ' + result.status);
  return result;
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
