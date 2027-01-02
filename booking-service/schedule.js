import { metadataChanged, schedulePublication } from './cabin-publication.js';
import { occupancyForget } from './cabin-occupancy.js';
import { flownEvidence, holdChanges } from './skyclub-booking.js';
import coordinates from './airport-coordinates.json' with { type: 'json' };
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { awaitsDeparture, phasePermitsBooking } from '../src/flight-lifecycle/phase.js';
import { gateTarget } from '../src/flight-lifecycle/gate-target.js';
import { MAX_MANUAL_FLIGHT_DURATION } from '../src/flight-lifecycle/manual-arrival.js';
import { arrivesAt, journeys, lostConnection } from './connections.js';
import { FLEET_PATH, assign, endOpen } from './fleet.js';
import { eligibleFlight } from './loyalty.js';
import { CREDITS_PATH, NETWORK_OBSERVER, RECONNECT_MS, enqueue, queuedFlights } from './tracker.js';
import {
  airframeChange,
  cancelSale,
  cancelSales,
  changeOf,
  currentTicket,
  forgetSales,
  markSales,
  moveSales,
  openForBooking,
  readIndexedTickets,
  readSale,
  readSales,
  replaceSales,
} from './prebooking.js';

// The owner's flight planner (DA-FR-183 to 186). All flights are in one document: the schedule
// is read every minute, and a document per flight would use up the free quota of reads.
export const SCHEDULE_PATH = 'flightSchedule/current';
const CURRENT_PATH = 'liveFlight/current';
const historyPath = (id) => 'flightHistory/' + id;
const HOUR = 3600_000;
export const MATCH_WINDOW = 3 * HOUR;
const FOLLOWED_FOR = 48 * HOUR;
const AHEAD = 366 * 24 * HOUR;
const LIMIT = 200;
export const EDITABLE = ['draft', 'scheduled', 'published'];
export const AWAITING = ['scheduled', 'published'];

// The plan of SimBrief that belongs to a flight (DA-FR-206).
export const briefingPath = (id) => 'flightBriefings/' + id;

// A plan can be filed a day ahead of the flight.
const PLAN_AHEAD = 24 * HOUR + MATCH_WINDOW;

const refuse = (code, details) => {
  throw new ScheduleError(code, details);
};
export class ScheduleError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.details = details;
  }
}

const clean = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
const code = (value) => clean(value).toUpperCase();
export const listed = (current) => (Array.isArray(current?.flights) ? current.flights : []);
const byDeparture = (a, b) => a.departsAt - b.departsAt;

function departureTime(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const value = Date.parse(date + 'T' + time + ':00.000Z');
  // A day that does not exist, such as 30 February, is refused and not moved to March.
  return Number.isFinite(value) && new Date(value).toISOString().startsWith(date) ? value : null;
}

export function readFlightFields(input) {
  const departure = code(input.departure);
  const arrival = code(input.arrival);
  for (const airport of [departure, arrival])
    if (!Object.hasOwn(coordinates.airports, airport)) refuse('airport');
  if (departure === arrival) refuse('sameAirport');
  const aircraft = code(input.aircraft);
  if (!resolveCabinLayout(aircraft)) refuse('aircraft');
  const callsign = code(input.callsign);
  const note = clean(input.note);
  if (callsign && !/^[A-Z0-9]{2,12}$/.test(callsign)) refuse('callsign');
  if (note.length > 120) refuse('invalid');
  return { departure, arrival, aircraft, callsign, note };
}

export function readFlight(input, now) {
  const departsAt = departureTime(clean(input?.date), clean(input?.time));
  if (departsAt === null || departsAt > now + AHEAD) refuse('time');
  const fields = readFlightFields(input);
  if (!EDITABLE.includes(input.status)) refuse('invalid');
  return { departsAt, ...fields, status: input.status };
}

// The live flight that stands under the id of a flight of the schedule and has not moved yet.
const tiedTo = (id, live) =>
  live?.id === id && ['planned', 'active'].includes(live.status) && !live.blockOffAt ? live : null;

// The plan in VATSIM stays as it is when the owner changes the flight. These writes take the plan
// off the sale; with another id it no longer belongs to the flight (DA-FR-330, 331).
async function offSale(tx, live, now, id = live.id) {
  const [archive] = await tx.get(historyPath(live.id));
  const closed = { id, boardingClosed: true, updatedAt: new Date(now) };
  const writes = [tx.update(CURRENT_PATH, { ...live, ...closed })];
  if (id === live.id) {
    if (archive) writes.push(tx.update(historyPath(id), { ...archive, ...closed }));
    return writes;
  }
  writes.push(tx.create(historyPath(id), { ...(archive ?? live), ...closed }));
  if (archive)
    writes.push(
      tx.update(historyPath(live.id), {
        ...archive,
        status: 'uncertain',
        timingReliable: false,
        updatedAt: new Date(now),
      }),
    );
  return writes;
}

// A departed flight that VATSIM still sees, or has seen landing: it ends by itself (DA-FR-332).
const flying = (flight, live, now) =>
  flight.status === 'departed' &&
  live?.id === flight.flight &&
  (live.status === 'completed' ||
    (live.status === 'active' && now - live.telemetryTime <= RECONNECT_MS));

export const overlaps = (flight, flights) =>
  flights.some(
    (other) =>
      other.id !== flight.id &&
      [...EDITABLE, 'departed'].includes(other.status) &&
      other.departsAt < arrivesAt(flight) &&
      flight.departsAt < arrivesAt(other),
  );

async function change(store, owner, now, run) {
  return store.transaction(async (tx) => {
    const [current] = await tx.get(SCHEDULE_PATH);
    const { flights, action, target, result, writes = [] } = await run(listed(current), tx);
    const data = { flights: flights.toSorted(byDeparture), updatedAt: now };
    await schedulePublication(tx, listed(current), data.flights, now);
    return {
      result: { ...result, flights: data.flights },
      writes: [
        current ? tx.update(SCHEDULE_PATH, data) : tx.create(SCHEDULE_PATH, data),
        tx.create('adminLog/' + crypto.randomUUID(), { action, target, by: owner, at: now }),
        ...writes,
      ],
    };
  });
}

// The owner confirms what happens to the tickets with their present number (DA-FR-192, 193).
const confirm = (input, counts) => {
  if (input.confirmed !== counts.tickets) refuse('confirm', counts);
};

async function changeSales(tx, previous, flight, input, now) {
  if (!AWAITING.includes(previous?.status)) return [];
  const sales = await readSales(tx, flight.id);
  const tickets = sales.sold.length;
  const forget = (reason) => {
    if (tickets) refuse(reason, { tickets });
    return sales.bound ? forgetSales(tx, sales) : [];
  };
  if (previous.departure !== flight.departure || previous.arrival !== flight.arrival)
    return forget('soldRoute');
  if (flight.status !== 'published' && previous.status !== flight.status) return forget('sold');
  if (previous.aircraft === flight.aircraft) {
    if (!tickets) return [];
    const change = airframeChange(previous, flight, now);
    if (previous.departsAt === flight.departsAt) return change ? markSales(tx, sales, change) : [];
    confirm(input, { tickets });
    return moveSales(tx, sales, previous, flight, now, change ?? {});
  }
  if (!tickets) return forget();
  confirm(input, changeOf(sales, flight.aircraft).counts);
  return replaceSales(tx, sales, flight, now, previous);
}

export function scheduleCandidate(flights, input, value, now, id = clean(input.id)) {
  const previous = flights.find((flight) => flight.id === id);
  if (input.id && !previous) refuse('notFound');
  if (previous && !EDITABLE.includes(previous.status)) refuse('closed');
  if (!previous && flights.length >= LIMIT) refuse('full');
  // A late flight keeps its time while its other details are changed.
  const kept = AWAITING.includes(previous?.status) && previous.departsAt === value.departsAt;
  if (value.status !== 'draft' && value.departsAt <= now && !kept) refuse('past');
  return previous;
}

export function retainedBlockMinutes(previous, value) {
  return ['departure', 'arrival', 'aircraft'].every((key) => previous?.[key] === value[key])
    ? previous?.blockMinutes
    : undefined;
}

export async function saveFlight(
  store,
  owner,
  input,
  now,
  { allocateId = () => crypto.randomUUID(), filed = async () => true } = {},
) {
  const value = readFlight(input, now);
  const id = input.id ? clean(input.id) : allocateId();
  return change(store, owner, now, async (flights, tx) => {
    const previous = scheduleCandidate(flights, input, value, now, id);
    const [current] = previous ? await tx.get(CURRENT_PATH) : [];
    const live = tiedTo(id, current);
    // Another route, or a time far from the plan, makes the plan another flight (DA-FR-331).
    const parted =
      live &&
      (live.departure !== value.departure ||
        live.arrival !== value.arrival ||
        Math.abs(value.departsAt - (live.departsAt || now)) > MATCH_WINDOW) &&
      ['departsAt', 'departure', 'arrival'].some((key) => previous[key] !== value[key]);
    // The type of the filed plan is the one that is flown: it would come back in a minute.
    if (
      live &&
      !parted &&
      value.aircraft !== previous.aircraft &&
      value.aircraft !== live.aircraft &&
      resolveCabinLayout(live.aircraft) &&
      (live.status === 'active' || (await filed(live)))
    )
      refuse('filedType', { aircraft: live.aircraft });
    const moved = live && !parted && previous.departsAt !== value.departsAt;
    const filedAt = parted ? 0 : moved ? live.departsAt : previous?.filedAt;
    const airframe = clean(input.airframe);
    const [fleet] = airframe ? await tx.get(FLEET_PATH) : [];
    // The block time of the plan stays while the route and the type stay (DA-FR-208).
    const blockMinutes = retainedBlockMinutes(previous, value);
    const bare = {
      ...{ id, createdAt: previous?.createdAt ?? now, ...value },
      ...(filedAt ? { filedAt } : {}),
      ...(blockMinutes ? { blockMinutes } : {}),
    };
    const { flight, away } = assign(fleet, flights, bare, airframe);
    const saved = [...flights.filter((other) => other.id !== id), flight];
    const lost = lostConnection(flights, saved, id);
    // The plan of SimBrief belongs to its route (DA-FR-206, 393).
    const rerouted =
      previous && (previous.departure !== flight.departure || previous.arrival !== flight.arrival);
    const [oldPlan] = rerouted ? await tx.get(briefingPath(id)) : [];
    return {
      flights: saved,
      action: 'schedule-save',
      target: id,
      result: {
        overlap: overlaps(flight, flights),
        ...(away ? { away } : {}),
        ...(lost ? { lost } : {}),
      },
      writes: [
        ...(await changeSales(tx, previous, flight, input, now)),
        ...(parted ? await offSale(tx, live, now, crypto.randomUUID()) : []),
        ...(oldPlan ? [tx.delete(briefingPath(id))] : []),
      ],
    };
  });
}

// Assign the gates of the next scheduled flight without replacing the live projection.
// Only the owner may invoke this action; the server rechecks the target at commit time.
export async function savePlannedGates(store, owner, input, now) {
  const labels = [input.departureGate, input.plannedArrivalGate];
  if (labels.some((label) => typeof label !== 'string' || !/^[A-Z0-9 -]{0,16}$/.test(label)))
    refuse('invalid');
  return store.transaction(async (tx) => {
    const [schedule, live] = await tx.get(SCHEDULE_PATH, CURRENT_PATH);
    const target = gateTarget(live, listed(schedule), now);
    const flight = target.flight;
    if (
      !target.scheduled ||
      flight?.id !== input.id ||
      flight.departure !== input.departure ||
      flight.arrival !== input.arrival
    )
      refuse('closed');
    const path = 'liveFlightGates/' + flight.id;
    const [prior] = await tx.get(path);
    const event = crypto.randomUUID();
    const updatedAt = new Date(now);
    const next = {
      departureAirport: flight.departure,
      arrivalAirport: flight.arrival,
      departureGate: labels[0],
      plannedArrivalGate: labels[1],
      actualArrivalGate:
        prior?.arrivalAirport === flight.arrival ? (prior.actualArrivalGate ?? '') : '',
      revision: (prior?.revision ?? 0) + 1,
      event,
      updatedAt,
    };
    return {
      result: { saved: true },
      writes: [
        prior ? tx.update(path, next) : tx.create(path, next),
        tx.create(path + '/audit/' + event, {
          actor: owner,
          previous: prior ?? null,
          next,
          updatedAt,
        }),
      ],
    };
  });
}

// Manual completion uses the existing history and credit queue; the schedule is committed with them.
async function land(tx, flight, live, onAt, now) {
  const id = flight.flight || flight.id;
  const [record, credits] = await tx.get(historyPath(id), CREDITS_PATH);
  const current = live?.id === id ? live : null;
  const previous = record ?? current;
  // A concurrent automatic landing has priority: never replace its time or credit it twice.
  const already = previous?.status === 'completed';
  const off = previous?.blockOffAt || flight.departedAt || flight.departsAt;
  const end = already ? previous.blockOnAt : onAt;
  if (
    !already &&
    (!Number.isSafeInteger(off) ||
      off <= 0 ||
      !Number.isSafeInteger(end) ||
      end <= off ||
      end > off + MAX_MANUAL_FLIGHT_DURATION)
  )
    refuse('arrival');
  const landed = {
    status: 'completed',
    phase: 'parked',
    boardingClosed: true,
    arrivalStationary: true,
    timingReliable: true,
    blockOffAt: off,
    blockOnAt: end,
    telemetryTime: end,
    updatedAt: new Date(now),
  };
  const completed = already
    ? previous
    : {
        id,
        departure: flight.departure,
        arrival: flight.arrival,
        aircraft: flight.aircraft,
        callsign: flight.callsign || '',
        logon: 0,
        autoDepartureGate: '',
        autoArrivalGate: '',
        ...previous,
        ...landed,
        collector: NETWORK_OBSERVER,
        ...(flight.blockMinutes ? { plannedMinutes: flight.blockMinutes } : {}),
        manualCompletion: {
          start: previous?.blockOffAt || flight.departedAt ? 'actual' : 'planned',
          at: now,
        },
      };
  const queue = queuedFlights(credits).includes(id)
    ? []
    : [
        credits
          ? tx.update(CREDITS_PATH, enqueue(credits, id))
          : tx.create(CREDITS_PATH, enqueue(credits, id)),
      ];
  return {
    off,
    id,
    writes: [
      ...(await endOpen(tx, id, now, completed)),
      ...(!already || !record
        ? [record ? tx.update(historyPath(id), completed) : tx.create(historyPath(id), completed)]
        : []),
      ...(!already && current ? [tx.update(CURRENT_PATH, { ...current, ...landed })] : []),
      ...queue,
    ],
  };
}

// The owner ends a flight: cancellation retains the live-flight guard; completion is explicit.
export async function endFlight(store, owner, input, now) {
  const { status } = input;
  const from = { cancelled: [...AWAITING, 'departed'], completed: [...EDITABLE, 'departed'] }[
    status
  ];
  if (!from) refuse('invalid');
  return change(store, owner, now, async (flights, tx) => {
    const flight = flights.find(({ id }) => id === input.id);
    if (!flight) refuse('notFound');
    if (!from.includes(flight.status)) refuse('closed');
    const [live] = await tx.get(CURRENT_PATH);
    if (status === 'cancelled' && flying(flight, live, now)) refuse('flying');
    let ended = { ...flight, status, wasPublic: flight.status === 'published' };
    let writes = [];
    if (status === 'cancelled') {
      const sales = await readSales(tx, flight.id);
      if (sales.sold.length) confirm(input, { tickets: sales.sold.length });
      const flown =
        flight.flight || (planOf(live, flights)?.id === flight.id ? live.id : flight.id);
      const [record] = await tx.get(historyPath(flown));
      const departed = flownEvidence(live?.id === flown ? live : null, record);
      writes = await cancelSales(tx, sales, flight, now, null, departed);
      if (flight.flight) writes.push(...(await endOpen(tx, flight.flight, now)));
    } else {
      const linked =
        !flight.flight && planOf(live, flights) === flight
          ? { ...flight, flight: live.id, departedAt: live.blockOffAt }
          : flight;
      const {
        id,
        off,
        writes: completion,
      } = await land(tx, linked, live, input.blockOnAt === undefined ? now : input.blockOnAt, now);
      ended = { ...ended, flight: id, departedAt: off };
      writes = completion;
    }
    return {
      writes,
      flights: flights.map((other) => (other === flight ? ended : other)),
      action: 'schedule-' + status,
      target: flight.id,
    };
  });
}

export async function removeFlight(store, owner, input, now) {
  const result = await change(store, owner, now, async (flights, tx) => {
    const flight = flights.find(({ id }) => id === input.id);
    if (!flight) refuse('notFound');
    if (AWAITING.includes(flight.status)) {
      const { sold } = await readSales(tx, flight.id);
      if (sold.length) refuse('sold', { tickets: sold.length });
    }
    // A public flight is first withdrawn or cancelled, so that nobody loses it without a word.
    if (['published', 'departed'].includes(flight.status)) refuse(flight.status);
    const [plan, current, credits] = await tx.get(
      briefingPath(flight.id),
      CURRENT_PATH,
      CREDITS_PATH,
    );
    const flown = flight.flight || flight.id;
    const crediting = [credits?.flight, ...(credits?.next ?? [])];
    if (crediting.includes(flown)) refuse('crediting');
    const archive = [];
    if (flight.status === 'completed') {
      const [history] = await tx.get(historyPath(flown));
      const { bound, sold } = await readSales(tx, flight.id);
      const eligible = sold.filter(({ ticket }) => eligibleFlight(ticket, history, flown));
      const journeys = eligible.length
        ? await tx.get(...eligible.map(({ uid }) => `reservationUsers/${uid}/journeys/${flown}`))
        : [];
      if (journeys.some((journey) => !journey)) {
        // A pre-upgrade queue may have discarded the job. Requeue it in this transaction instead
        // of deleting the planner record. A reversed journey is an intentional owner decision.
        const next = enqueue(credits, flown);
        return {
          flights,
          action: 'schedule-credit-retry',
          target: flight.id,
          result: { crediting: true },
          writes: [credits ? tx.update(CREDITS_PATH, next) : tx.create(CREDITS_PATH, next)],
        };
      }
      if (bound && flown !== flight.id)
        archive.push(
          tx.update('reservationFlights/' + flight.id, { ...bound, completedFlight: flown }),
        );
    }
    const live = tiedTo(flight.id, current);
    return {
      writes: [
        ...archive,
        ...(await occupancyForget(tx, flight.id)),
        ...(plan ? [tx.delete(briefingPath(flight.id))] : []),
        ...(live ? await offSale(tx, live, now) : []),
      ],
      flights: flights.filter(({ id }) => id !== input.id),
      action: 'schedule-remove',
      target: input.id,
    };
  });
  if (result.crediting) refuse('crediting');
  return result;
}

// Until the aircraft leaves the stand the administrator may cancel a ticket (DA-FR-199).
export function beforeDeparture(id, live, flights) {
  const own = live?.id === id ? live : null;
  const flight = flights.find((item) => item.id === id);
  if (own?.blockOffAt) return false;
  return flight ? AWAITING.includes(flight.status) : ['planned', 'active'].includes(own?.status);
}

// The administrator cancels the ticket of one passenger (DA-FR-199).
export async function cancelTicket(store, owner, input, now, passenger = false) {
  const reference = clean(input?.reference);
  if (!/^[a-f0-9-]{36}$/.test(reference)) refuse('invalid');
  return store.transaction(async (tx) => {
    const [booking, live, schedule] = await tx.get(
      'reservationBookings/' + reference,
      CURRENT_PATH,
      SCHEDULE_PATH,
    );
    if (passenger && booking?.uid === owner && booking.cancelled) {
      const [old] = await tx.get(`reservationUsers/${owner}/tickets/${reference}`);
      if (old?.cancelReason === 'passenger') return { result: { reference }, writes: [] };
    }
    const sale = booking && !booking.cancelled && (await readSale(tx, booking, reference));
    if (!sale || (passenger && sale.uid !== owner)) refuse('noTicket');
    const flights = listed(schedule);
    let bound;
    if (sale.ticket.skyclubPrice) {
      [bound] = await tx.get('reservationFlights/' + sale.ticket.id);
      if (bound?.replacing) refuse('closed');
      const planned = flights.find(({ id }) => id === sale.ticket.id);
      const flown =
        planned?.flight ||
        (planOf(live, flights)?.id === sale.ticket.id ? live.id : sale.ticket.id);
      const [record, account] = await tx.get(
        'flightHistory/' + flown,
        'reservationUsers/' + sale.uid,
      );
      const current = live?.id === flown ? live : null;
      if (
        account?.removing ||
        flownEvidence(current, record) ||
        [current?.status, record?.status].includes('uncertain') ||
        ['completed', 'cancelled'].includes(planned?.status)
      )
        refuse('closed');
    } else if (passenger || !beforeDeparture(sale.ticket.id, live, flights)) refuse('closed');
    if (tx.cabinOccupancy && !sale.ticket.skyclubPrice)
      [bound] = await tx.get('reservationFlights/' + sale.ticket.id);
    if (tx.cabinPublication) {
      // Removing a ticket can withdraw an otherwise valid signed release, which also
      // changes the list of available flights for viewers of other cabins.
      const [checklists] = await tx.get('flightChecklists/current');
      if (
        checklists?.sheets?.some(
          (sheet) => sheet.id === sale.ticket.id && sheet.signed && !sheet.signed.void,
        )
      )
        metadataChanged(tx);
    }
    const ticket = currentTicket(sale.ticket, live, flights);
    return {
      result: { reference },
      writes: [
        ...(await cancelSale(
          tx,
          { ...sale, ticket, bound },
          now,
          passenger ? 'passenger' : 'admin',
        )),
        tx.create('adminLog/' + crypto.randomUUID(), {
          action: 'ticket-cancel',
          target: reference,
          by: owner,
          at: now,
        }),
      ],
    };
  });
}

// The number of valid tickets stands at each flight that can have them (DA-FR-194).
export async function withTickets(store, flights) {
  if (!flights.some(({ status }) => [...AWAITING, 'departed'].includes(status))) return flights;
  const sold = new Map();
  const flightIds = new Set(flights.map(({ id }) => id));
  for await (const { booking } of readIndexedTickets(store, flightIds)) {
    const { flight } = booking;
    sold.set(flight, (sold.get(flight) ?? 0) + 1);
  }
  return flights.map((flight) => ({ ...flight, tickets: sold.get(flight.id) ?? 0 }));
}

// The planner also shows when a flight arrives and where the next one goes on (DA-FR-216).
export async function ownFlights(store, flights, now) {
  if (!flights.length) return [];
  const live = await store.get(CURRENT_PATH);
  const linked = live?.blockOffAt ? planOf(live, flights) : null;
  return (await withTickets(store, flights)).map((flight) => ({
    ...flight,
    ...(live?.blockOffAt && (live.id === (flight.flight || flight.id) || flight.id === linked?.id)
      ? { departedAt: live.blockOffAt }
      : {}),
    arrivesAt: arrivesAt(flight),
    // While it is true cancellation is unavailable; manual completion remains available.
    ...(flying(flight, live, now) ? { flying: true } : {}),
  }));
}

export const ownSchedule = async (store, now) => ({
  flights: await ownFlights(store, listed(await store.get(SCHEDULE_PATH)), now),
});

// What a visitor may know: no draft, no scheduled flight, no callsign and no note.
export async function publicSchedule(
  store,
  now,
  { ready = new Set(), filed = async () => true, scheduleRead = null } = {},
) {
  const live = await store.get(CURRENT_PATH);
  const known = listed(await (scheduleRead ?? store.get(SCHEDULE_PATH)));
  const own = known.find(({ id }) => id === live?.id);
  // After the planned time only the plan in VATSIM keeps the sale open (DA-FR-337).
  const late = own && !openForBooking(own, now) && phasePermitsBooking(live, now);
  const sold = late && (await filed(live));
  // With a filed plan the tickets are sold until the taxi-out (DA-FR-188).
  const bookable = (flight) => {
    if (ready.has(flight.id)) return false;
    if (flight.id !== live?.id) return openForBooking(flight, now);
    // A filed type without a cabin stops the sale (DA-FR-192).
    return (
      flight.status === 'published' &&
      Boolean(resolveCabinLayout(live.aircraft)) &&
      (openForBooking(flight, now) || sold)
    );
  };
  const shown = known.filter(
    ({ id, status, wasPublic, departsAt }) =>
      // A late flight that waits for its departure stays in the list.
      (status === 'published' && (departsAt > now - MATCH_WINDOW || Boolean(tiedTo(id, live)))) ||
      (status === 'cancelled' && wasPublic === true && departsAt > now),
  );
  const flights = shown.map((flight) => {
    const { id, departsAt, departure, arrival, aircraft, status } = flight;
    const { registration, blockMinutes } = flight;
    return {
      ...{ id, departsAt, departure, arrival, aircraft, status, bookable: bookable(flight) },
      ...(registration ? { registration } : {}),
      // The arrival of the SimBrief plan (DA-FR-208).
      ...(blockMinutes ? { arrivesAt: departsAt + blockMinutes * 60_000 } : {}),
    };
  });
  return { flights, journeys: journeys(shown.filter(bookable)) };
}

// The awaited flight of the schedule that a filed plan or a connection belongs to: the same route
// and a time near the planned one (DA-FR-191). The live flight takes its id.
function scheduledId(flights, { departure, arrival }, times) {
  const distance = ({ departsAt }) => Math.min(...times.map((time) => Math.abs(time - departsAt)));
  return flights
    .filter(
      (flight) =>
        AWAITING.includes(flight.status) &&
        flight.departure === departure &&
        flight.arrival === arrival &&
        distance(flight) <= MATCH_WINDOW,
    )
    .sort((a, b) => distance(a) - distance(b))[0]?.id;
}

// The id of the live flight that follows the feed: the flight of the schedule it belongs to, once,
// while the aircraft has not moved and nothing is sold under the id it has.
export function adoptedId({ flights, flight, fresh, sold, times }) {
  const own = flights.find(({ id }) => id === flight.id);
  if (AWAITING.includes(own?.status)) return flight.id;
  const free = fresh || (!flight.blockOffAt && (own || !sold));
  return (free && scheduledId(flights, flight, times)) || flight.id;
}

// The planned flight that this live flight is: the same route, off blocks near the planned time.
export function planOf(live, flights) {
  if (!live?.blockOffAt || flights.some(({ flight }) => flight === live.id)) return null;
  const own = flights.find(({ id }) => id === live.id);
  // A flight withdrawn after its plan was filed is still the one that is flown.
  if (own) return EDITABLE.includes(own.status) ? own : null;
  const arrival = live.divertedFrom || live.arrival;
  const distance = ({ departsAt }) => Math.abs(live.blockOffAt - departsAt);
  return (
    flights
      .filter(
        (flight) =>
          AWAITING.includes(flight.status) &&
          flight.departure === live.departure &&
          flight.arrival === arrival &&
          // A flight planned after this departure is another one.
          flight.createdAt <= live.blockOffAt &&
          distance(flight) <= MATCH_WINDOW,
      )
      .sort((a, b) => distance(a) - distance(b))[0] ?? null
  );
}

// A flight closed without a landing waits for the owner: with hours or without (DA-FR-334).
const over = (record) => record?.status === 'completed';

// Another type takes the aircraft of the fleet and the block time of the plan off the flight
// (DA-FR-203, 208).
function retyped(flight, aircraft) {
  if (flight.aircraft === aircraft) return flight;
  const { airframe: _, registration: __, blockMinutes: ___, ...rest } = flight;
  return { ...rest, aircraft };
}

function advance(flights, live, records, now, { observed, filed }) {
  const departing = planOf(live, flights);
  // A flight with a filed plan or with the pilot at the gate may leave late (DA-FR-191).
  const waits = ({ id }) =>
    id === live?.id &&
    (live.status === 'active' ||
      (filed === live.departure + '-' + live.arrival &&
        live.status === 'planned' &&
        awaitsDeparture(live, now)));
  return flights.map((flight) => {
    const own = flight.id === live?.id && AWAITING.includes(flight.status);
    const changed =
      own &&
      // A withdrawn plan changes nothing any more.
      (live.status === 'active' ||
        (live.status === 'planned' && filed === live.departure + '-' + live.arrival)) &&
      resolveCabinLayout(live.aircraft);
    const aircraft = changed ? live.aircraft : flight.aircraft;
    if (flight === departing)
      return {
        ...retyped(flight, aircraft),
        status: over(live) ? 'completed' : 'departed',
        flight: live.id,
        departedAt: live.blockOffAt,
      };
    if (flight.status === 'departed')
      return over(flight.flight === live?.id ? live : records.get(flight.flight))
        ? { ...flight, status: 'completed' }
        : flight;
    if (
      observed &&
      AWAITING.includes(flight.status) &&
      now - flight.departsAt > MATCH_WINDOW &&
      !waits(flight)
    )
      return { ...flight, status: 'cancelled' };
    return retyped(flight, aircraft);
  });
}

// Once a minute after the tracker. `observed` is false while the VATSIM feed does not answer:
// a departure may have been missed, so nothing is cancelled then. `filed` is the route of the
// plan that is still in the feed.
export async function settleSchedule({ store, now, observed = true, filed = '' }) {
  const seen = { observed, filed };
  const followed = ({ status, departedAt }) =>
    status === 'departed' && departedAt > now - FOLLOWED_FOR;
  const known = listed(await store.get(SCHEDULE_PATH));
  const due = known.some(
    (flight) =>
      followed(flight) ||
      (AWAITING.includes(flight.status) && flight.departsAt - now <= PLAN_AHEAD) ||
      // A withdrawn flight whose plan stays filed may be flown (DA-FR-330).
      (flight.status === 'draft' && Math.abs(flight.departsAt - now) <= PLAN_AHEAD),
  );
  if (!due) return 'idle';
  const live = await store.get(CURRENT_PATH);
  const records = new Map();
  for (const { flight } of known.filter(followed))
    if (flight !== live?.id) records.set(flight, await store.get('flightHistory/' + flight));
  const changed = (before, after) => after.some((flight, i) => flight !== before[i]);
  if (!changed(known, advance(known, live, records, now, seen))) return 'unchanged';
  return store.transaction(async (tx) => {
    const [current] = await tx.get(SCHEDULE_PATH);
    const before = listed(current);
    const after = advance(before, live, records, now, seen);
    if (!changed(before, after)) return { result: 'unchanged', writes: [] };
    const tickets = [];
    const holdBatch = holdChanges(tx, now);
    for (const [index, flight] of after.entries()) {
      const { status, aircraft } = before[index];
      const ended = flight.status === 'cancelled' && status !== 'cancelled';
      if (!ended && flight.aircraft === aircraft) continue;
      const sales = await readSales(tx, flight.id);
      tickets.push(
        ...(ended
          ? await cancelSales(tx, sales, flight, now, holdBatch)
          : await replaceSales(tx, sales, flight, now, before[index], holdBatch)),
      );
    }
    await schedulePublication(tx, before, after, now);
    return {
      result: 'changed',
      writes: [
        tx.update(SCHEDULE_PATH, { flights: after, updatedAt: now }),
        ...tickets,
        ...holdBatch.writes(),
      ],
    };
  });
}
