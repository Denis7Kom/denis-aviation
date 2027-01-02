import {
  closePublicCabin,
  emptyPublicBackfill,
  forcePublicProjection,
  metadataChanged,
} from './cabin-publication.js';
import { backfillOccupancy } from './cabin-occupancy.js';
import { seatCollection } from './prebooking.js';
import { MAX, POINTS, review } from '../src/data/checklist.js';
import { readiness } from './briefing.js';
import { FLEET_PATH, aircraftOf } from './fleet.js';
import {
  AWAITING,
  SCHEDULE_PATH,
  ScheduleError,
  beforeDeparture,
  briefingPath,
  listed,
  withTickets,
} from './schedule.js';

// The document that a supervisor fills in before the departure (DA-FR-285 to 288). All of them are
// in one document of the database, as the flights of the schedule are.
export const CHECKLIST_PATH = 'flightChecklists/current';
const CURRENT_PATH = 'liveFlight/current';

const refuse = (code, details) => {
  throw new ScheduleError(code, details);
};
export const sheetsOf = (saved) => (Array.isArray(saved?.sheets) ? saved.sheets : []);
async function cabinSeats(store, id, transaction = false) {
  const path = 'reservationFlights/' + id;
  const bound = transaction ? (await store.get(path))[0] : await store.get(path);
  const collection = seatCollection(id, bound?.seatGeneration);
  const seats = transaction ? await store.list(collection) : await store.listDocuments(collection);
  return { replacing: Boolean(bound?.replacing), seats, bound };
}

// What a release is signed for. When any of it changes, the release is no longer valid.
const signedFor = (flight, seats, plan) => ({
  time: flight.departsAt,
  route: flight.departure + flight.arrival,
  type: flight.aircraft,
  registration: flight.registration ?? '',
  // The tickets themselves: another passenger in place of a cancelled one is a change (DA-FR-335).
  tickets: seats
    .map(({ reference }) => String(reference).slice(0, 8))
    .sort()
    .join(' '),
  plan: plan?.generatedAt ?? 0,
});
function changed(signed, facts) {
  const before = signed.for;
  const count = facts.tickets ? facts.tickets.split(' ').length : 0;
  return Object.keys(facts).filter((key) => {
    if (key !== 'tickets') return before[key] !== facts[key];
    // Another type issues every ticket anew: the type is the reason that is named.
    if (before.type !== facts.type) return false;
    // A release signed before DA-FR-335 holds the number of the tickets.
    return before.tickets !== (typeof before.tickets === 'number' ? count : facts.tickets);
  });
}

const planFor = (plan) =>
  plan && {
    units: plan.units,
    ramp: plan.fuel.ramp,
    weights: plan.weights,
    generatedAt: plan.generatedAt,
    passengers: plan.passengers,
  };

function find(schedule, live, id) {
  const flights = listed(schedule);
  const flight = flights.find((item) => item.id === id);
  if (!flight) refuse('notFound');
  if (!AWAITING.includes(flight.status) || !beforeDeparture(id, live, flights)) refuse('closed');
  return flight;
}

function document({ flight, plan, fleet, live, seats, sheet, now }) {
  const airframe = aircraftOf(fleet).find((item) => item.id === flight.airframe);
  const tickets = seats.length;
  const signed = sheet?.signed;
  const withdrawn = signed ? changed(signed, signedFor(flight, seats, plan)) : [];
  const { id, departsAt, departure, arrival, aircraft, registration = '', callsign } = flight;
  return {
    flight: { id, departsAt, departure, arrival, aircraft, registration, callsign },
    tickets,
    seats: seats.map((seat) => seat.id),
    plan: planFor(plan),
    checks: readiness({ flight, plan, tickets, airframe, live, now }).map(({ code, state }) => ({
      code,
      state,
    })),
    sheet: {
      done: sheet?.done ?? [],
      remark: sheet?.remark ?? '',
      updatedAt: sheet?.updatedAt ?? 0,
      ...(Number.isInteger(sheet?.aboard) ? { aboard: sheet.aboard } : {}),
      ...(Number.isInteger(sheet?.fuel) ? { fuel: sheet.fuel } : {}),
    },
    released: Boolean(signed) && !signed.void && !withdrawn.length,
    withdrawn,
    signed: signed ? { at: signed.at, name: signed.name } : null,
  };
}

export async function readChecklist(store, id, now) {
  const [schedule, live, saved, fleet, plan] = await store.getAll([
    SCHEDULE_PATH,
    CURRENT_PATH,
    CHECKLIST_PATH,
    FLEET_PATH,
    briefingPath(id),
  ]);
  const flight = find(schedule, live, id);
  const { seats } = await cabinSeats(store, id);
  const sheet = sheetsOf(saved).find((item) => item.id === id);
  return document({ flight, plan, fleet, live, seats, sheet, now });
}

// The flights that can be checked now, the nearest first.
export async function listChecklists(store) {
  const [schedule, live, saved] = await store.getAll([SCHEDULE_PATH, CURRENT_PATH, CHECKLIST_PATH]);
  const flights = listed(schedule);
  const open = flights.filter(
    ({ id, status }) => AWAITING.includes(status) && beforeDeparture(id, live, flights),
  );
  const [counted, valid] = await Promise.all([withTickets(store, open), released(store)]);
  return {
    flights: counted.map((flight) => {
      const { id, departsAt, departure, arrival, aircraft, registration = '' } = flight;
      const sheet = sheetsOf(saved).find((item) => item.id === id);
      const state = valid.has(id)
        ? 'released'
        : sheet?.signed
          ? 'withdrawn'
          : sheet
            ? 'started'
            : 'empty';
      const { status, tickets } = flight;
      return { id, departsAt, departure, arrival, aircraft, registration, status, tickets, state };
    }),
  };
}

function entered(input) {
  const done = POINTS.filter((point) => Array.isArray(input.done) && input.done.includes(point));
  const remark = typeof input.remark === 'string' ? input.remark.trim() : '';
  if (remark.length > MAX.remark) refuse('invalid');
  const numbers = {};
  for (const name of ['aboard', 'fuel']) {
    const value = input[name];
    if (value === undefined) continue;
    if (!Number.isInteger(value) || value < 0 || value > MAX[name]) refuse('invalid');
    numbers[name] = value;
  }
  return { done, remark, ...numbers };
}

// `save` keeps what is entered, `release` signs it, `withdraw` opens a signed document again.
export async function fillChecklist(store, by, input, now) {
  const { id, action } = input;
  if (!['save', 'release', 'withdraw'].includes(action)) refuse('invalid');
  if (action !== 'save' && !by.rights.includes('release')) refuse('releaseRight');
  return store.transaction(async (tx) => {
    const [schedule, live, saved, fleet, plan] = await tx.get(
      SCHEDULE_PATH,
      CURRENT_PATH,
      CHECKLIST_PATH,
      FLEET_PATH,
      briefingPath(id),
    );
    const flight = find(schedule, live, id);
    const { seats, replacing, bound } = await cabinSeats(tx, id, true);
    if (replacing && action === 'release') refuse('closed');
    const previous = sheetsOf(saved).find((item) => item.id === id);
    const facts = { flight, plan, fleet, live, seats, now };
    const before = document({ ...facts, sheet: previous });
    if (before.released && action !== 'withdraw') refuse('released');
    // Two people at one document: the second one reads it again before writing.
    if ((input.updatedAt ?? 0) !== before.sheet.updatedAt) refuse('changed');
    const { signed: _, ...kept } = previous ?? {};
    const sheet =
      action === 'withdraw'
        ? { ...kept, id, updatedAt: now }
        : { id, ...entered(input), updatedAt: now };
    if (action === 'release') {
      const { missing } = review(sheet, before);
      if (missing.length) refuse('incomplete', { missing });
      sheet.signed = {
        at: now,
        by: by.uid,
        name: by.name,
        for: signedFor(flight, seats, plan),
      };
    } else if (action === 'save' && previous?.signed)
      // The page still says why the release is gone, and nothing can bring it back.
      sheet.signed = { ...previous.signed, void: true };
    // Documents of flights that have left the schedule are not kept.
    const planned = new Set(listed(schedule).map((item) => item.id));
    const sheets = sheetsOf(saved).filter((item) => item.id !== id && planned.has(item.id));
    const data = { sheets: [...sheets, sheet], updatedAt: now };
    const publicationWrites = [];
    if (JSON.stringify(previous?.signed) !== JSON.stringify(sheet.signed)) {
      metadataChanged(tx);
      if (tx.cabinPublication) {
        if (action === 'release') closePublicCabin(tx, id);
        else if (
          !replacing &&
          flight.status === 'published' &&
          flight.departsAt > now &&
          live?.id !== id
        ) {
          if (bound) {
            const projection = await backfillOccupancy(tx, id, bound, seats);
            publicationWrites.push(...projection.writes);
            if (projection.projection)
              forcePublicProjection(tx, id, projection.projection, flight.departsAt);
          } else if (!seats.length) emptyPublicBackfill(tx, flight);
        }
      }
    }
    return {
      result: document({ ...facts, sheet }),
      writes: [
        saved ? tx.update(CHECKLIST_PATH, data) : tx.create(CHECKLIST_PATH, data),
        ...publicationWrites,
        ...(action === 'save'
          ? []
          : [
              tx.create('adminLog/' + crypto.randomUUID(), {
                action: 'checklist-' + action,
                target: id,
                by: by.uid,
                at: now,
              }),
            ]),
      ],
    };
  });
}

// Is this flight released? Read inside the transaction of a purchase (DA-FR-335).
export async function releasedFlight(tx, flight) {
  const [saved] = flight ? await tx.get(CHECKLIST_PATH) : [];
  const signed = sheetsOf(saved).find(({ id }) => id === flight.id)?.signed;
  if (!signed || signed.void) return false;
  const [plan] = await tx.get(briefingPath(flight.id));
  const { seats, replacing } = await cabinSeats(tx, flight.id, true);
  if (replacing) return false;
  return !changed(signed, signedFor(flight, seats, plan)).length;
}

// The flights whose release is valid now, each with who has signed it and when (DA-FR-287, 288). It
// stays valid on the way (DA-FR-322). Without a signature it costs one read.
export async function released(store, scheduleRead = null) {
  const signed = sheetsOf(await store.get(CHECKLIST_PATH)).filter(
    ({ signed }) => signed && !signed.void,
  );
  if (!signed.length) return new Map();
  // Availability already reads the same trusted timetable; reuse that snapshot if supplied.
  const flights = listed(await (scheduleRead ?? store.get(SCHEDULE_PATH)));
  const valid = await Promise.all(
    signed.map(async (sheet) => {
      const flight = flights.find(({ id }) => id === sheet.id);
      if (![...AWAITING, 'departed'].includes(flight?.status)) return null;
      const [plan, seats] = await Promise.all([
        store.get(briefingPath(sheet.id)),
        cabinSeats(store, sheet.id).then(({ seats, replacing }) => (replacing ? null : seats)),
      ]);
      if (!seats) return null;
      const { at, name } = sheet.signed;
      return changed(sheet.signed, signedFor(flight, seats, plan)).length
        ? null
        : [sheet.id, { at, name }];
    }),
  );
  return new Map(valid.filter(Boolean));
}
