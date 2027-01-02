import { metadataChanged } from './cabin-publication.js';
import { FLEET_PATH, aircraftOf } from './fleet.js';
import {
  EDITABLE,
  SCHEDULE_PATH,
  ScheduleError,
  briefingPath,
  listed,
  withTickets,
} from './schedule.js';

// Preparation of a planned flight with the plan of SimBrief (DA-FR-205 to 208).
export const PILOT_PATH = 'flightBriefings/pilot';
const CURRENT_PATH = 'liveFlight/current';
const HOUR = 3600_000;
const SAME_TIME = HOUR / 4;
const FRESH = 24 * HOUR;

const refuse = (code, details) => {
  throw new ScheduleError(code, details);
};
const letters = (registration) => registration?.replaceAll('-', '') ?? '';
const known = (value) => value !== null && value !== undefined && value !== '';

function planned(schedule, id) {
  const flight = listed(schedule).find((item) => item.id === id);
  if (!flight) refuse('notFound');
  if (!EDITABLE.includes(flight.status)) refuse('closed');
  return flight;
}

// One point of the list: ready, not ready, or without data.
const point = (code, data, ready, values = {}) => ({
  code,
  state: data.every(known) ? (ready() ? 'ready' : 'notReady') : 'unknown',
  ...values,
});

export function readiness({ flight, plan, tickets, airframe, live, now }) {
  const filed = live?.id === flight.id && ['planned', 'active'].includes(live.status);
  const { departsAt, aircraft, registration } = flight;
  const limits = Object.values(plan?.weights ?? {}).filter((pair) => pair.every(known));
  return [
    point('time', [plan?.departsAt], () => Math.abs(plan.departsAt - departsAt) <= SAME_TIME, {
      plan: plan?.departsAt ?? null,
      flight: departsAt,
    }),
    point('type', [plan?.aircraft], () => plan.aircraft === aircraft, {
      plan: plan?.aircraft ?? '',
      flight: aircraft,
    }),
    point('passengers', [plan?.passengers], () => plan.passengers >= tickets, {
      plan: plan?.passengers ?? null,
      flight: tickets,
    }),
    point(
      'registration',
      [plan?.registration, registration],
      () => letters(plan.registration) === letters(registration),
      { plan: plan?.registration ?? '', flight: registration ?? '' },
    ),
    point('place', [airframe?.location], () => airframe.location === flight.departure, {
      plan: airframe?.location ?? '',
      flight: flight.departure,
    }),
    point('weights', [limits.length || null], () => limits.every(([value, max]) => value <= max)),
    point('fresh', [plan?.generatedAt], () => now - plan.generatedAt <= FRESH, {
      plan: plan?.generatedAt ?? null,
    }),
    point('filed', [flight.id], () => filed),
  ];
}

export async function briefing(store, id, now) {
  const [schedule, pilot, plan, fleet, live] = await Promise.all(
    [SCHEDULE_PATH, PILOT_PATH, briefingPath(id), FLEET_PATH, CURRENT_PATH].map((path) =>
      store.get(path),
    ),
  );
  const [flight] = await withTickets(store, [planned(schedule, id)]);
  const airframe = aircraftOf(fleet).find((item) => item.id === flight.airframe);
  const tickets = flight.tickets ?? 0;
  return {
    pilot: pilot?.name ?? '',
    flight,
    plan,
    checks: readiness({ flight, plan, tickets, airframe, live, now }),
  };
}

const logged = (tx, action, target, owner, now) =>
  tx.create('adminLog/' + crypto.randomUUID(), { action, target, by: owner, at: now });

// The Pilot ID is a number, the username a word; no password and no key (DA-FR-205).
export async function savePilot(store, owner, input, now) {
  const name = typeof input.pilot === 'string' ? input.pilot.trim() : '';
  if (!/^[\w .-]{2,40}$/.test(name)) refuse('pilot');
  await store.transaction(async (tx) => {
    const [current] = await tx.get(PILOT_PATH);
    const data = { name, updatedAt: now };
    return {
      writes: [
        current ? tx.update(PILOT_PATH, data) : tx.create(PILOT_PATH, data),
        logged(tx, 'briefing-pilot', 'simbrief', owner, now),
      ],
    };
  });
}

// The last plan of the owner becomes the plan of this flight (DA-FR-206).
export async function takePlan(store, owner, input, now, lastPlan) {
  const [schedule, pilot] = await Promise.all([store.get(SCHEDULE_PATH), store.get(PILOT_PATH)]);
  const { id } = planned(schedule, input.id);
  if (!pilot?.name) refuse('pilotMissing');
  const plan = await lastPlan(pilot.name).catch((error) =>
    refuse('simbrief-' + (['user', 'unreadable'].includes(error.message) ? error.message : 'down')),
  );
  const { departure, arrival, blockMinutes } = plan;
  await store.transaction(async (tx) => {
    const [current, previous] = await tx.get(SCHEDULE_PATH, briefingPath(id));
    const flight = planned(current, id);
    if (flight.departure !== departure || flight.arrival !== arrival)
      refuse('otherRoute', { departure, arrival });
    const data = { ...plan, takenAt: now };
    if (flight.blockMinutes !== blockMinutes || previous?.generatedAt !== data.generatedAt)
      metadataChanged(tx);
    return {
      writes: [
        tx.update(SCHEDULE_PATH, {
          ...current,
          flights: current.flights.map((item) =>
            item.id === id ? { ...item, blockMinutes } : item,
          ),
          updatedAt: now,
        }),
        previous ? tx.update(briefingPath(id), data) : tx.create(briefingPath(id), data),
        logged(tx, 'briefing-plan', id, owner, now),
      ],
    };
  });
}
