// Gate-change notices for booked passengers (DA-FR-137, DA-FR-138).
// Each cron run compares the visible departure and arrival gates of the current flight with the
// last values seen. A change is claimed with one conditional update, so a replayed run sends
// nothing. The first sight of a flight only records the gates.
import { BASE } from './browser-push.js';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const text = (doc, name) => doc?.fields?.[name]?.stringValue?.trim() || '';

const ready = new WeakSet();

export async function ensureGateTables(db) {
  if (ready.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS gate_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        flight_id TEXT NOT NULL,
        departure TEXT NOT NULL,
        arrival TEXT NOT NULL
      )`,
    )
    .run();
  // The push queue gets room for the notice text; an existing table keeps its rows.
  try {
    await db
      .prepare("ALTER TABLE browser_delivery ADD COLUMN detail TEXT NOT NULL DEFAULT ''")
      .run();
  } catch (_) {
    // The column already exists.
  }
  ready.add(db);
}

async function getDocument(token, path, fetcher) {
  const response = await fetcher(`https://firestore.googleapis.com/v1/${BASE}/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Gate notices Firestore read failed (${response.status})`);
  return response.json();
}

async function passengersOf(token, flightId, fetcher) {
  const response = await fetcher(`https://firestore.googleapis.com/v1/${BASE}:runQuery`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'reservationBookings' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'flight' },
            op: 'EQUAL',
            value: { stringValue: flightId },
          },
        },
      },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Gate notices bookings query failed (${response.status})`);
  const uids = new Set();
  for (const row of await response.json()) {
    const booking = row.document;
    const uid = text(booking, 'uid');
    if (!uid || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) continue;
    // A removed or cancelled ticket has no document: it gets nothing.
    const ticket = await getDocument(
      token,
      `reservationUsers/${uid}/tickets/${booking.name.split('/').at(-1)}`,
      fetcher,
    );
    if (ticket) uids.add(uid);
  }
  return [...uids];
}

export function gatesOf(flight, gates) {
  const departure =
    (gates && text(gates, 'departureAirport') === text(flight, 'departure')
      ? text(gates, 'departureGate')
      : '') || text(flight, 'autoDepartureGate');
  const sameArrival = gates && text(gates, 'arrivalAirport') === text(flight, 'arrival');
  const arrival =
    (sameArrival ? text(gates, 'actualArrivalGate') : '') ||
    text(flight, 'autoArrivalGate') ||
    (sameArrival ? text(gates, 'plannedArrivalGate') : '');
  return { departure, arrival };
}

export async function scanGates(db, token, fetcher) {
  const flight = await getDocument(token, 'liveFlight/current', fetcher);
  const id = text(flight, 'id');
  if (!uuid.test(id)) return;
  const gates = await getDocument(token, `liveFlightGates/${id}`, fetcher);
  const now = gatesOf(flight, gates);
  const state = await db.prepare('SELECT * FROM gate_state WHERE id = 1').first();
  if (!state || state.flight_id !== id) {
    await db
      .prepare(
        `INSERT INTO gate_state (id, flight_id, departure, arrival) VALUES (1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET flight_id = excluded.flight_id,
           departure = excluded.departure, arrival = excluded.arrival`,
      )
      .bind(id, now.departure, now.arrival)
      .run();
    return;
  }
  const changes = [];
  if (now.departure && now.departure !== state.departure)
    changes.push(['departure', now.departure, state.departure]);
  if (now.arrival && now.arrival !== state.arrival)
    changes.push(['arrival', now.arrival, state.arrival]);
  if (!changes.length) return;
  const claimed = await db
    .prepare(
      `UPDATE gate_state SET departure = ?, arrival = ?
       WHERE id = 1 AND flight_id = ? AND departure = ? AND arrival = ?`,
    )
    .bind(
      now.departure || state.departure,
      now.arrival || state.arrival,
      id,
      state.departure,
      state.arrival,
    )
    .run();
  if (claimed.meta.changes !== 1) return;
  const callsign = text(flight, 'callsign') || 'рейс';
  const statements = [];
  for (const uid of await passengersOf(token, id, fetcher))
    for (const [leg, gate, previous] of changes) {
      const detail = [leg, callsign, gate, previous].join('|');
      statements.push(
        db
          .prepare(
            `INSERT INTO browser_delivery (token, request_id, kind, detail)
             SELECT token, ?, 'gate', ? FROM browser_devices WHERE uid = ?`,
          )
          .bind(id, detail, uid),
        db
          .prepare(
            `INSERT INTO telegram_delivery (uid, request_id, kind, detail)
             SELECT uid, ?, 'gate', ? FROM telegram_links WHERE uid = ?`,
          )
          .bind(id, detail, uid),
      );
    }
  if (statements.length) await db.batch(statements);
}

// "departure|IBE6251|B14|B12" -> readable text for Telegram and push.
export function gateText(detail = '') {
  const [leg, callsign, gate, previous] = detail.split('|');
  const what = leg === 'arrival' ? 'гейт прилёта' : 'гейт вылета';
  return `Рейс ${callsign}: ${what} ${gate}${previous ? ` (был ${previous})` : ''}`;
}
