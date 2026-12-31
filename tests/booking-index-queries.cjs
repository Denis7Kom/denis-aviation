const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');

(async () => {
  const { readBookingRows, readIndexedTickets } = await import('../booking-service/prebooking.js');
  const { creditNextTickets } = await import('../booking-service/account.js');
  const { CREDITS_PATH } = await import('../booking-service/tracker.js');
  const { SCHEDULE_PATH } = await import('../booking-service/schedule.js');
  const { settleLog, LOG_PATH } = await import('../booking-service/flight-log.js');
  const ids = Array.from({ length: 32 }, (_, i) => 'flight-' + i);
  const documents = {};
  const reference = (i) => String(i).padStart(6, '0');
  for (let i = 0; i < 400; i++) {
    const id = reference(i);
    documents['reservationBookings/' + id] = {
      uid: 'fixture',
      flight: ids[i % ids.length],
      ...(i < 110 || i % 7 === 0 ? { cancelled: true } : {}),
    };
    documents['reservationUsers/fixture/tickets/' + id] = { reference: id };
  }
  for (let i = 0; i < 1000; i++)
    documents['reservationBookings/unrelated-' + i] = { uid: 'other', flight: 'unrelated' };
  const expected = Object.entries(documents)
    .filter(
      ([path, row]) =>
        path.startsWith('reservationBookings/') && ids.includes(row.flight) && !row.cancelled,
    )
    .map(([path]) => path.split('/').at(-1));
  assert(expected.length > 200);
  const store = memoryStore(documents);
  const query = store.findDocuments;
  const list = store.listDocuments;
  let queried = 0;
  let calls = 0;
  store.listDocuments = async (path) => {
    assert.notEqual(path, 'reservationBookings', 'the entire historical collection is never read');
    return list(path);
  };
  store.findDocuments = async (path, field, values, page) => {
    if (path === 'reservationBookings') {
      assert.equal(field, 'flight');
      assert(values.length > 0 && values.length <= 30);
      assert(page.limit > 0 && page.limit <= 100);
      calls++;
    }
    const result = await query(path, field, values, page);
    if (path === 'reservationBookings') queried += result.length;
    return result;
  };
  assert.deepEqual(
    (await readBookingRows(store, [...ids, ids[0]])).map(({ id }) => id),
    expected,
  );
  assert.equal(queried, 400, 'no unrelated history read');
  const before = calls;
  assert.deepEqual(await readBookingRows(store, []), []);
  assert.equal(calls, before);
  const after = expected[18];
  store.rows.delete('reservationBookings/' + after);
  const active = expected.filter((id) => id !== after);
  assert.deepEqual(
    (await readBookingRows(store, ids, { after, limit: 4 })).map(({ id }) => id),
    expected.slice(19, 23),
  );
  const tickets = [];
  for await (const { booking } of readIndexedTickets(store, new Set(ids))) tickets.push(booking.id);
  assert.deepEqual(tickets, active);

  // The actual minute worker processes three references at a time; the fourth is only a lookahead.
  const queueStore = memoryStore({
    [CREDITS_PATH]: { flight: ids[0], after: '', attempts: 0 },
    [SCHEDULE_PATH]: { flights: [{ id: ids[1], flight: ids[0] }] },
    ...Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [
        'reservationBookings/' + reference(i),
        { uid: 'fixture', flight: i % 2 ? ids[0] : ids[1], ...(i < 5 ? { cancelled: true } : {}) },
      ]),
    ),
    'reservationBookings/foreign': { flight: 'other', uid: 'other' },
  });
  const q = queueStore.findDocuments;
  queueStore.findDocuments = (path, field, values, page) => {
    assert(page.limit <= 4);
    return q(path, field, values, page);
  };
  queueStore.listDocuments = async () => {
    throw new Error('unexpected scan');
  };
  assert.equal(await creditNextTickets(queueStore), 3);
  assert.equal(queueStore.rows.get(CREDITS_PATH).after, reference(7));
  queueStore.rows.delete('reservationBookings/' + reference(7));
  assert.equal(await creditNextTickets(queueStore), 3);
  assert.equal(queueStore.rows.get(CREDITS_PATH).after, reference(10));
  assert.equal(await creditNextTickets(queueStore), 1);
  assert.equal(await creditNextTickets(queueStore), 0);

  // Log settlement preserves counts of observed and planned aliases, not cancelled/foreign rows.
  const now = Date.now();
  const logStore = memoryStore({
    [CREDITS_PATH]: { flight: ids[0] },
    [SCHEDULE_PATH]: {
      flights: [{ id: ids[1], flight: ids[0], departsAt: now - 3600000, blockMinutes: 60 }],
    },
    ['flightHistory/' + ids[0]]: {
      status: 'completed',
      departure: 'LIRF',
      arrival: 'LIRN',
      aircraft: 'A320',
      blockOffAt: now - 3600000,
      blockOnAt: now,
      timingReliable: true,
    },
    ...Object.fromEntries(
      active.map((id) => ['reservationBookings/' + id, documents['reservationBookings/' + id]]),
    ),
  });
  const logList = logStore.listDocuments;
  logStore.listDocuments = (path) => {
    assert.notEqual(path, 'reservationBookings');
    return logList(path);
  };
  assert.equal(await settleLog({ store: logStore, now }), 1);
  assert.equal(
    logStore.rows.get(LOG_PATH).flights[0].passengers,
    active.filter((id) => ids.slice(0, 2).includes(documents['reservationBookings/' + id].flight))
      .length,
  );
  console.log(
    'PASS: indexed booking pagination, legacy cancellation flags, deleted cursor, 32 aliases, exact three-ticket minute batches and log counts',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
