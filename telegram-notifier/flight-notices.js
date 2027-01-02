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
const SUMMARY_WINDOW = 30 * 60_000;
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
export async function readPurchasePolicy(token, fetcher, retention = false) {
  try {
    const doc = await getDocument(token, 'bookingSettings/current', fetcher);
    const settings = plain(doc);
    const retentionMarker = (field) => {
      const marker = doc?.fields?.[field];
      if (marker === undefined) return 0;
      const version =
        typeof marker?.integerValue === 'string' && /^\d+$/.test(marker.integerValue)
          ? Number(marker.integerValue)
          : NaN;
      return Number.isSafeInteger(version) && version >= 0 ? version : null;
    };
    return {
      enabled:
        settings.ownerPurchaseNotices === undefined
          ? true
          : typeof settings.ownerPurchaseNotices === 'boolean'
            ? settings.ownerPurchaseNotices
            : null,
      ...(retention
        ? {
            retentionVersion: retentionMarker('requestRetentionVersion'),
            retentionRetiredVersion: retentionMarker('requestRetentionRetiredVersion'),
          }
        : {}),
      since: Number.isSafeInteger(settings.ownerPurchaseNoticesSince)
        ? settings.ownerPurchaseNoticesSince
        : 0,
      ...(Number.isSafeInteger(settings.walletNoticeVersion) && settings.walletNoticeVersion > 0
        ? { walletNoticeVersion: settings.walletNoticeVersion }
        : {}),
    };
  } catch {
    return { enabled: null, since: 0 };
  }
}

// The owner receives only the new summary; stale individual purchases from the
// previous deployment are discarded without touching passenger ticket receipts.
async function discardOwnerPurchases(db, policy, now) {
  await db.batch(
    ['browser_delivery', 'telegram_delivery', 'email_delivery'].map((table) => {
      if (policy.enabled === false)
        return db.prepare(`DELETE FROM ${table} WHERE kind = 'purchase'`);
      return db
        .prepare(
          `DELETE FROM ${table} WHERE kind = 'purchase' AND CASE WHEN json_valid(detail)
        THEN COALESCE(json_extract(detail, '$.summary'), 0) <> 1
          OR COALESCE(CAST(json_extract(detail, '$.departsAt') AS INTEGER), 0) <= ?
          OR COALESCE(CAST(json_extract(detail, '$.generatedAt') AS INTEGER), 0) < ?
        ELSE 1 END`,
        )
        .bind(now, policy.enabled === true ? policy.since : 0);
    }),
  );
}

const due = ({ departsAt }, now) =>
  Number.isSafeInteger(departsAt) && departsAt > now && departsAt <= now + SUMMARY_WINDOW;

// Use the same non-cancelled booking query as the immediate passenger receipts.
// The flight ID, not the departure time or a ticket reference, marks a summary.
async function announceSummaries(db, flights, planned, live, bookings, policy, now) {
  if (policy.enabled !== true) return;
  const candidates = new Map(
    planned.filter((f) => f.status === 'published' && due(f, now)).map((f) => [f.id, f]),
  );
  const scheduled = planned.find(({ id }) => id === live.id);
  if (
    !scheduled &&
    !live.blockOffAt &&
    (live.status === 'planned' || (live.status === 'active' && live.phase === 'gate')) &&
    due(live, now)
  )
    candidates.set(live.id, live);
  const counts = new Map();
  for (const { flight } of bookings) counts.set(flight, (counts.get(flight) ?? 0) + 1);
  for (const [id, flight] of candidates) {
    if (!flights.has(id) || (live.id === id && (live.blockOffAt || live.status === 'completed')))
      continue;
    const detail = JSON.stringify({
      summary: true,
      departure: flight.departure,
      arrival: flight.arrival,
      callsign: live.id === id ? live.callsign || '' : '',
      departsAt: flight.departsAt,
      sold: counts.get(id) ?? 0,
      generatedAt: now,
    });
    await once(db, 'purchase-summary:' + id, noticeForOwner(db, id, 'purchase', detail), now);
  }
}

// Passenger receipts stay immediate, regardless of the owner preference.
async function announceTickets(db, token, flights, bookings, fetcher, now, left) {
  if (!flights.size) return;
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
    const notices = noticeFor(db, uid, reference, 'ticket', JSON.stringify(about));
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
  await discardOwnerPurchases(db, purchasePolicy, now);
  const changes = await announceChanges(db, token, fetcher, now);
  const planned = await announceSales(db, token, fetcher, now);
  const document = await getDocument(token, 'liveFlight/current', fetcher);
  const flight = plain(document);
  const gates = await scanGates(db, token, fetcher, document);
  const flights = new Map(
    planned
      .filter(({ status, departsAt }) => status === 'published' && departsAt > now - SOLD_UNTIL)
      .sort((a, b) => Number(due(b, now)) - Number(due(a, now)) || a.departsAt - b.departsAt)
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
  const bookings = flights.size ? await bookingsOf(token, [...flights.keys()], fetcher) : [];
  // The aggregate must not block a passenger receipt. A failed atomic queue write
  // has no sent marker, so the next normal five-minute scan can retry it.
  let summaryComplete = true;
  try {
    await announceSummaries(db, flights, planned, flight, bookings, purchasePolicy, now);
  } catch {
    summaryComplete = false;
    console.warn('Owner ticket summary scan failed');
  }
  await announceTickets(db, token, flights, bookings, fetcher, now, left);
  return summaryComplete;
}
