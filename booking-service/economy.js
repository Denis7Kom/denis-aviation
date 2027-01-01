import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { fareFactor } from '../src/data/fare-factors.js';
import { estimatedMinutes, routeKm } from './fare.js';
import { LOG_PATH } from './flight-log.js';
import { ScheduleError } from './schedule.js';

// The virtual money of the airline (DA-FR-226 to 228). Only the rates are stored; every reading
// computes the flights of the log again.
export const ECONOMY_PATH = 'virtualEconomy/current';
const HOUR = 3600_000;
// Starting value, lowest and highest of every rate.
const RATES = {
  load: [83, 1, 100],
  litres: [3, 0.5, 20],
  fuelPrice: [0.7, 0.01, 10],
  seatHour: [25, 0, 500],
  airport: [25, 0, 500],
};
const starting = Object.fromEntries(Object.entries(RATES).map(([name, [value]]) => [name, value]));

// Seats of a type and the sum of their fare factors, once per type.
const cabins = new Map();
function cabinOf(aircraft, version) {
  const key = aircraft + ':' + version;
  if (!cabins.has(key)) {
    const seats = (resolveCabinLayout(aircraft, { version })?.sections ?? []).flatMap(({ rows }) =>
      rows.flatMap(({ blocks }) => blocks.flat()),
    );
    const factors = seats.reduce((sum, seat) => sum + fareFactor(seat), 0);
    cabins.set(key, { seats: seats.length, factors });
  }
  return cabins.get(key);
}

// One flight in whole euros, or null without a cabin or a known route.
export function flightMoney(flight, rates) {
  const { departure, arrival, aircraft, offAt, onAt, plannedMinutes } = flight;
  const { seats, factors } = cabinOf(aircraft, flight.cabinVersion ?? 5);
  const km = routeKm(departure, arrival);
  if (!seats || !km) return null;
  const minutes = plannedMinutes || estimatedMinutes(departure, arrival);
  const hours = offAt ? (onAt - offAt) / HOUR : minutes / 60;
  const passengers = Math.round((seats * rates.load) / 100);
  return {
    ...{ id: flight.id, departure, arrival, aircraft, onAt, passengers },
    revenue: Math.round(((km * 0.07 + minutes * 0.5) * factors * rates.load) / 100),
    fuel: Math.round(((seats * km) / 100) * rates.litres * rates.fuelPrice),
    crew: Math.round(seats * hours * rates.seatHour),
    airports: Math.round(passengers * rates.airport),
  };
}

export async function readEconomy(store) {
  const [log, saved] = await Promise.all([store.get(LOG_PATH), store.get(ECONOMY_PATH)]);
  const rates = saved?.rates ?? starting;
  const logged = log?.flights ?? [];
  const flights = logged.map((flight) => flightMoney(flight, rates)).filter(Boolean);
  return { rates, flights, uncounted: logged.length - flights.length };
}

function rate(input, name) {
  const [, lowest, highest] = RATES[name];
  const text = typeof input?.[name] === 'string' ? input[name].trim().replace(',', '.') : '';
  const value = /^\d{1,3}(\.\d{1,3})?$/.test(text) ? Number(text) : NaN;
  if (!(value >= lowest && value <= highest)) throw new ScheduleError('rate-' + name);
  return value;
}

export async function saveRates(store, owner, input, now) {
  const rates = Object.fromEntries(Object.keys(RATES).map((name) => [name, rate(input, name)]));
  await store.transaction(async (tx) => {
    const [saved] = await tx.get(ECONOMY_PATH);
    const data = { rates, updatedAt: now };
    return {
      writes: [
        saved ? tx.update(ECONOMY_PATH, data) : tx.create(ECONOMY_PATH, data),
        tx.create('adminLog/' + crypto.randomUUID(), {
          ...{ action: 'economy-rates', target: ECONOMY_PATH, by: owner, at: now },
        }),
      ],
    };
  });
  return readEconomy(store);
}
