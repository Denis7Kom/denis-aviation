const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// Controlled provider delays prove overlap without depending on machine timing.
const gate = () => {
  let release;
  const promise = new Promise((resolve) => (release = resolve));
  return { promise, release };
};
const tick = () => new Promise(setImmediate);

(async () => {
  const world = await bookingWorld();
  const w = world();
  const flight = await w.publish();
  const emptyList = w.store.listDocuments;
  let exclusions = 0;
  w.store.listDocuments = async (path) => {
    if (path === 'topHidden') exclusions++;
    return emptyList(path);
  };
  const empty = await w.call('/availability?flight=' + flight.id);
  assert.deepEqual(empty.data.taken, []);
  assert.equal(exclusions, 0);
  w.store.listDocuments = emptyList;
  assert.equal((await w.buy('anna', flight.id, '10A')).status, 200);
  w.rows.set('topHidden/anna', { id: 'anna' });
  w.rows.set('bookingSettings/current', { discountPercent: 50, skyclubDiscountPercent: 25 });
  Object.assign(w.env, {
    SKYCLUB_V2_ACCRUAL: 'true',
    SKYCLUB_V2_SETTLEMENT: 'true',
    SKYCLUB_V2_REDEMPTION: 'true',
  });
  w.now += 3001; // expire the existing public availability cache
  const schedule = gate();
  const binding = gate();
  const bindingPath = 'reservationFlights/' + flight.id;
  const reads = [];
  const originalGet = w.store.get;
  const originalList = w.store.listDocuments;
  w.store.get = async (path) => {
    reads.push(path);
    if (path === 'flightSchedule/current') await schedule.promise;
    if (path === bindingPath) await binding.promise;
    return originalGet(path);
  };
  w.store.listDocuments = async (path) => {
    reads.push(path);
    return originalList(path);
  };
  const path = '/availability?flight=' + flight.id;
  const pending = w.call(path);
  try {
    await tick();
    assert.ok(reads.includes('flightSchedule/current'));
    assert.ok(reads.includes('liveFlight/current'));
    assert.ok(
      reads.includes('flightChecklists/current'),
      'release validation begins before timetable completes',
    );
    schedule.release();
    await tick();
    assert.ok(reads.includes(bindingPath));
    assert.ok(reads.includes('bookingSettings/current'), 'settings begin before binding resolves');
    assert.ok(!reads.includes('topHidden'), 'wait for candidates before checking visibility');
    assert.ok(
      !reads.some((value) => value.startsWith(bindingPath + '/seats')),
      'seat generation waits for binding',
    );
    binding.release();
    const available = await pending;
    assert.equal(available.status, 200);
    assert.equal(reads.filter((path) => path === 'topHidden').length, 1);
    assert.deepEqual(available.data.taken, ['10A']);
    assert.deepEqual(available.data.passengers, {}, 'hidden passenger still occupies the seat');
    assert.equal(available.data.discountPercent, 50);
    assert.equal(available.data.skyclubAdminDiscountPercent, 25);
    assert.ok(available.data.skyclubMinutes > 0);
    assert.equal(reads.filter((value) => value === 'flightSchedule/current').length, 1);
    assert.ok(reads.some((value) => value.startsWith(bindingPath + '/seats')));
    const count = reads.length;
    assert.deepEqual(await w.call(path), available, 'same three-second cached response');
    assert.equal(reads.length, count, 'cache hit does not add provider reads');
    const refused = await w.buy('bob', flight.id, '10A');
    assert.deepEqual(
      [refused.status, refused.data.error],
      [409, 'taken'],
      'occupied seat stays protected by server',
    );
  } finally {
    schedule.release();
    binding.release();
    w.store.get = originalGet;
    w.store.listDocuments = originalList;
  }
  console.log(
    'PASS: availability parallel read gates, one timetable read, hidden passenger, discounts and cache',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
