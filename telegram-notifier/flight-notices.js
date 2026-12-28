// «Registration is open» and «your ticket» notices (DA-FR-148, DA-FR-149).
import { phasePermitsBooking } from '../src/flight-lifecycle/phase.js';
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { bookingsOf, getDocument, plain, scanGates } from './gate-notices.js';
import { announceChanges } from './change-notices.js';
import { announceSales } from './sale-notices.js';
import { ensureNoticeTable, noticeFor, noticeForAll, once } from './notices.js';

// Each new ticket costs one read; the rest of a full flight follows in the next runs.
const TICKETS_PER_RUN = 6;

async function announceRegistration(db, flight, gate, now) {
  if (!phasePermitsBooking(flight, now) || !resolveCabinLayout(flight.aircraft)) return;
  const { callsign, departure, arrival } = flight;
  // The flight record changes with the filed plan; the passenger still sees one flight a day.
  const day = new Date(now).toISOString().slice(0, 10);
  const id = ['registration', callsign, departure, arrival, day].join(':');
  const detail = JSON.stringify({ callsign, departure, arrival, gate });
  await once(db, id, noticeForAll(db, flight.id, 'registration', detail), now);
}

async function announceTickets(db, token, flight, gate, fetcher, now, left) {
  for (const { uid, reference } of await bookingsOf(token, flight.id, fetcher)) {
    const id = 'ticket:' + reference;
    if (await db.prepare('SELECT 1 AS sent FROM sent_notices WHERE id = ?').bind(id).first())
      continue;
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
      departsAt: ticket.departsAt || 0,
    });
    await once(db, id, noticeFor(db, uid, reference, 'ticket', detail), now);
  }
}

export async function scanFlight(db, token, fetcher, now = Date.now()) {
  await ensureNoticeTable(db);
  const changes = await announceChanges(db, token, fetcher, now);
  await announceSales(db, token, fetcher, now);
  const document = await getDocument(token, 'liveFlight/current', fetcher);
  const flight = plain(document);
  const gates = await scanGates(db, token, fetcher, document);
  if (!['active', 'planned'].includes(flight.status) || !gates) return;
  await announceRegistration(db, flight, gates.departure, now);
  // A run may make a limited number of requests: the reads of the changes come first.
  const left = TICKETS_PER_RUN - 2 * changes;
  await announceTickets(db, token, flight, gates.departure, fetcher, now, left);
}
