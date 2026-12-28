import { airportCity } from '../live-flight/city.js';

// Words about one aircraft of the fleet, for «Полёты» and «Админка» (DA-FR-200, 202).
export const airframeWords = {
  ru: {
    ...{ active: 'В строю', flying: 'В полёте', stored: 'На хранении' },
    ...{ place: 'Стоит', route: 'Летит', time: 'Налёт', flights: 'Рейсов', last: 'Последний рейс' },
    duration: (hours, minutes) => `${hours} ч ${minutes} мин`,
  },
  en: {
    ...{ active: 'In service', flying: 'In flight', stored: 'In storage' },
    ...{ place: 'Stands at', route: 'Flying', time: 'Flight time', flights: 'Flights' },
    last: 'Last flight',
    duration: (hours, minutes) => `${hours} h ${minutes} min`,
  },
  it: {
    ...{ active: 'In servizio', flying: 'In volo', stored: 'In deposito' },
    ...{ place: 'Si trova a', route: 'In volo', time: 'Ore di volo', flights: 'Voli' },
    last: 'Ultimo volo',
    duration: (hours, minutes) => `${hours} h ${minutes} min`,
  },
};

export function flightTime(durationMs, locale) {
  const minutes = Math.round(durationMs / 60_000);
  return airframeWords[locale].duration(Math.floor(minutes / 60), minutes % 60);
}

export function placeName(code, locale) {
  const city = airportCity(code, locale);
  return city ? `${city} (${code})` : code;
}
