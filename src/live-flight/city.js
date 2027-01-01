import { airportCities } from '../data/airport-cities.js';
import { italianCities } from '../data/airport-labels.js';
import { airports } from '../data/airports.js';

const cities = new Map([
  ...Object.entries(airportCities).map(([code, [ru, en]]) => [code, { ru, en }]),
  ...airports.map(([code, , ru, en]) => [code, { ru, en }]),
]);

const localIata = new Map(airports.map(([code, iata]) => [code, iata]));
// One shared data-only script is loaded before the page bundles, instead of embedding
// the full catalogue in every consumer. If unavailable, the curated names still work.
function directoryEntry(code) {
  const directory = globalThis.DA_AIRPORT_PLACES;
  return directory && Object.hasOwn(directory, code) ? directory[code] : undefined;
}

// Passenger-facing IATA code where the airport actually has one.
export function airportIata(code) {
  const local = localIata.get(code);
  if (/^[A-Z]{3}$/.test(local ?? '')) return local;
  return directoryEntry(code)?.[1] ?? '';
}

// The curated translations win. Other places use the reference's published spelling.
export function airportCity(code, locale) {
  const city = cities.get(code);
  if (city) {
    if (locale === 'ru') return city.ru;
    return locale === 'it' ? italianCities[city.en] || city.en : city.en;
  }
  const name = directoryEntry(code)?.[0] ?? '';
  return locale === 'it' ? italianCities[name] || name : name;
}
