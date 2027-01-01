// Notices for the passengers of a flight with tickets: another aircraft, a new time, a cancelled
// flight or ticket (DA-FR-197 to 199).
import { BASE } from './browser-push.js';
import { getDocument, plain } from './gate-notices.js';
import { noticeFor, once } from './notices.js';
import { measureQuery } from './read-metrics.js';

// Each change costs two reads; the rest of a full flight follows in the next runs.
const CHANGES_PER_RUN = 3;
// All tickets of a flight are written with one time: a run waits until that write is over.
const SETTLED = 60_000;
const FIRST_LOOK = 24 * 3600_000;
const MARK = 'change:';

const byTime = { field: { fieldPath: 'changedAt' }, direction: 'ASCENDING' };
const byName = { field: { fieldPath: '__name__' }, direction: 'ASCENDING' };

async function changesAfter(token, last, now, fetcher) {
  const limit = (op, time) => ({
    fieldFilter: {
      field: { fieldPath: 'changedAt' },
      op,
      value: { integerValue: String(time) },
    },
  });
  const from = last?.at ?? now - FIRST_LOOK;
  const rows = await measureQuery(fetcher, 'booking_changes', async () => {
    const response = await fetcher(`https://firestore.googleapis.com/v1/${BASE}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'reservationBookings' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                limit('GREATER_THAN_OR_EQUAL', from),
                limit('LESS_THAN_OR_EQUAL', now - SETTLED),
              ],
            },
          },
          orderBy: [byTime, byName],
          ...(last
            ? {
                startAt: {
                  values: [
                    { integerValue: String(last.at) },
                    { referenceValue: `${BASE}/reservationBookings/${last.id.split(':')[1]}` },
                  ],
                  before: false,
                },
              }
            : {}),
          limit: CHANGES_PER_RUN,
        },
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Flight change query failed (${response.status})`);
    return response.json();
  });
  return rows
    .filter((row) => row.document)
    .map(({ document }) => ({
      ...plain(document),
      reference: document.name.split('/').at(-1),
    }));
}

// What the passenger is told, or null when there is nothing true to say any more.
async function changeOf(token, booking, fetcher) {
  const { uid, reference, movedFrom } = booking;
  const read = async (id) =>
    plain(await getDocument(token, `reservationUsers/${uid}/tickets/${id}`, fetcher));
  const ticket = await read(reference);
  if (ticket.reference !== reference) return null;
  const { departure, arrival, departsAt, callsign } = ticket;
  const about = { departure, arrival, departsAt, ...(movedFrom ? { movedFrom } : {}) };
  const now = (item) => ({
    ...{ callsign: item.callsign, seat: item.seat, cabin: item.cabin, gate: item.gate || '' },
    ...{ passenger: item.passenger, reference: item.reference },
  });
  if (!booking.cancelled) {
    // A ticket cancelled a moment ago has its own notice.
    if (ticket.status === 'cancelled') return null;
    return { kind: 'time', detail: { ...about, ...now(ticket), aircraft: ticket.aircraft } };
  }
  const reason = ticket.cancelReason;
  if (['flight', 'admin', 'passenger'].includes(reason)) {
    const { seat, cabin } = ticket;
    return { kind: 'cancelled', detail: { ...about, callsign, seat, cabin, reason } };
  }
  const change = {
    ...about,
    ...{ from: ticket.aircraft, beforeSeat: ticket.seat, beforeCabin: ticket.cabin },
  };
  if (!ticket.replacedBy) return { kind: 'aircraft', detail: change };
  const next = await read(ticket.replacedBy);
  // Replaced again or cancelled meanwhile: the later change has its own notice.
  if (next.reference !== ticket.replacedBy || next.status === 'cancelled') return null;
  return {
    kind: 'aircraft',
    detail: { ...change, ...now(next), departsAt: next.departsAt, to: next.aircraft },
  };
}

export async function announceChanges(db, token, fetcher, now) {
  // The mark of the last announced change is also the place to go on from.
  const last = await db
    .prepare('SELECT id, at FROM sent_notices WHERE id LIKE ? ORDER BY at DESC, id DESC LIMIT 1')
    .bind(MARK + '%')
    .first();
  const changes = await changesAfter(token, last, now, fetcher);
  for (const booking of changes) {
    const { uid, reference, changedAt } = booking;
    const change = await changeOf(token, booking, fetcher);
    const notice = change
      ? noticeFor(db, uid, reference, change.kind, JSON.stringify(change.detail))
      : [];
    // The time is in the mark: a ticket can be moved more than once and then cancelled.
    await once(db, `${MARK}${reference}:${changedAt}`, notice, changedAt);
  }
  return changes.length;
}
