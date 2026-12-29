import { airportCities } from '../data/airport-cities.js';
import { italianCities } from '../data/airport-labels.js';
import { airports } from '../data/airports.js';

const cities = new Map([
  ...Object.entries(airportCities).map(([code, [ru, en]]) => [code, { ru, en }]),
  ...airports.map(([code, , ru, en]) => [code, { ru, en }]),
]);

// City of a known airport for the page language, or an empty string.
export function airportCity(code, locale) {
  const city = cities.get(code);
  if (!city) return '';
  if (locale === 'ru') return city.ru;
  return locale === 'it' ? italianCities[city.en] || city.en : city.en;
}
