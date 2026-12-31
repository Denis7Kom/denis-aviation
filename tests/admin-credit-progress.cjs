const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');
const { memoryStore } = require('./helpers/memory-store.cjs');

(async () => {
  const { creditProgress } = await import('../booking-service/credit-progress.js');
  const { CREDITS_PATH } = await import('../booking-service/tracker.js');
  const { SCHEDULE_PATH } = await import('../booking-service/schedule.js');
  const { creditStatusText, creditStatusButton } = await import('../src/admin/credit-status.js');
  const world = await bookingWorld();
  const w = world();
  const flight = await w.publish();
  const endpoint = '/admin/credit-status?flight=' + flight.id;
  assert.equal((await w.call(endpoint)).status, 401);
  assert.equal((await w.call(endpoint, 'passenger')).status, 403);
  assert.equal((await w.call('/admin/credit-status?flight=invalid', 'owner')).status, 400);
  assert.equal((await w.call(endpoint, 'owner')).status, 400);
  assert.equal((await w.call(endpoint, 'owner', {})).status, 404);
  const receipts = [];
  for (const [uid, seat] of [
    ['anna', '12A'],
    ['bruno', '12B'],
    ['carla', '12C'],
  ]) {
    const bought = await w.buy(uid, flight.id, seat);
    assert.equal(bought.status, 200);
    receipts.push(bought.data);
  }
  const flown = crypto.randomUUID();
  w.rows.get(SCHEDULE_PATH).flights[0].flight = flown;
  w.store.beforeCommit = async (writes) => {
    if (writes.some(({ path }) => path.includes('reservationUsers/anna/journeys/')))
      throw new Error('injected temporary delay');
  };
  assert.equal(
    (
      await w.admin('end', {
        id: flight.id,
        status: 'completed',
        blockOnAt: Date.parse('2027-01-10T16:30:00Z'),
      })
    ).status,
    200,
  );
  const counts = (data) => [
    data.credited,
    data.pending,
    data.reversed,
    data.ineligible,
    data.review,
  ];
  const snapshot = () => JSON.stringify([...w.rows]);
  const check = async () => {
    const before = snapshot();
    const result = await w.call(endpoint, 'owner');
    assert.equal(result.status, 200);
    assert.equal(snapshot(), before, 'inspection never mutates the queue, ticket or journey');
    assert(!JSON.stringify(result.data).includes('anna'));
    assert(!JSON.stringify(result.data).includes(receipts[0].reference));
    return result.data;
  };
  let shown = await check();
  assert.deepEqual(counts(shown), [2, 1, 0, 0, 0]);
  assert.equal(shown.state, 'processing');
  assert.equal(shown.minimumBatches, 1);
  assert.equal(shown.recorded, true);
  assert.equal(shown.tickets, 3);

  // The actual retry worker goes into cooldown without discarding the missing credit.
  for (let i = 0; i < 10; i++) await w.minute();
  shown = await check();
  assert.deepEqual(counts(shown), [2, 1, 0, 0, 0]);
  assert.equal(shown.state, 'retry');
  assert.equal(shown.attempts, 10);
  assert(shown.retryAt > w.now);
  const pending = structuredClone(w.rows.get(CREDITS_PATH));
  w.rows.set(CREDITS_PATH, { ...pending, flight: 'elsewhere', next: [flown] });
  assert.equal((await check()).state, 'queued');
  w.rows.set(CREDITS_PATH, { ...pending, flight: '', next: [] });
  assert.equal((await check()).state, 'untracked');
  w.rows.set(CREDITS_PATH, pending);
  w.store.beforeCommit = null;
  await w.minute(12);
  assert.deepEqual(counts(await check()), [3, 0, 0, 0, 0]);
  const reversed = await w.call('/admin/review', 'owner', {
    reference: receipts[1].reference,
    action: 'reverse',
    reason: 'Synthetic owner review',
  });
  assert.equal(reversed.status, 200);
  assert.deepEqual(counts(await check()), [2, 0, 1, 0, 0]);

  // Legacy duplicate for an observed alias must not count the same account twice. Cancelled,
  // missing and unrelated references do not count. Mismatched flight evidence is ineligible.
  const ticket = w.rows.get('reservationUsers/carla/tickets/' + receipts[2].reference);
  const duplicate = 'duplicate-reference';
  w.rows.set('reservationBookings/' + duplicate, { uid: 'carla', flight: flown });
  w.rows.set('reservationUsers/carla/tickets/' + duplicate, {
    ...ticket,
    id: flown,
    reference: duplicate,
  });
  w.rows.set('reservationBookings/invalid-evidence', { uid: 'other', flight: flight.id });
  w.rows.set('reservationUsers/other/tickets/invalid-evidence', {
    ...ticket,
    departure: 'LIRF',
    reference: 'invalid-evidence',
  });
  w.rows.set('reservationBookings/cancelled', { uid: 'gone', flight: flight.id, cancelled: true });
  w.rows.set('reservationBookings/missing', { uid: 'gone', flight: flight.id });
  w.rows.set('reservationBookings/unrelated', { uid: 'stranger', flight: 'unrelated' });
  const list = w.store.listDocuments;
  w.store.listDocuments = async (path) => {
    assert.notEqual(path, 'reservationBookings', 'no full history scan');
    return list(path);
  };
  shown = await check();
  assert.deepEqual(counts(shown), [2, 0, 1, 1, 0]);
  assert.equal(shown.tickets, 5);
  assert.equal(shown.accounts, 4);
  assert.equal(shown.duplicateTickets, 1);

  // Lots of references are paginated; never mix the outstanding credits of different flights.
  const rows = {
    [SCHEDULE_PATH]: { flights: [{ id: flight.id, flight: flown, status: 'completed' }] },
    ['flightHistory/' + flown]: w.rows.get('flightHistory/' + flown),
  };
  for (let n = 0; n < 220; n++) {
    rows['reservationBookings/r' + n] = { uid: 'p' + n, flight: flight.id };
    rows['reservationUsers/p' + n + '/tickets/r' + n] = { ...ticket, reference: 'r' + n };
  }
  const store = memoryStore(rows);
  const result = await creditProgress(store, flight.id, w.now);
  assert.equal(result.pending, 220);
  assert.equal(result.accounts, 220);
  assert.equal(result.state, 'untracked');

  for (const language of ['ru', 'en', 'it']) {
    assert(creditStatusButton(language).length);
    assert(creditStatusText({ data: shown }, language).includes('2'));
    assert(creditStatusText({ data: shown }, language).includes('4'));
    assert(creditStatusText({ data: shown }, language).endsWith('UTC'));
    assert(!creditStatusText({ data: shown }, language).includes('undefined'));
    assert(creditStatusText({ data: {} }, language).length);
  }
  console.log(
    'PASS: owner-only read-only credit progress, exact reversal and pending, aliases, queue recovery, pagination and localized status',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
