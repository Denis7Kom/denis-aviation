// «Registration is open» and «your ticket» notices (DA-FR-148, DA-FR-149).
import { phasePermitsBooking } from '../src/flight-lifecycle/phase.js';
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { bookingsOf, getDocument, plain, scanGates } from './gate-notices.js';
import { announceChanges } from './change-notices.js';
import { announceSales } from './sale-notices.js';
import {
  ensureNoticeTable,
  known,
  noticeFor,
  noticeForAll,
  noticeForOwner,
  once,
} from './notices.js';

// Each new ticket costs one read; the rest of a full flight follows in the next runs.
const TICKETS_PER_RUN = 6;
const NEWS = 24 * 3600_000;
// A ticket bought in the last minute before departure is found by one of the next runs.
const SOLD_UNTIL = 3600_000;
// Firestore compares a field with at most 30 values; one place is for the flight that is on now.
const FLIGHTS = 29;

// The mark «Допущен» closes the sale (DA-FR-335).
async function releasedNow(token, id, fetcher) {
  const saved = await getDocument(token, 'flightChecklists/current', fetcher);
  return (saved?.fields?.sheets?.arrayValue?.values ?? []).some(({ mapValue }) => {
    const { id: sheet, signed } = mapValue?.fields ?? {};
    const mark = signed?.mapValue?.fields;
    return sheet?.stringValue === id && Boolean(mark) && !mark.void?.booleanValue;
  });
}

async function announceRegistration(db, token, fetcher, flight, planned, gate, now) {
  if (!phasePermitsBooking(flight, now) || !resolveCabinLayout(flight.aircraft)) return;
  // Only a flight that is really sold is announced (DA-FR-148, 330, 335).
  if (planned && planned.status !== 'published') return;
  const { callsign, departure, arrival } = flight;
  // The flight record changes with the filed plan; the passenger still sees one flight a day.
  const day = new Date(now).toISOString().slice(0, 10);
  const id = ['registration', callsign, departure, arrival, day].join(':');
  if (await known(db, id)) return;
  if (planned && (await releasedNow(token, flight.id, fetcher))) return;
  const detail = JSON.stringify({ callsign, departure, arrival, gate });
  await once(db, id, noticeForAll(db, flight.id, 'registration', detail), now);
}

// A missing setting preserves the existing enabled default. A failed read is
// unknown: suppress owner purchase delivery until the next verified scan.
export async function readPurchasePolicy(token, fetcher) {
  try {
    const settings = plain(await getDocument(token, 'bookingSettings/current', fetcher));
    return {
      enabled:
        settings.ownerPurchaseNotices === undefined
          ? true
          : typeof settings.ownerPurchaseNotices === 'boolean'
            ? settings.ownerPurchaseNotices
            : null,
      since: Number.isSafeInteger(settings.ownerPurchaseNoticesSince)
        ? settings.ownerPurchaseNoticesSince
        : 0,
    };
  } catch {
    return { enabled: null, since: 0 };
  }
}

// "purchase" is emitted exclusively for the owner. Never delete passenger receipts
// (kind "ticket") or other notices. An enable cutoff also covers toggling between scans.
async function discardOwnerPurchases(db, policy) {
  if (policy.enabled !== false && !(policy.enabled === true && policy.since > 0)) return;
  await db.batch(
    ['browser_delivery', 'telegram_delivery', 'email_delivery'].map((table) => {
      if (policy.enabled === false)
        return db.prepare(`DELETE FROM ${table} WHERE kind = 'purchase'`);
      return db
        .prepare(
          `DELETE FROM ${table} WHERE kind = 'purchase'
      AND CASE WHEN json_valid(detail) THEN COALESCE(CAST(json_extract(detail, '$.confirmedAt') AS INTEGER), 0) ELSE 0 END < ?`,
        )
        .bind(policy.since);
    }),
  );
}

// The passenger gets the ticket, the owner hears that it was bought (DA-FR-149, DA-FR-310).
// `flights` maps the flight that is on now and the published ones to their departure gates.
async function announceTickets(db, token, flights, fetcher, now, left, purchasePolicy) {
  if (!flights.size) return;
  const bookings = await bookingsOf(token, [...flights.keys()], fetcher);
  const { results } = await db
    .prepare(
      "SELECT id FROM sent_notices WHERE id IN (SELECT 'ticket:' || value FROM json_each(?))",
    )
    .bind(JSON.stringify(bookings.map(({ reference }) => reference)))
    .all();
  const told = new Set(results.map(({ id }) => id));
  for (const { uid, reference, flight } of bookings) {
    const id = 'ticket:' + reference;
    if (told.has(id)) continue;
    if (left-- <= 0) return;
    const ticket = plain(
      await getDocument(token, `reservationUsers/${uid}/tickets/${reference}`, fetcher),
    );
    if (ticket.reference !== reference || ticket.status === 'cancelled') continue;
    // The passenger is told about a reissued ticket by the notice of the aircraft change.
    if (ticket.replaces) {
      await once(db, id, [], now);
      continue;
    }
    const about = {
      reference,
      callsign: ticket.callsign,
      departure: ticket.departure,
      arrival: ticket.arrival,
      aircraft: ticket.aircraft,
      seat: ticket.seat,
      cabin: ticket.cabin,
      passenger: ticket.passenger,
      gate: flights.get(flight) || ticket.gate || '',
      confirmedAt: ticket.confirmedAt,
      departsAt: ticket.departsAt || 0,
    };
    const sold = bookings.filter((other) => other.flight === flight).length;
    const notices = noticeFor(db, uid, reference, 'ticket', JSON.stringify(about));
    // Tickets bought long before this notice existed are no news for the owner.
    if (
      purchasePolicy.enabled === true &&
      ticket.confirmedAt >= purchasePolicy.since &&
      ticket.confirmedAt > now - NEWS
    )
      notices.push(
        ...noticeForOwner(db, reference, 'purchase', JSON.stringify({ ...about, sold })),
      );
    await once(db, id, notices, now);
  }
}

export async function scanFlight(
  db,
  token,
  fetcher,
  now = Date.now(),
  purchasePolicy = { enabled: true, since: 0 },
) {
  await ensureNoticeTable(db);
  await discardOwnerPurchases(db, purchasePolicy);
  const changes = await announceChanges(db, token, fetcher, now);
  const planned = await announceSales(db, token, fetcher, now);
  const document = await getDocument(token, 'liveFlight/current', fetcher);
  const flight = plain(document);
  const gates = await scanGates(db, token, fetcher, document);
  const flights = new Map(
    planned
      .filter(({ status, departsAt }) => status === 'published' && departsAt > now - SOLD_UNTIL)
      .sort((a, b) => a.departsAt - b.departsAt)
      .slice(0, FLIGHTS)
      .map(({ id }) => [id, '']),
  );
  if (['active', 'planned'].includes(flight.status) && gates) {
    const own = planned.find(({ id }) => id === flight.id);
    await announceRegistration(db, token, fetcher, flight, own, gates.departure, now);
    flights.set(flight.id, gates.departure);
  }
  // A run may make a limited number of requests: the reads of the changes come first.
  const left = TICKETS_PER_RUN - 2 * changes;
  await announceTickets(db, token, flights, fetcher, now, left, purchasePolicy);
}
