const assert = require('node:assert/strict');

(async () => {
  const { OWNER_CID, observeNetwork, learnAirports, distanceTo } =
    await import('../src/live-flight/state.js');
  const {
    plannedDeparture,
    resolvePlan,
    trackPlan,
    estimatedArrival,
    actualArrival,
    delayMinutes,
  } = await import('../src/live-flight/eta.js');
  const { airports } = await import('../src/data/airports.js');
  const origin = airports.find(([code]) => code === 'UUEE');
  const destination = airports.find(([code]) => code === 'LIRF');
  const at = (text) => Date.parse(text);
  const iso = (time) => new Date(time).toISOString();
  const observe = (plan, when, position = origin, extra = {}) =>
    observeNetwork(
      {
        general: { update_timestamp: iso(when) },
        pilots: [
          {
            cid: OWNER_CID,
            callsign: 'TEST72',
            last_updated: iso(when),
            logon_time: iso(at('2026-12-20T23:00:00Z')),
            latitude: position[6],
            longitude: position[7],
            altitude: 700,
            groundspeed: 0,
            heading: 120,
            flight_plan: {
              departure: 'UUEE',
              arrival: 'LIRF',
              aircraft_short: 'B77W',
              route: 'TEST1',
              ...plan,
            },
            ...extra,
          },
        ],
      },
      OWNER_CID,
      when,
    ).data;

  // Frame A: normal plan, planned departure before the observation.
  const seen = at('2026-12-20T23:40:00Z');
  const a = observe({ deptime: '2330', enroute_time: '0450' }, seen);
  assert.equal(a.filedDeparture, 23 * 60 + 30);
  assert.equal(a.filedDuration, 290);
  const planA = resolvePlan(a, seen);
  assert.equal(iso(planA.departure), '2026-12-20T23:30:00.000Z');
  assert.equal(iso(planA.arrival), '2026-12-21T04:20:00.000Z');

  // Frame B: departure after midnight on the next day, and the reverse.
  const late = at('2026-12-20T23:55:00Z');
  assert.equal(iso(plannedDeparture(10, late)), '2026-12-21T00:10:00.000Z');
  assert.equal(
    iso(plannedDeparture(23 * 60 + 50, at('2026-12-21T00:05:00Z'))),
    '2026-12-20T23:50:00.000Z',
  );
  assert.equal(
    plannedDeparture(12 * 60, at('2026-12-21T00:00:00Z')),
    null,
    'exactly 12 hours is ambiguous',
  );

  // Frame C: missing or invalid fields never produce timestamps.
  for (const plan of [
    { deptime: '2400', enroute_time: '0450' },
    { deptime: '9999', enroute_time: '0450' },
    { deptime: '2330', enroute_time: '' },
    { deptime: '2330', enroute_time: '0000' },
    { deptime: '2330' },
    { enroute_time: '0450' },
    null,
  ]) {
    const data = observe(plan, seen);
    assert.equal(resolvePlan(data, seen), null, JSON.stringify(plan));
  }

  // Baseline: the first plan is kept; a revision changes only the current plan.
  let state = trackPlan(null, a, seen);
  const first = state.first;
  const later = at('2026-12-21T03:00:00Z');
  state = trackPlan(state, observe({ deptime: '2330', enroute_time: '0450' }, later), later);
  assert.deepEqual(state.first, first, 'a plan is not re-dated as time passes');
  assert.deepEqual(state.current, first);
  const revised = observe({ deptime: '2345', enroute_time: '0450' }, later);
  state = trackPlan(state, revised, later);
  assert.deepEqual(state.first, first, 'revision keeps the first plan as baseline');
  assert.equal(iso(state.current.departure), '2026-12-20T23:45:00.000Z');
  const other = observe({ deptime: '0100', enroute_time: '0200' }, later, origin, {
    callsign: 'TEST73',
  });
  assert.notDeepEqual(
    trackPlan(state, other, later).first,
    first,
    'a new session starts a new baseline',
  );
  assert.equal(trackPlan(null, observe(null, seen), seen).first, null);

  // Estimate: airborne with usable speed and distance only.
  const airborne = observe(
    { deptime: '2330', enroute_time: '0450' },
    at('2026-12-21T02:00:00Z'),
    {
      5: 0,
      6: destination[6] + 600 / 60,
      7: destination[7],
    },
    { groundspeed: 300 },
  );
  const estimate = estimatedArrival(airborne, 'cruise', at('2026-12-21T02:00:00Z'));
  assert(Math.abs(estimate - at('2026-12-21T04:00:00Z')) < 5 * 60_000, iso(estimate));
  assert.equal(estimatedArrival(airborne, 'gate', at('2026-12-21T02:00:00Z')), null);
  assert.equal(estimatedArrival({ ...airborne, speed: 40 }, 'cruise', 0), null);
  assert.equal(estimatedArrival({ ...airborne, speed: null }, 'cruise', 0), null);
  assert.equal(estimatedArrival({ ...airborne, arrival: null }, 'cruise', 0), null);
  assert.equal(estimatedArrival({ ...airborne, latitude: null }, 'cruise', 0), null);

  // Real landings of the network: the estimate is compared with the time of the landing.
  const { flights } = require('./fixtures/vatsim-landings.json');
  assert(flights.length >= 30);
  const errors = { estimate: [], division: [] };
  flights.forEach((landing, index) => {
    const arrival = 'X' + String(index).padStart(3, '0');
    learnAirports({ [arrival]: landing.runway });
    for (const [latitude, longitude, altitude, speed, phase, left] of landing.points) {
      const { cruiseSpeed, cruiseAltitude } = landing;
      const data = { arrival, latitude, longitude, altitude, speed, cruiseSpeed, cruiseAltitude };
      errors.estimate.push(estimatedArrival(data, phase, 0) / 60_000 - left);
      errors.division.push((distanceTo(arrival, data) / speed) * 60 - left);
    }
  });
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const size = (values) => mean(values.map(Math.abs));
  const error = size(errors.estimate);
  assert(error < 5, `mean error ${error} min`);
  assert(error < 0.6 * size(errors.division), `${error} against ${size(errors.division)} min`);
  assert(Math.abs(mean(errors.estimate)) < 2, `bias ${mean(errors.estimate)} min`);

  // Climb: the planned cruise speed counts; a short flight and a bare plan still give a time.
  assert.deepEqual([a.cruiseSpeed, a.cruiseAltitude], [null, null]);
  const filed = (tas, level) => observe({ cruise_tas: tas, altitude: level }, seen);
  assert.deepEqual(
    [filed('450', '35000').cruiseSpeed, filed('450', '35000').cruiseAltitude],
    [450, 35_000],
  );
  assert.equal(filed('450', 'FL350').cruiseAltitude, 35_000);
  assert.equal(filed('450', '350').cruiseAltitude, 35_000);
  assert.deepEqual([filed('', 'VFR').cruiseSpeed, filed('', 'VFR').cruiseAltitude], [null, null]);
  const climbing = { ...airborne, altitude: 10_000, cruiseSpeed: 450, cruiseAltitude: 35_000 };
  const planned = estimatedArrival(climbing, 'climb', 0);
  const bare = estimatedArrival({ ...climbing, cruiseSpeed: null }, 'climb', 0);
  assert(planned < bare - 20 * 60_000, 'the climb counts on the planned speed');
  const short = { ...climbing, latitude: destination[6] + 1 };
  const minutes = estimatedArrival(short, 'climb', 0) / 60_000;
  assert(minutes > 8 && minutes < 30, `short flight ${minutes} min`);

  // Actual arrival: completed parked flight of the same session, block-on only.
  const blockOn = at('2026-12-21T04:31:00Z');
  const done = {
    status: 'completed',
    phase: 'parked',
    callsign: 'TEST72',
    logon: a.logon,
    blockOnAt: blockOn,
  };
  assert.equal(actualArrival(done, a), blockOn);
  assert.equal(actualArrival({ ...done, status: 'active' }, a), null);
  assert.equal(actualArrival({ ...done, phase: 'taxiIn' }, a), null);
  assert.equal(actualArrival({ ...done, logon: a.logon + 1 }, a), null);
  assert.equal(actualArrival({ ...done, blockOnAt: 0 }, a), null);
  assert.equal(actualArrival(null, a), null);
  assert.equal(delayMinutes(first.arrival, blockOn), 11);
  assert.equal(delayMinutes(first.arrival, first.arrival - 5 * 60_000), -5);
  assert.equal(delayMinutes(null, blockOn), null);
  assert.equal(delayMinutes(first.arrival, null), null);
  console.log(
    'PASS: planned, estimated and actual arrival, rollover, invalid plans, baseline and delay',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
