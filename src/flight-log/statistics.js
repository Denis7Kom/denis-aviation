import { airportCountry } from '../data/icao-countries.js';

// Numbers of the flight log (DA-FR-210, 211). A value without data is null, never zero.
const MINUTE = 60_000;
const ON_TIME = 15 * MINUTE;
const NETWORK = 'VATSIM';

const sum = (flights, value) => flights.reduce((total, flight) => total + value(flight), 0);
const duration = ({ offAt, onAt }) => (offAt ? onAt - offAt : 0);
const share = (flights, late) =>
  flights.length
    ? { onTime: flights.filter((flight) => late(flight) <= ON_TIME).length, of: flights.length }
    : null;

export function summary(flights) {
  const timed = flights.filter(({ offAt }) => offAt);
  const planned = timed.filter(({ plannedOffAt }) => plannedOffAt);
  const blocks = timed.filter(({ plannedMinutes }) => plannedMinutes);
  const complete = blocks.filter(({ plannedOffAt }) => plannedOffAt);
  const landings = flights.map(({ landingRate }) => landingRate).filter(Boolean);
  const durationMs = sum(timed, duration);
  return {
    flights: flights.length,
    durationMs,
    distance: sum(flights, ({ distance }) => distance),
    passengers: sum(flights, ({ passengers }) => passengers),
    night: durationMs ? { ms: sum(timed, ({ nightMs }) => nightMs), of: durationMs } : null,
    departures: share(planned, ({ offAt, plannedOffAt }) => offAt - plannedOffAt),
    arrivals: share(
      complete,
      ({ onAt, plannedOffAt, plannedMinutes }) => onAt - plannedOffAt - plannedMinutes * MINUTE,
    ),
    block: blocks.length
      ? {
          flights: blocks.length,
          actualMs: sum(blocks, duration) / blocks.length,
          plannedMs: (sum(blocks, ({ plannedMinutes }) => plannedMinutes) * MINUTE) / blocks.length,
        }
      : null,
    landing: landings.length
      ? {
          flights: landings.length,
          average: Math.round(landings.reduce((a, b) => a + b) / landings.length),
          softest: Math.min(...landings),
        }
      : null,
  };
}

// What a flight belongs to in each group; an empty name means that nothing is known.
export const groups = {
  aircraft: ({ aircraft }) => [aircraft],
  addon: ({ addon }) => [addon],
  simulator: ({ simulator }) => [[simulator, NETWORK].filter(Boolean).join(' · ')],
  airport: ({ departure, arrival }) => [departure, arrival],
  country: ({ departure, arrival }) => [airportCountry(departure), airportCountry(arrival)],
  route: ({ departure, arrival }) => [`${departure} → ${arrival}`],
};

export function groupBy(flights, name) {
  const rows = new Map();
  for (const flight of flights)
    for (const key of new Set(groups[name](flight))) {
      const row = rows.get(key) ?? { key, flights: 0, durationMs: 0 };
      row.flights += 1;
      row.durationMs += duration(flight);
      rows.set(key, row);
    }
  return [...rows.values()].sort(
    (a, b) => b.flights - a.flights || b.durationMs - a.durationMs || (a.key < b.key ? -1 : 1),
  );
}
