const assert = require('node:assert/strict');

// TCS-LIVE-08 / DA-TF-LIVE-08-A: the nearest planned flight from the owner's pre-filed plan.
(async () => {
  const { OWNER_CID, bookingState, observePrefile } = await import('../src/live-flight/state.js');
  const now = Date.parse('2026-12-22T20:05:00Z');
  const stamp = (value) => new Date(value).toISOString();
  const plan = (overrides = {}) => ({
    cid: OWNER_CID,
    name: 'Do not publish',
    callsign: 'IBE6251',
    flight_plan: {
      departure: 'LEMD',
      arrival: 'LIRF',
      aircraft_short: 'A320',
      deptime: '2315',
      enroute_time: '0215',
      remarks: 'RMK/TCAS SIMBRIEF DOF/261222 /V/',
      ...overrides,
    },
  });
  const feed = (prefiles, { pilots = [], time = now } = {}) => ({
    general: { update_timestamp: stamp(time) },
    pilots,
    prefiles,
  });
  const read = (entry, options, at = now) => observePrefile(feed([entry], options), OWNER_CID, at);

  const main = read(plan());
  assert.equal(main.callsign, 'IBE6251');
  assert.equal(main.departure, 'LEMD');
  assert.equal(main.arrival, 'LIRF');
  assert.equal(main.aircraft, 'A320');
  assert.equal(stamp(main.departsAt), '2026-12-22T23:15:00.000Z');
  assert.equal(stamp(main.arrivesAt), '2026-12-23T01:30:00.000Z');
  assert.equal((main.departsAt - now) / 60_000, 190);
  assert.equal(Object.hasOwn(main, 'name'), false);

  assert.ok(read(plan({ deptime: '1900', remarks: 'DOF/261222' })), '1 h 05 min ago is shown');
  assert.equal(read(plan({ deptime: '1800', remarks: 'DOF/261222' })), null);
  assert.equal(read(plan({ remarks: 'DOF/261223' })), null, '27 hours ahead');
  assert.ok(read(plan({ deptime: '1900', remarks: 'DOF/261223' })), 'less than 24 hours ahead');

  const undated = read(plan({ remarks: 'SIMBRIEF' }));
  assert.equal(stamp(undated.departsAt), '2026-12-22T23:15:00.000Z');
  const after = Date.parse('2026-12-22T23:50:00Z');
  const earlyMorning = read(plan({ deptime: '0030', remarks: '' }), { time: after }, after);
  assert.equal(stamp(earlyMorning.departsAt), '2026-12-23T00:30:00.000Z');

  assert.equal(read(plan({ arrival: 'XX' })), null);
  assert.equal(read(plan({ arrival: 'LEMD' })), null);
  assert.equal(read(plan({ deptime: '2560' })), null);
  assert.equal(read(plan({ remarks: 'DOF/261340' })), null);
  assert.equal(read({ ...plan(), cid: OWNER_CID + 1 }), null);
  assert.equal(read({ ...plan(), flight_plan: null }), null);
  assert.equal(read(plan(), { pilots: [{ cid: OWNER_CID }] }), null, 'a live flight wins');
  assert.equal(read(plan(), { time: now - 5 * 60_000 }), null, 'stale feed');
  assert.equal(
    observePrefile(feed([plan(), plan({ arrival: 'EGLL' })]), OWNER_CID, now),
    null,
    'two plans are ambiguous',
  );
  assert.equal(observePrefile({ general: feed([]).general, pilots: [] }, OWNER_CID, now), null);
  assert.equal(observePrefile(null, OWNER_CID, now), null);

  // TCS-HUB-01: the booking part appears only with a flight (#218).
  assert.equal(bookingState('unavailable', false, false, undefined), undefined, 'first load');
  assert.equal(bookingState('offline', false, false, 'live'), 'none');
  assert.equal(bookingState('offline', true, false, 'none'), 'planned');
  assert.equal(bookingState('live', false, true, 'planned'), 'open');
  assert.equal(bookingState('live', false, false, 'open'), 'live');
  assert.equal(bookingState('stale', false, false, 'open'), 'open', 'a short break keeps the form');
  // TCS-PLAN-04: the nearest published flight of the schedule within 24 hours.
  const { nextOfSchedule } = await import('../src/live-flight/sources.js');
  const entry = (hours, status = 'published') => ({
    departsAt: now + hours * 3600_000,
    departure: 'LIRN',
    arrival: 'EGLL',
    aircraft: 'A320',
    status,
  });
  const nearest = nextOfSchedule([entry(30), entry(20), entry(5), entry(2, 'cancelled')], now);
  assert.equal(nearest.departsAt, now + 5 * 3600_000);
  assert.equal(nearest.unfiled, true, 'no tickets before the plan is filed');
  assert.equal(nextOfSchedule([entry(24.1), entry(-3)], now), null);
  assert.ok(nextOfSchedule([entry(24)], now));
  assert.equal(nextOfSchedule(null, now), null);

  // Every type of the planner has a cabin, so the service accepts it (TCS-PLAN-01).
  const { aircraftTypes } = await import('../src/data/aircraft-types.js');
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  for (const type of Object.keys(aircraftTypes)) assert.ok(resolveCabinLayout(type), type);

  console.log('PASS: nearest planned flight from the pre-filed plan and from the schedule');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
