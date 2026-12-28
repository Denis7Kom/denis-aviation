import coordinates from './airport-coordinates.json' with { type: 'json' };
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { LOG_PATH, visited } from './flight-log.js';
import { ScheduleError } from './schedule.js';

// Choice of a destination for the next flight (DA-UC-59).
const SHOWN = 10;
const ASKED = 30;
const LONGEST = 20;
const CONTINENTS = ['EU', 'AS', 'NA', 'SA', 'AF', 'OC'];
// The classes of where2fly by the cabins of the site; every other type is a narrow body.
const CLASSES = {
  GA: /^C172$/,
  GAT: /^C208$/,
  JS: /^(E170|CRJ7|CRJ9)$/,
  JML: /^(B752|B753|B76\w)$/,
  JL: /^(A33\d|A34\d|A35\w|B77\w|B78\w|MD11)$/,
  JXL: /^(A388|B74\w)$/,
};
const NETWORK = { controllers: 'VATSIM_ATC', event: 'VATSIM_EVENT', popular: 'VATSIM_POPULAR' };
const WEATHER = {
  calm: {
    ...{ METAR_THUNDERSTORM: -1, METAR_HEAVY_RAIN: -1, METAR_HEAVY_SNOW: -1 },
    ...{ METAR_FOGGY: -1, METAR_WINDY: -1, METAR_GUSTS: -1 },
  },
  fog: { METAR_FOGGY: 1 },
  crosswind: { METAR_CROSSWIND: 1 },
  snow: { METAR_HEAVY_SNOW: 1 },
  thunderstorm: { METAR_THUNDERSTORM: 1 },
};

const refuse = (code) => {
  throw new ScheduleError(code);
};
const code = (value) => (typeof value === 'string' ? value.trim().toUpperCase() : '');
const known = (airport) => Object.hasOwn(coordinates.airports, airport);

export const aircraftClass = (aircraft) =>
  Object.keys(CLASSES).find((name) => CLASSES[name].test(aircraft)) ?? 'JM';

function hours(value) {
  const text = typeof value === 'string' ? value.trim().replace(',', '.') : '';
  return /^\d{1,2}(\.\d)?$/.test(text) ? Number(text) : refuse('hours');
}

export function question(input) {
  const departure = code(input?.departure);
  if (!known(departure)) refuse('airport');
  const aircraft = code(input.aircraft);
  if (!resolveCabinLayout(aircraft)) refuse('aircraft');
  const airtimeMin = hours(input.shortest);
  const airtimeMax = hours(input.longest);
  if (airtimeMin >= airtimeMax || airtimeMax > LONGEST) refuse('hours');
  const { area = '', weather = '' } = input;
  if (area && area !== 'domestic' && !CONTINENTS.includes(area)) refuse('invalid');
  if (weather && !Object.hasOwn(WEATHER, weather)) refuse('invalid');
  const scores = { ...WEATHER[weather] };
  for (const [name, score] of Object.entries(NETWORK)) if (input[name] === true) scores[score] = 1;
  return {
    departure,
    codeletter: aircraftClass(aircraft),
    destinations: {
      continents: CONTINENTS.includes(area) ? [area] : null,
      countries: area === 'domestic' ? 'Domestic' : null,
      states: null,
    },
    ...{ airtimeMin, airtimeMax },
    ...(Object.keys(scores).length ? { scores } : {}),
    destinationAirportSize: ['medium_airport', 'large_airport'],
    limit: ASKED,
  };
}

const amount = (value) => (Number.isFinite(value) && value > 0 ? value : 0);

function readAirport(item, flown) {
  const airport = code(item?.icao);
  const reasons = Array.isArray(item?.scores) ? item.scores.map((score) => score?.reason) : [];
  return {
    airport,
    name: typeof item?.name === 'string' ? item.name.slice(0, 80) : '',
    distance: Math.round(amount(item?.distanceNm)),
    minutes: Math.round(amount(item?.airtime) * 60),
    reasons: [...new Set(reasons.filter((reason) => /^[A-Z_]{1,40}$/.test(reason)))],
    fresh: !flown.has(airport),
  };
}

export async function findRoutes(store, input, search) {
  const asked = question(input);
  const [log, found] = await Promise.all([
    store.get(LOG_PATH),
    search(asked).catch((error) =>
      refuse(
        'where2fly-' + (['noKey', 'key', 'busy'].includes(error.message) ? error.message : 'down'),
      ),
    ),
  ]);
  const flown = visited(log);
  const routes = found
    .map((item) => readAirport(item, flown))
    .filter(({ airport }) => known(airport) && airport !== asked.departure)
    .filter(({ fresh }) => fresh || input.unvisited !== true)
    .slice(0, SHOWN);
  return { departure: asked.departure, aircraft: code(input.aircraft), routes };
}
