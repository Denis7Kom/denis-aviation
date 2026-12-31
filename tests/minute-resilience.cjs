const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const { runBookingMinute } = await import('../booking-service/worker.js');
  const { CREDITS_PATH } = await import('../booking-service/tracker.js');
  const calls = [];
  const fail = (stage) => new Error('injected private detail: ' + stage);
  const feed = { pilots: [], prefiles: [] };
  const now = Date.parse('2027-01-08T10:00:00Z');
  const fixtures = (broken) => ({
    read: async () => {
      calls.push('feed');
      if (broken === 'feed') throw fail('feed');
      return feed;
    },
    track: async () => {
      calls.push('track');
      if (broken === 'track') throw fail('track');
      return 'changed';
    },
    schedule: async ({ observed }) => {
      calls.push('schedule:' + observed);
      if (broken === 'schedule') throw fail('schedule');
    },
    credit: async () => {
      calls.push('credit');
      if (broken === 'credit') throw fail('credit');
    },
    fleet: async ({ source }) => {
      calls.push('fleet:' + Boolean(source));
      if (broken === 'fleet') throw fail('fleet');
    },
    log: async () => {
      calls.push('log');
      if (broken === 'log') throw fail('log');
    },
    rank: async () => {
      calls.push('ranking');
      if (broken === 'ranking') throw fail('ranking');
    },
    record: async () => {
      calls.push('record');
      if (broken === 'record') throw fail('record');
    },
  });
  async function check(broken, expected) {
    calls.length = 0;
    if (broken)
      await assert.rejects(runBookingMinute({}, now, fixtures(broken)), (error) => {
        assert.equal(error.message, 'Booking minute failed: ' + broken);
        return true;
      });
    else await runBookingMinute({}, now, fixtures());
    assert.deepEqual(calls, expected, broken || 'normal ordering');
  }
  await check(null, [
    'feed',
    'track',
    'schedule:true',
    'credit',
    'fleet:true',
    'log',
    'record',
    'ranking',
  ]);
  await check('feed', ['feed', 'schedule:false', 'credit', 'fleet:false', 'log', 'ranking']);
  await check('track', [
    'feed',
    'track',
    'schedule:false',
    'credit',
    'fleet:false',
    'log',
    'ranking',
  ]);
  await check('schedule', ['feed', 'track', 'schedule:true', 'fleet:false', 'record', 'ranking']);
  await check('credit', [
    'feed',
    'track',
    'schedule:true',
    'credit',
    'fleet:true',
    'log',
    'record',
    'ranking',
  ]);
  await check('fleet', [
    'feed',
    'track',
    'schedule:true',
    'credit',
    'fleet:true',
    'record',
    'ranking',
  ]);
  await check('log', [
    'feed',
    'track',
    'schedule:true',
    'credit',
    'fleet:true',
    'log',
    'record',
    'ranking',
  ]);
  await check('record', [
    'feed',
    'track',
    'schedule:true',
    'credit',
    'fleet:true',
    'log',
    'record',
    'ranking',
  ]);

  await check('ranking', [
    'feed',
    'track',
    'schedule:true',
    'credit',
    'fleet:true',
    'log',
    'record',
    'ranking',
  ]);

  // Real booking-world operations: a queued manual credit succeeds without VATSIM, but an overdue
  // published flight is not cancelled based on an unavailable feed.
  const world = await bookingWorld();
  const w = world();
  const completed = await w.publish();
  const upcoming = await w.publish({ date: '2027-01-11' });
  assert.equal((await w.buy('anna', completed.id, '12A')).status, 200);
  w.store.beforeCommit = async (writes) => {
    if (writes.some(({ path }) => path.includes('/journeys/'))) throw fail('credit');
  };
  assert.equal(
    (
      await w.admin('end', {
        id: completed.id,
        status: 'completed',
        blockOnAt: Date.parse('2027-01-10T16:30:00Z'),
      })
    ).status,
    200,
  );
  assert.equal(w.rows.get(CREDITS_PATH).flight, completed.id);
  w.store.beforeCommit = null;
  w.now = Date.parse('2027-01-11T18:00:00Z');
  await assert.rejects(
    runBookingMinute(w.store, w.now, {
      read: async () => {
        throw fail('feed');
      },
    }),
    /Booking minute failed: feed/,
  );
  assert.equal((await w.call('/account', 'anna')).data.journeys.length, 1);
  assert.equal(w.scheduled(upcoming.id).status, 'published');
  assert.equal(
    w.rows.get('flightLog/current').flights.filter((f) => f.id === completed.id).length,
    1,
  );
  console.log(
    'PASS: independent minute jobs, dependency guards and credit recovery without VATSIM',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
