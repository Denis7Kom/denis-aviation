// «Registration is open» and «your ticket» notices (DA-FR-148, DA-FR-149).
import { phasePermitsBooking } from '../src/flight-lifecycle/phase.js';
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { bookingsOf, gatesOf, getDocument, scanGates } from './gate-notices.js';
import { ensureNoticeTable, noticeFor, noticeForAll, once } from './notices.js';

// Each new ticket costs one read; the rest of a full flight follows in the next runs.
const TICKETS_PER_RUN = 6;

export function plain(doc) {
  return Object.fromEntries(
    Object.entries(doc?.fields ?? {}).map(([name, value]) => [
      name,
      Object.hasOwn(value, 'integerValue')
        ? Number(value.integerValue)
        : (value.stringValue ?? value.booleanValue ?? value.doubleValue ?? null),
    ]),
  );
}

async function announceRegistration(db, flight, gate, now) {
  if (!phasePermitsBooking(flight, now) || !resolveCabinLayout(flight.aircraft)) return;
  const { callsign, departure, arrival } = flight;
  // The flight record changes with the filed plan; the passenger still sees one flight a day.
  const day = new Date(now).toISOString().slice(0, 10);
  const id = ['registration', callsign, departure, arrival, day].join(':');
  const detail = JSON.stringify({ callsign, departure, arrival, gate });
  await once(db, id, noticeForAll(db, flight.id, 'registration', detail), now);
}

async function announceTickets(db, token, flight, gate, fetcher, now) {
  let left = TICKETS_PER_RUN;
  for (const { uid, reference } of await bookingsOf(token, flight.id, fetcher)) {
    const id = 'ticket:' + reference;
    if (await db.prepare('SELECT 1 AS sent FROM sent_notices WHERE id = ?').bind(id).first())
      continue;
    if (!left--) return;
    const ticket = plain(
      await getDocument(token, `reservationUsers/${uid}/tickets/${reference}`, fetcher),
    );
    if (ticket.reference !== reference || ticket.status === 'cancelled') continue;
    const detail = JSON.stringify({
      reference,
      callsign: ticket.callsign,
      departure: ticket.departure,
      arrival: ticket.arrival,
      aircraft: ticket.aircraft,
      seat: ticket.seat,
      cabin: ticket.cabin,
      passenger: ticket.passenger,
      gate: gate || ticket.gate || '',
      confirmedAt: ticket.confirmedAt,
    });
    await once(db, id, noticeFor(db, uid, reference, 'ticket', detail), now);
  }
}

export async function scanFlight(db, token, fetcher, now = Date.now()) {
  await ensureNoticeTable(db);
  const document = await getDocument(token, 'liveFlight/current', fetcher);
  const flight = plain(document);
  const gates = await scanGates(db, token, fetcher, document);
  if (!['active', 'planned'].includes(flight.status) || !gates) return;
  await announceRegistration(db, flight, gates.departure, now);
  await announceTickets(db, token, flight, gates.departure, fetcher, now);
}
