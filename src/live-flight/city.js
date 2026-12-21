import { airports } from '../data/airports.js';

const cities = new Map(airports.map(([code, , ru, en]) => [code, { ru, en }]));

// City of a known airport for the page language, or an empty string.
export function airportCity(code, locale) {
  const city = cities.get(code);
  if (!city) return '';
  return locale === 'ru' ? city.ru : city.en;
}
