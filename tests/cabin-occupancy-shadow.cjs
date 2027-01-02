const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const world = await bookingWorld();
  const { occupancyPath, withCabinOccupancy } =
    await import('../booking-service/cabin-occupancy.js');
  const { seatCollection } = await import('../booking-service/prebooking.js');
  const { settleSchedule } = await import('../booking-service/schedule.js');
  const w = world();
  assert.equal(withCabinOccupancy(w.store, false), w.store);
  const flight = await w.publish();
  const read = () => w.store.get(occupancyPath(flight.id));
  const parity = async () => {
    const snapshot = await read();
    const bound = await w.store.get('reservationFlights/' + flight.id);
    assert.equal(snapshot.ready, true);
    assert.deepEqual(
      snapshot.occupied,
      (await w.store.listDocuments(seatCollection(flight.id, bound.seatGeneration)))
        .map(({ id }) => id)
        .sort(),
    );
    assert.deepEqual(Object.keys(snapshot).sort(), [
      'aircraft',
      'epoch',
      'family',
      'generation',
      'layoutVersion',
      'occupied',
      'ready',
      'revision',
      'schema',
    ]);
    assert.doesNotMatch(JSON.stringify(snapshot), /Alice|Bob|Test|reference|uid|name/i);
    return snapshot;
  };
  const writes = [];
  w.store.beforeCommit = (changes) => writes.push(...changes);
  const old = await w.buy('alice', flight.id, '12A');
  assert.equal(old.status, 200);
  assert.equal(await read(), null, 'off does not write');
  assert.equal(
    writes.some(({ path }) => path.startsWith('cabinOccupancy/')),
    false,
  );
  assert.notEqual(
    (await w.call('/admin/cabin-occupancy/backfill', 'owner', { flight: flight.id })).status,
    200,
  );
  w.env.CABIN_OCCUPANCY_SHADOW = 'true';
  const next = await w.buy('bob', flight.id, '13A');
  assert.equal(next.status, 200);
  assert.equal(await read(), null, 'existing uninitialized cabin never gets a partial snapshot');
  assert.equal(
    (await w.call('/admin/cabin-occupancy/backfill', 'bob', { flight: flight.id })).status,
    403,
  );
  const backfill = () => w.call('/admin/cabin-occupancy/backfill', 'owner', { flight: flight.id });
  assert.deepEqual((await backfill()).data, { ready: true, count: 2, parity: false });
  assert.equal((await backfill()).data.parity, true);
  const p = await parity();
  const input = await w.input(flight.id, '14A', 'Eva');
  assert.equal((await w.call('/reservations', 'eva', input)).status, 200);
  const after = await parity();
  assert.equal(after.revision, p.revision + 1);
  assert.equal((await w.call('/reservations', 'eva', input)).status, 200);
  assert.deepEqual(await read(), after, 'operation replay does not advance revision');
  w.store.beforeCommit = async (changes) => {
    if (changes.some(({ path }) => path === occupancyPath(flight.id))) throw new Error('injected');
  };
  const failed = await w.buy('fail', flight.id, '15A');
  assert.notEqual(failed.status, 200);
  assert.equal(await w.store.get(seatCollection(flight.id) + '/15A'), null);
  assert.deepEqual(await read(), after, 'projection and lock commit together');
  w.store.beforeCommit = null;
  const race = await Promise.all([
    w.buy('eve2', flight.id, '15A'),
    w.buy('eve3', flight.id, '15A'),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  await parity();
  assert.equal(
    (await w.call('/admin/ticket/cancel', 'owner', { reference: next.data.reference })).status,
    200,
  );
  await parity();
  const before = await parity();
  assert.equal((await w.admin('save', { ...flight, aircraft: 'A320', confirmed: 3 })).status, 200);
  assert.equal((await parity()).aircraft, 'A320');
  assert.equal((await read()).revision, before.revision + 1);
  // A suspect projection is discarded, never trusted or silently patched into correctness.
  w.rows.set(occupancyPath(flight.id), { ...(await read()), occupied: ['INVALID'] });
  assert.equal((await w.buy('next', flight.id, '16A')).status, 200);
  assert.equal(await read(), null);
  await backfill();
  await parity();
  assert.equal(
    (await w.admin('end', { id: flight.id, status: 'cancelled', confirmed: 4 })).status,
    200,
  );
  assert.deepEqual((await parity()).occupied, []);
  assert.equal((await w.admin('remove', { id: flight.id })).status, 200);
  assert.equal(await read(), null);
  const fresh = await w.publish({ date: '2027-01-11' });
  const fitted = await w.buy('fresh', fresh.id, '12A');
  assert.equal(fitted.status, 200);
  assert.deepEqual((await w.store.get(occupancyPath(fresh.id))).occupied, ['12A']);
  // Automatic cancellation is also a writer; use the same capability passed by the real minute.
  w.now = Date.parse('2027-01-12T14:00:00Z');
  await settleSchedule({ store: withCabinOccupancy(w.store, true), now: w.now, observed: true });
  assert.equal(w.scheduled(fresh.id).status, 'cancelled');
  assert.deepEqual((await w.store.get(occupancyPath(fresh.id))).occupied, []);
  console.log(
    'PASS: private occupancy shadow off, explicit backfill, purchase/race/replay/failure, cancellation, replacement, uncertainty and automatic settlement',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
