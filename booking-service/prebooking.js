import { CABIN_DETAIL_POLICY } from '../src/data/policy-version.js';
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { supportsRoute } from './fare.js';

// Tickets of a published flight (DA-FR-188 to 195). The flight of the schedule and the live flight
// are one record with one id, so a ticket stays where it was sold.
const CLASSES = ['first', 'business', 'comfort', 'economy'];

const flightPath = (id) => 'reservationFlights/' + id;
const seatPath = (id, seat) => flightPath(id) + '/seats/' + seat;
const ticketPath = (uid, reference) => `reservationUsers/${uid}/tickets/${reference}`;
const lockPath = (uid, id) => `reservationUsers/${uid}/flights/${id}`;
const bookingPath = (reference) => 'reservationBookings/' + reference;
const contactPath = (reference) => 'reservationContacts/' + reference;

// Before a plan is filed a flight sells tickets from its publication to its planned departure.
export const openForBooking = (flight, now) =>
  flight?.status === 'published' &&
  flight.departsAt > now &&
  Boolean(resolveCabinLayout(flight.aircraft)) &&
  supportsRoute(flight.departure, flight.arrival);

export function scheduledItinerary({ id, departsAt, departure, arrival, aircraft }) {
  const { family, version } = resolveCabinLayout(aircraft);
  // The callsign is known to the owner only until the plan is filed (DA-FR-184).
  return {
    id,
    callsign: '',
    aircraft,
    departure,
    arrival,
    family,
    version,
    departsAt,
    scheduled: true,
  };
}

const position = ({ attributes }) =>
  ['window', 'aisle'].find((name) => attributes.includes(name)) ?? 'middle';
const row = ({ seat, id }) => Number.parseInt(seat ?? id, 10);

// The seat of one passenger on another aircraft: the own class first, then the classes below, and
// only when these are full the nearest class above.
function seatFor(ticket, free) {
  const own = CLASSES.indexOf(ticket.cabin);
  const order = [...CLASSES.slice(own), ...CLASSES.slice(0, own).reverse()];
  const cabin = order.find((name) => free.some((seat) => seat.cabin === name));
  const seats = free.filter((seat) => seat.cabin === cabin);
  const nearest = (list) =>
    list.toSorted((a, b) => Math.abs(row(a) - row(ticket)) - Math.abs(row(b) - row(ticket)))[0];
  return (
    seats.find(({ id }) => id === ticket.seat) ??
    nearest(seats.filter((seat) => position(seat) === position(ticket))) ??
    nearest(seats) ??
    null
  );
}

// New seats in the order of purchase; `seat` is null for a passenger who does not fit in.
export function reseat(tickets, layout, held = []) {
  const all = layout.sections.flatMap(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()));
  const free = all.filter(({ id }) => !held.includes(id));
  return tickets.map((ticket) => {
    const seat = seatFor(ticket, free);
    if (seat) free.splice(free.indexOf(seat), 1);
    return { ticket, seat };
  });
}

const byPurchase = (a, b) =>
  a.ticket.confirmedAt - b.ticket.confirmedAt || (a.ticket.reference < b.ticket.reference ? -1 : 1);

// The valid tickets of a flight, read inside the transaction that will change them.
export async function readSales(tx, id) {
  const [bound] = await tx.get(flightPath(id));
  if (!bound) return { id, bound: null, seats: [], sold: [] };
  const seats = await tx.list(flightPath(id) + '/seats');
  const held = seats.filter(({ uid, reference }) => uid && reference);
  const documents = held.length
    ? await tx.get(
        ...held.map(({ uid, reference }) => ticketPath(uid, reference)),
        ...held.map(({ reference }) => contactPath(reference)),
      )
    : [];
  const sold = held
    .map(({ uid }, index) => ({
      uid,
      ticket: documents[index],
      contact: documents[held.length + index],
    }))
    .filter(({ ticket }) => ticket && ticket.status !== 'cancelled')
    .sort(byPurchase);
  return { id, bound, seats, sold };
}

const cancelled = (tx, { uid, ticket }, flight, now, cancelReason, { moved, ...more } = {}) => [
  tx.update(ticketPath(uid, ticket.reference), {
    ...ticket,
    ...(flight?.departsAt ? { departsAt: flight.departsAt } : {}),
    status: 'cancelled',
    cancelledAt: now,
    cancelReason,
    ...more,
  }),
  tx.update(bookingPath(ticket.reference), {
    ...{ uid, flight: ticket.id, cancelled: true },
    // The notifier looks for changes by this time (DA-FR-197 to 199).
    changedAt: now,
    ...(moved ? { movedFrom: moved } : {}),
  }),
];

// DA-FR-193: no valid ticket is left on a cancelled flight.
export function cancelSales(tx, { id, seats, sold }, flight, now) {
  return [
    ...sold.flatMap((sale) => [
      ...cancelled(tx, sale, flight, now, 'flight'),
      tx.delete(lockPath(sale.uid, id)),
    ]),
    ...seats.map((seat) => tx.delete(seatPath(id, seat.id))),
  ];
}

// DA-FR-199: one ticket is cancelled, its seat is on sale again.
export function cancelSale(tx, { uid, ticket, seat }, now) {
  return [
    ...cancelled(tx, { uid, ticket }, null, now, 'admin'),
    tx.delete(lockPath(uid, ticket.id)),
    ...(seat?.reference === ticket.reference ? [tx.delete(seatPath(ticket.id, ticket.seat))] : []),
  ];
}

// Flight is indexed; split IN queries at Firestore's 30-disjunction limit.
// Missing cancelled flags are active (legacy bookings). A document-name cursor also works
// if the preceding booking has been removed. Each group needs at most limit active rows.
export async function readBookingRows(store, flightIds, { after = '', limit = Infinity } = {}) {
  const ids = [...new Set(flightIds)].filter(Boolean);
  const rows = [];
  for (let start = 0; start < ids.length; start += 30) {
    const group = ids.slice(start, start + 30);
    let cursor = after;
    let count = 0;
    while (count < limit) {
      const size = Math.min(100, limit - count);
      const page = await store.findDocuments('reservationBookings', 'flight', group, {
        after: cursor,
        limit: size,
      });
      const active = page.filter(({ cancelled }) => !cancelled);
      rows.push(...active);
      count += active.length;
      if (page.length < size) break;
      cursor = page.at(-1).id;
    }
  }
  return rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, limit);
}

// The planner and manifest count only active booking references with an existing valid ticket.
export async function* readIndexedTickets(store, flightIds) {
  const bookings = await readBookingRows(store, flightIds.keys());
  for (let start = 0; start < bookings.length; start += 100) {
    const batch = bookings.slice(start, start + 100);
    const paths = batch.map(({ uid, id }) => ticketPath(uid, id));
    const tickets = await (store.getAll
      ? store.getAll(paths)
      : Promise.all(paths.map((path) => store.get(path))));
    for (const [index, ticket] of tickets.entries()) {
      if (ticket && ticket.status !== 'cancelled') yield { booking: batch[index], ticket };
    }
  }
}

// The valid ticket behind a reference, with the seat that it holds.
export async function readSale(tx, booking, reference) {
  const [ticket] = await tx.get(ticketPath(booking.uid, reference));
  if (!ticket || ticket.status === 'cancelled') return null;
  const [seat] = await tx.get(seatPath(ticket.id, ticket.seat));
  return { uid: booking.uid, ticket, seat };
}

// The notifier tells a change after a minute at the earliest and after about six at the latest.
const UNTOLD = 60_000;
const TOLD = 6 * UNTOLD;

// DA-FR-198: the tickets stay and hold the new time; the notifier finds the former one.
export async function moveSales(tx, { id, sold }, previous, flight, now, change = {}) {
  const bookings = await tx.get(...sold.map(({ ticket }) => bookingPath(ticket.reference)));
  return sold.flatMap(({ uid, ticket }, index) => {
    const { changedAt, movedFrom } = bookings[index] ?? {};
    const age = movedFrom ? now - changedAt : TOLD;
    const back = movedFrom === flight.departsAt;
    const former = age < (back ? UNTOLD : TOLD) ? movedFrom : previous.departsAt;
    return [
      tx.update(ticketPath(uid, ticket.reference), {
        ...ticket,
        ...change,
        departsAt: flight.departsAt,
      }),
      tx.update(bookingPath(ticket.reference), {
        ...{ uid, flight: id },
        ...(former === flight.departsAt ? {} : { changedAt: now, movedFrom: former }),
      }),
    ];
  });
}

// DA-FR-321: another aircraft of the same type. The ticket keeps the last change for its stamp.
export const airframeChange = (previous, flight, now) =>
  previous.registration && flight.registration && previous.registration !== flight.registration
    ? { airframeChange: { from: previous.registration, to: flight.registration, at: now } }
    : null;
export const markSales = (tx, { sold }, change) =>
  sold.map(({ uid, ticket }) =>
    tx.update(ticketPath(uid, ticket.reference), { ...ticket, ...change }),
  );

// Another route or type without a valid ticket: the flight is sold from the beginning.
export const forgetSales = (tx, { id, seats }) => [
  ...seats.map((seat) => tx.delete(seatPath(id, seat.id))),
  tx.delete(flightPath(id)),
];

// What another aircraft does to the tickets, for the confirmation of the owner (DA-FR-192).
export function changeOf({ sold }, aircraft) {
  const old = sold.filter(({ ticket }) => ticket.aircraft !== aircraft);
  const kept = sold.filter(({ ticket }) => ticket.aircraft === aircraft);
  const plan = reseat(
    old.map(({ ticket }) => ticket),
    resolveCabinLayout(aircraft),
    kept.map(({ ticket }) => ticket.seat),
  ).map((item, index) => ({ ...old[index], seat: item.seat }));
  return {
    plan,
    kept,
    counts: {
      tickets: sold.length,
      moved: plan.filter(({ ticket, seat }) => seat && seat.id !== ticket.seat).length,
      otherClass: plan.filter(({ ticket, seat }) => seat && seat.cabin !== ticket.cabin).length,
      cancelled: plan.filter(({ seat }) => !seat).length,
    },
  };
}

// DA-FR-195: every ticket for the former aircraft is cancelled and replaced in one transaction.
export function replaceSales(tx, sales, flight, now, previous = flight) {
  const { id, bound, seats } = sales;
  // A new time comes in the same notice (DA-FR-198).
  const moved = previous.departsAt === flight.departsAt ? 0 : previous.departsAt;
  if (!bound) return [];
  const { plan, kept } = changeOf(sales, flight.aircraft);
  const { family, version } = resolveCabinLayout(flight.aircraft);
  const writes = [
    tx.update(flightPath(id), { ...bound, aircraft: flight.aircraft, family, version }),
  ];
  const taken = new Map();
  for (const { uid, ticket: sale, seat, contact } of plan) {
    // The change of the type is the last one now.
    const { airframeChange: _, ...ticket } = sale;
    if (!seat) {
      writes.push(
        ...cancelled(tx, { uid, ticket }, flight, now, 'seats'),
        tx.delete(lockPath(uid, id)),
      );
      continue;
    }
    const reference = crypto.randomUUID();
    writes.push(
      ...cancelled(tx, { uid, ticket }, flight, now, 'aircraft', {
        replacedBy: reference,
        moved,
      }),
      tx.create(ticketPath(uid, reference), {
        ...ticket,
        reference,
        aircraft: flight.aircraft,
        family,
        version,
        seat: seat.id,
        cabin: seat.cabin,
        attributes: seat.attributes,
        departsAt: flight.departsAt,
        replaces: ticket.reference,
        replacedSeat: ticket.seat,
        replacedCabin: ticket.cabin,
        replacedAircraft: ticket.aircraft,
        replacedAt: now,
      }),
      tx.create(bookingPath(reference), { uid, flight: id }),
      tx.update(lockPath(uid, id), { reference }),
    );
    if (contact)
      writes.push(
        tx.delete(contactPath(ticket.reference)),
        tx.create(contactPath(reference), contact),
      );
    taken.set(seat.id, {
      seat: seat.id,
      uid,
      name: ticket.passenger,
      reference,
      ...(ticket.shareCabin === true ? { shareCabin: true } : {}),
      ...(ticket.cabinInitials === true ? { cabinInitials: true } : {}),
      ...(ticket.cabinPolicy === CABIN_DETAIL_POLICY ? { cabinPolicy: CABIN_DETAIL_POLICY } : {}),
    });
  }
  // One write for one seat: it may pass from one passenger to another.
  const staying = new Set(kept.map(({ ticket }) => ticket.seat));
  const before = new Set(seats.map((seat) => seat.id));
  for (const [seat, holder] of taken)
    writes.push((before.has(seat) ? tx.update : tx.create)(seatPath(id, seat), holder));
  for (const seat of before)
    if (!taken.has(seat) && !staying.has(seat)) writes.push(tx.delete(seatPath(id, seat)));
  return writes;
}

// The time of a flight: the filed plan wins, unless the owner has changed the time after that plan
// was filed (DA-FR-331).
export const departureOf = (flight, live) =>
  (live?.departsAt && live.departsAt !== flight?.filedAt ? live.departsAt : 0) || flight?.departsAt;

// A ticket is read with the callsign and the time that are known now (DA-FR-191).
export function currentTicket(ticket, live, flights) {
  if (!ticket.scheduled || ticket.status === 'cancelled') return ticket;
  const flight = flights.find(({ id }) => id === ticket.id);
  const own = live?.id === ticket.id ? live : null;
  return {
    ...ticket,
    callsign: own?.callsign || ticket.callsign,
    departsAt: departureOf(flight, own) || ticket.departsAt,
  };
}
