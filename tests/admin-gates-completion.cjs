const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const { gateTarget } = await import('../src/flight-lifecycle/gate-target.js');
  const { CREDITS_PATH } = await import('../booking-service/tracker.js');
  const { manualArrivalWindow } = await import('../src/flight-lifecycle/manual-arrival.js');
  const world = await bookingWorld();
  const at = (value) => Date.parse(value + ':00Z');
  const w = world();
  const first = await w.publish();
  const next = await w.publish({ date: '2027-01-11', departure: 'EGLL', arrival: 'LIRN' });
  await w.buy('anna', first.id, '12A');
  const old = { id: 'old', status: 'closed', departure: 'UUEE', arrival: 'LIRF' };
  w.rows.set('liveFlight/current', old);
  const flights = [w.scheduled(next.id), w.scheduled(first.id)];
  assert.equal(gateTarget(old, flights, w.now).flight.id, first.id);
  assert.equal(gateTarget({ ...old, status: 'completed' }, flights, w.now).flight.id, first.id);
  assert.equal(
    gateTarget({ ...old, status: 'active', telemetryTime: w.now }, flights, w.now).flight.id,
    'old',
  );
  assert.equal(
    gateTarget({ ...old, status: 'active', telemetryTime: w.now - 11 * 60_000 }, flights, w.now)
      .flight.id,
    first.id,
  );
  assert.equal(gateTarget(old, [], w.now).flight, null);

  const assignment = {
    action: 'gates',
    id: first.id,
    departure: 'LIRN',
    arrival: 'EGLL',
    departureGate: 'A12',
    plannedArrivalGate: 'B6',
  };
  const path = 'liveFlightGates/' + first.id;
  assert.equal((await w.call('/admin/schedule', 'anna', assignment)).status, 403);
  w.rows.set('staff/current', { people: [{ uid: 'planner', rights: ['schedule'] }] });
  assert.equal((await w.call('/admin/schedule', 'planner', assignment)).status, 403);
  assert.equal((await w.admin('gates', { ...assignment, id: next.id })).status, 400);
  assert.equal((await w.admin('gates', { ...assignment, departure: 'KJFK' })).status, 400);
  assert.equal((await w.admin('gates', { ...assignment, departureGate: '!' })).status, 400);
  assert.equal((await w.admin('gates', assignment)).status, 200);
  assert.equal((await w.admin('gates', { ...assignment, departureGate: 'A14' })).status, 200);
  const gates = w.rows.get(path);
  assert.equal(gates.departureGate, 'A14');
  assert.equal(gates.revision, 2);
  assert.deepEqual(w.rows.get('liveFlight/current'), old);
  assert.equal(w.rows.get(path + '/audit/' + gates.event).actor, 'owner');
  assert.equal(w.rows.get(path + '/audit/' + gates.event).previous.departureGate, 'A12');

  // Without an explicit arrival a future flight cannot produce negative hours.
  assert.equal((await w.admin('end', { id: first.id, status: 'completed' })).data.error, 'arrival');
  assert.equal(w.rows.has('flightHistory/' + first.id), false);
  assert.equal(w.scheduled(first.id).status, 'published');

  // No VATSIM connection, no history: the owner confirms the flight and planned time is used.
  w.now = at('2027-01-10T16:30');
  assert.equal((await w.admin('end', { id: first.id, status: 'completed' })).status, 200);
  const record = w.rows.get('flightHistory/' + first.id);
  assert.equal(record.blockOffAt, at('2027-01-10T14:00'));
  assert.equal(record.blockOnAt, w.now);
  assert.equal(record.manualCompletion.start, 'planned');
  assert.equal(w.scheduled(first.id).flight, first.id);
  assert.deepEqual(w.rows.get('liveFlight/current'), old);
  assert.equal(
    gateTarget(old, [w.scheduled(first.id), w.scheduled(next.id)], w.now).flight.id,
    next.id,
  );
  assert.equal((await w.admin('end', { id: first.id, status: 'completed' })).data.error, 'closed');
  await w.minute(3);
  assert.deepEqual(
    (await w.call('/account', 'anna')).data.journeys.map(({ durationMs }) => durationMs),
    [150 * 60_000],
  );
  assert.equal(w.rows.get(CREDITS_PATH).known.filter((id) => id === first.id).length, 1);
  assert.equal((await w.call('/availability?flight=' + first.id)).status, 409);

  // A historical overnight flight takes its actual UTC arrival, even when completed another day.
  const historical = world();
  const past = await historical.publish({ time: '23:50' });
  const off = at('2027-01-10T23:50');
  historical.now = at('2027-01-13T10:00');
  assert.deepEqual(manualArrivalWindow(off + 20_000, historical.now), {
    min: at('2027-01-10T23:51'),
    max: at('2027-01-11T23:50'),
    required: true,
    suggested: null,
  });
  assert.equal(manualArrivalWindow(off, at('2027-01-11T00:06')).required, false);
  const future = manualArrivalWindow(
    at('2026-12-31T16:00'),
    at('2026-12-31T11:06'),
    at('2026-12-31T18:00'),
  );
  assert.equal(future.required, true);
  assert.equal(future.suggested, at('2026-12-31T18:00'));
  const suggested = at('2027-01-11T02:10');
  assert.equal(manualArrivalWindow(off, historical.now, suggested).suggested, suggested);
  assert.equal(manualArrivalWindow(off, at('2027-01-11T00:06'), suggested).suggested, suggested);
  const finish = { id: past.id, status: 'completed' };
  assert.equal((await historical.admin('end', finish)).data.error, 'arrival');
  const arrival = at('2027-01-11T02:05');
  assert.equal((await historical.admin('end', { ...finish, blockOnAt: arrival })).status, 200);
  assert.equal(historical.rows.get('flightHistory/' + past.id).blockOnAt, arrival);

  // Close and credit a future flight now, using the recorded arrival to calculate hours.
  const advance = world();
  const futureFlight = await advance.publish();
  const earlier = await advance.publish({ date: '2027-01-09' });
  await advance.buy('anna', futureFlight.id, '12A');
  await advance.buy('marco', earlier.id, '12A');
  const due = at('2027-01-10T16:30');
  const earlyEnd = { id: futureFlight.id, status: 'completed', blockOnAt: due };
  assert.equal((await advance.admin('end', earlyEnd)).status, 200);
  assert.equal(advance.scheduled(futureFlight.id).status, 'completed');
  assert.ok(advance.now < due);
  const credited = (await advance.call('/account', 'anna')).data.journeys;
  assert.equal(credited.length, 1);
  assert.equal(credited[0].blockOnAt, due);
  assert.equal(credited[0].durationMs, 150 * 60_000);
  assert.equal((await advance.call('/account/reconcile', 'anna', {})).data.credits, 0);
  assert.equal((await advance.call('/availability?flight=' + futureFlight.id)).status, 409);
  advance.now = at('2027-01-09T16:00');
  assert.equal((await advance.admin('end', { id: earlier.id, status: 'completed' })).status, 200);
  await advance.minute(3);
  assert.equal((await advance.call('/account', 'marco')).data.journeys.length, 1);
  assert.equal((await advance.call('/account', 'anna')).data.journeys.length, 1);
  advance.now = due - 60_000;
  await advance.minute();
  assert.equal((await advance.call('/account', 'anna')).data.journeys[0].blockOnAt, due);
  assert.equal((await advance.call('/account/reconcile', 'anna', {})).data.credits, 0);

  // The same path works for the draft and scheduled states without tickets.
  for (const status of ['draft', 'scheduled']) {
    const x = world();
    const flight = await x.publish({ status });
    x.now = at('2027-01-10T15:00');
    assert.equal((await x.admin('end', { id: flight.id, status: 'completed' })).status, 200);
    assert.equal(x.scheduled(flight.id).status, 'completed');
  }
  console.log(
    'PASS: upcoming gates, owner-only audited save, actual/planned completion, terminal states and one credit',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
