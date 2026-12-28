// «Change of aircraft» notices for the passengers of a flight with tickets (DA-FR-197).
import { BASE } from './browser-push.js';
import { getDocument, plain } from './gate-notices.js';
import { noticeFor, once } from './notices.js';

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
                  { referenceValue: `${BASE}/reservationBookings/${last.id.slice(MARK.length)}` },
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
  if (!response.ok) throw new Error(`Aircraft change query failed (${response.status})`);
  return (await response.json())
    .filter((row) => row.document)
    .map(({ document }) => ({
      ...plain(document),
      reference: document.name.split('/').at(-1),
    }));
}

// What the passenger is told, or null when there is nothing true to say any more.
async function changeOf(token, { uid, reference }, fetcher) {
  const read = async (id) =>
    plain(await getDocument(token, `reservationUsers/${uid}/tickets/${id}`, fetcher));
  const former = await read(reference);
  if (former.reference !== reference) return null;
  const { departure, arrival, passenger } = former;
  const about = {
    departure,
    arrival,
    from: former.aircraft,
    beforeSeat: former.seat,
    beforeCabin: former.cabin,
  };
  if (!former.replacedBy) return { ...about, departsAt: former.departsAt };
  const ticket = await read(former.replacedBy);
  // Replaced again or cancelled meanwhile: the later change has its own notice.
  if (ticket.reference !== former.replacedBy || ticket.status === 'cancelled') return null;
  return {
    ...about,
    departsAt: ticket.departsAt,
    to: ticket.aircraft,
    seat: ticket.seat,
    cabin: ticket.cabin,
    callsign: ticket.callsign,
    gate: ticket.gate || '',
    passenger,
    reference: ticket.reference,
  };
}

export async function announceChanges(db, token, fetcher, now) {
  // The mark of the last announced change is also the place to go on from.
  const last = await db
    .prepare('SELECT id, at FROM sent_notices WHERE id LIKE ? ORDER BY at DESC, id DESC LIMIT 1')
    .bind(MARK + '%')
    .first();
  const changes = await changesAfter(token, last, now, fetcher);
  for (const change of changes) {
    const detail = await changeOf(token, change, fetcher);
    const notice = detail
      ? noticeFor(db, change.uid, change.reference, 'aircraft', JSON.stringify(detail))
      : [];
    await once(db, MARK + change.reference, notice, change.changedAt);
  }
  return changes.length;
}
