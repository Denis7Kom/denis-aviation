import {
  occupancyBatch,
  occupancyDelta,
  occupancyForget,
  occupancyReplace,
} from './cabin-occupancy.js';
import { CABIN_DETAIL_POLICY } from '../src/data/policy-version.js';
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { supportsRoute } from './fare.js';
import { skyclubSeatPrice } from '../src/data/skyclub-economy.js';
import { holdChanges } from './skyclub-booking.js';

// Tickets of a published flight (DA-FR-188 to 195). The flight of the schedule and the live flight
// are one record with one id, so a ticket stays where it was sold.
const CLASSES = ['first', 'business', 'comfort', 'economy'];

const flightPath = (id) => 'reservationFlights/' + id;
export const seatCollection = (id, generation) =>
  flightPath(id) + '/seats' + (generation ? '-' + generation : '');
const seatPath = (id, seat, generation) => seatCollection(id, generation) + '/' + seat;
const replacementPath = (id) => 'skyclubCabinChanges/' + id;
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
  if (bound.replacing) throw new Error('cabinChanging');
  const seats = await tx.list(seatCollection(id, bound.seatGeneration));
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
export async function cancelSales(
  tx,
  { id, bound, seats, sold },
  flight,
  now,
  batch,
  departed = false,
) {
  const paid = sold.some(({ ticket }) => ticket.skyclubHold);
  if (paid && sold.length * 8 + seats.length > 420) {
    const seatGeneration = crypto.randomUUID();
    return [
      ...(await occupancyReplace(tx, id, bound, { ...bound, seatGeneration }, [], false)),
      tx.update(flightPath(id), { ...bound, replacing: seatGeneration }),
      tx.create(replacementPath(id), {
        kind: 'cancel',
        departed,
        pending: true,
        entries: sold.map(({ uid, ticket }) => ({ uid, reference: ticket.reference })),
        offset: 0,
        flight: { id, departsAt: flight.departsAt },
        layout: { seatGeneration },
      }),
    ];
  }
  const changes = batch ?? holdChanges(tx, now);
  for (const { uid, ticket } of sold)
    await changes.change(uid, ticket, departed ? 'captured' : 'released');
  return [
    ...(batch ? [] : changes.writes()),
    ...(bound ? await occupancyReplace(tx, id, bound, bound, []) : []),
    ...sold.flatMap((sale) => [
      ...cancelled(tx, sale, flight, now, 'flight'),
      tx.delete(lockPath(sale.uid, id)),
    ]),
    ...seats.map((seat) => tx.delete(seatPath(id, seat.id, bound?.seatGeneration))),
  ];
}

// DA-FR-199: one ticket is cancelled, its seat is on sale again.
export async function cancelSale(tx, { uid, ticket, seat, bound }, now, reason = 'admin') {
  const changes = holdChanges(tx, now);
  await changes.change(uid, ticket, 'released');
  return [
    ...changes.writes(),
    ...cancelled(tx, { uid, ticket }, null, now, reason),
    tx.delete(lockPath(uid, ticket.id)),
    ...(seat?.reference === ticket.reference
      ? [
          ...(await occupancyDelta(
            tx,
            ticket.id,
            (bound?.seatGeneration ?? '') === (ticket.seatGeneration ?? '') ? bound : null,
            [],
            [ticket.seat],
          )),
          tx.delete(seatPath(ticket.id, ticket.seat, ticket.seatGeneration)),
        ]
      : await occupancyForget(tx, ticket.id)),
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
  const [seat] = await tx.get(seatPath(ticket.id, ticket.seat, ticket.seatGeneration));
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
export const forgetSales = async (tx, { id, bound, seats }) => [
  ...(await occupancyForget(tx, id)),
  ...seats.map((seat) => tx.delete(seatPath(id, seat.id, bound?.seatGeneration))),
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

async function exchangeTicket(tx, changes, flight, nextLayout, item, now, moved) {
  const { uid, ticket: sale, seat, contact } = item;
  const { airframeChange: _, ...ticket } = sale;
  if (!seat) {
    await changes.change(uid, ticket, 'released');
    return {
      writes: [
        ...cancelled(tx, { uid, ticket }, flight, now, 'seats'),
        tx.delete(lockPath(uid, flight.id)),
      ],
    };
  }
  const reference = crypto.randomUUID();
  let skyclubChange = {};
  if (ticket.skyclubPrice) {
    const prior = ticket.skyclubPrice;
    const price = skyclubSeatPrice(
      seat,
      prior.plannedMinutes,
      prior.discountPercent,
      prior.adminDiscountPercent ?? 0,
    );
    const sm = Math.min(price.sm, prior.sm);
    await changes.change(uid, ticket, 'held', sm, reference);
    skyclubChange = {
      skyclubPrice: { ...price, durationSource: prior.durationSource, sm },
      skyclubOffer: { refundedSm: prior.sm - sm },
    };
  }
  const writes = [
    ...cancelled(tx, { uid, ticket }, flight, now, 'aircraft', { replacedBy: reference, moved }),
    tx.create(ticketPath(uid, reference), {
      ...ticket,
      ...nextLayout,
      reference,
      seat: seat.id,
      cabin: seat.cabin,
      attributes: seat.attributes,
      departsAt: flight.departsAt,
      replaces: ticket.reference,
      replacedSeat: ticket.seat,
      replacedCabin: ticket.cabin,
      replacedAircraft: ticket.aircraft,
      replacedAt: now,
      ...skyclubChange,
    }),
    tx.create(bookingPath(reference), { uid, flight: flight.id }),
    tx.update(lockPath(uid, flight.id), { reference }),
  ];
  if (contact)
    writes.push(
      tx.delete(contactPath(ticket.reference)),
      tx.create(contactPath(reference), contact),
    );
  return {
    writes,
    holder: {
      seat: seat.id,
      uid,
      name: ticket.passenger,
      reference,
      ...(ticket.shareCabin === true ? { shareCabin: true } : {}),
      ...(ticket.cabinInitials === true ? { cabinInitials: true } : {}),
      ...(ticket.cabinPolicy === CABIN_DETAIL_POLICY ? { cabinPolicy: CABIN_DETAIL_POLICY } : {}),
    },
  };
}

// A small replacement is a single transaction. A large cabin is frozen and a generation of new
// seat locks is filled in bounded transactions without a seat being sold into either layout.
export async function replaceSales(tx, sales, flight, now, previous = flight, batch) {
  const { id, bound, seats } = sales;
  if (!bound) return [];
  const moved = previous.departsAt === flight.departsAt ? 0 : previous.departsAt;
  const { plan, kept } = changeOf(sales, flight.aircraft);
  const { family, version } = resolveCabinLayout(flight.aircraft);
  const layout = { aircraft: flight.aircraft, family, version };
  if (plan.some(({ ticket }) => ticket.skyclubPrice) && plan.length * 11 + seats.length > 420) {
    const seatGeneration = crypto.randomUUID();
    const entries = [
      ...plan.map(({ uid, ticket, seat }) => ({ uid, reference: ticket.reference, seat })),
      ...kept.map(({ uid, ticket }) => ({ uid, reference: ticket.reference, keep: true })),
    ];
    return [
      ...(await occupancyReplace(tx, id, bound, { ...layout, seatGeneration }, [], false)),
      tx.update(flightPath(id), { ...bound, replacing: seatGeneration }),
      tx.create(replacementPath(id), {
        pending: true,
        entries,
        offset: 0,
        flight: { id, departsAt: flight.departsAt },
        layout: { ...layout, seatGeneration },
        moved,
      }),
    ];
  }
  const changes = batch ?? holdChanges(tx, now);
  const writes = [tx.update(flightPath(id), { ...bound, ...layout })];
  const taken = new Map();
  for (const item of plan) {
    const result = await exchangeTicket(tx, changes, flight, layout, item, now, moved);
    writes.push(...result.writes);
    if (result.holder) taken.set(result.holder.seat, result.holder);
  }
  const staying = new Set(kept.map(({ ticket }) => ticket.seat));
  const before = new Set(seats.map((seat) => seat.id));
  const path = (seat) => seatPath(id, seat, bound.seatGeneration);
  for (const [seat, holder] of taken)
    writes.push((before.has(seat) ? tx.update : tx.create)(path(seat), holder));
  for (const seat of before)
    if (!taken.has(seat) && !staying.has(seat)) writes.push(tx.delete(path(seat)));
  return [
    ...writes,
    ...(batch ? [] : changes.writes()),
    ...(await occupancyReplace(tx, id, bound, { ...bound, ...layout }, [
      ...new Set([...taken.keys(), ...[...before].filter((seat) => staying.has(seat))]),
    ])),
  ];
}

export async function settleCabinChanges(store, now, limit = 12) {
  const pending = await store.findDocuments('skyclubCabinChanges', 'pending', [true], { limit: 3 });
  for (const { id } of pending) {
    await store.transaction(async (tx) => {
      const jobPath = replacementPath(id);
      const [job, flight] = await tx.get(jobPath, flightPath(id));
      if (!job || flight?.replacing !== job.layout.seatGeneration)
        return { result: null, writes: [] };
      const entries = job.entries.slice(job.offset, job.offset + limit);
      const changes = holdChanges(tx, now);
      const writes = [];
      const added = [];
      for (const entry of entries) {
        const { uid, reference, seat, keep } = entry;
        const path = ticketPath(uid, reference);
        const [ticket, contact, owner, lock] = await tx.get(
          path,
          contactPath(reference),
          'reservationUsers/' + uid,
          lockPath(uid, id),
        );
        if (!ticket || ticket.status === 'cancelled' || lock?.reference !== reference) continue;
        if (owner?.removing) return { result: null, writes: [] };
        const old = seatPath(id, ticket.seat, ticket.seatGeneration);
        const [holder] = await tx.get(old);
        if (holder?.reference !== reference) continue;
        if (job.kind === 'cancel') {
          await changes.change(uid, ticket, job.departed ? 'captured' : 'released');
          writes.push(
            ...cancelled(tx, { uid, ticket }, job.flight, now, 'flight'),
            tx.delete(lockPath(uid, id)),
          );
        } else if (keep) {
          added.push(ticket.seat);
          writes.push(
            tx.update(path, { ...ticket, seatGeneration: job.layout.seatGeneration }),
            tx.create(seatPath(id, ticket.seat, job.layout.seatGeneration), holder),
          );
        } else {
          const result = await exchangeTicket(
            tx,
            changes,
            job.flight,
            job.layout,
            { uid, ticket, contact, seat },
            now,
            job.moved,
          );
          writes.push(...result.writes);
          if (result.holder) {
            added.push(seat.id);
            writes.push(tx.create(seatPath(id, seat.id, job.layout.seatGeneration), result.holder));
          }
        }
        writes.push(tx.delete(old));
      }
      const offset = job.offset + entries.length;
      const { replacing, ...bound } = flight;
      return {
        result: null,
        writes: [
          ...writes,
          ...changes.writes(),
          ...(await occupancyBatch(tx, id, bound, job, added, offset >= job.entries.length)),
          ...(offset < job.entries.length
            ? [tx.update(jobPath, { ...job, offset })]
            : [tx.update(flightPath(id), { ...bound, ...job.layout }), tx.delete(jobPath)]),
        ],
      };
    });
  }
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
