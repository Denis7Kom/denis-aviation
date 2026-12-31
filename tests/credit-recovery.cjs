const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const { CREDITS_PATH } = await import('../booking-service/tracker.js');
  const { creditNextTickets, reconcileTicket } = await import('../booking-service/account.js');
  const world = await bookingWorld();
  const at = (date) => Date.parse(date + ':00Z');
  const planned = async (w) => {
    const flight = await w.publish();
    const booked = await w.buy('anna', flight.id, '12A');
    assert.equal(booked.status, 200);
    assert.equal(typeof booked.data.reference, 'string');
    const flown = crypto.randomUUID();
    const schedule = w.rows.get('flightSchedule/current');
    schedule.flights[0].flight = flown;
    w.rows.set('flightSchedule/current', schedule);
    return { flight, flown, reference: booked.data.reference };
  };
  const failCredits = (w) => {
    w.store.beforeCommit = async (writes) => {
      if (writes.some(({ path }) => path.includes('reservationUsers/anna/journeys/')))
        throw new Error('temporary synthetic failure');
    };
  };
  const complete = (w, id) =>
    w.admin('end', { id, status: 'completed', blockOnAt: at('2027-01-10T16:30') });

  // Manual completion gives hours immediately when possible, but a long outage never drops a job.
  const w = world();
  const { flight, flown, reference } = await planned(w);
  failCredits(w);
  assert.equal((await complete(w, flight.id)).status, 200);
  for (let i = 0; i < 10; i++) await w.minute();
  assert.equal(w.rows.get(CREDITS_PATH).flight, flown, 'exhausted credit remains recoverable');
  assert.equal((await w.admin('remove', { id: flight.id })).data.error, 'crediting');
  // Another flight can be credited while the first one is delayed.
  const another = await w.publish({ date: '2027-01-09' });
  assert.equal((await w.buy('marco', another.id, '12A')).status, 200);
  assert.equal(
    (
      await w.admin('end', {
        id: another.id,
        status: 'completed',
        blockOnAt: at('2027-01-09T16:30'),
      })
    ).status,
    200,
  );
  await w.minute();
  assert.equal(w.rows.get(CREDITS_PATH).flight, another.id);
  await w.minute();
  assert.equal(w.rows.get(CREDITS_PATH).flight, flown);
  assert.equal((await w.call('/account', 'marco')).data.journeys.length, 1);
  w.store.beforeCommit = null;
  await w.minute(12);
  assert.equal((await w.call('/account', 'anna')).data.journeys.length, 1);
  assert.equal((await w.admin('remove', { id: flight.id })).status, 200);
  assert.equal(await reconcileTicket(w.store, 'anna', reference, w.now), false);
  assert.equal(w.rows.get('reservationFlights/' + flight.id).completedFlight, flown);
  assert.equal(w.rows.get('reservationUsers/anna/journeys/' + flown).durationMs, 150 * 60_000);
  const reversed = await w.call('/admin/review', 'owner', {
    reference,
    action: 'reverse',
    reason: 'Synthetic review of archived flight',
  });
  assert.equal(reversed.status, 200);
  assert.equal(w.rows.get('reservationUsers/anna/journeys/' + flown).status, 'reversed');
  assert.equal(await reconcileTicket(w.store, 'anna', reference, w.now), false);
  assert.equal(w.rows.get('reservationUsers/anna/journeys/' + flown).status, 'reversed');

  // A pre-upgrade queue may already have discarded a failed job. Removal itself repairs that
  // queue and preserves the planner entry until every eligible passenger is accounted for.
  const legacy = world();
  const old = await planned(legacy);
  failCredits(legacy);
  assert.equal((await complete(legacy, old.flight.id)).status, 200);
  legacy.rows.set(CREDITS_PATH, {
    ...legacy.rows.get(CREDITS_PATH),
    flight: '',
    after: '',
    attempts: 0,
    next: [],
  });
  assert.equal((await legacy.admin('remove', { id: old.flight.id })).data.error, 'crediting');
  assert.equal(legacy.scheduled(old.flight.id).status, 'completed');
  assert.equal(legacy.rows.get(CREDITS_PATH).flight, old.flown);
  legacy.store.beforeCommit = null;
  assert.equal(await creditNextTickets(legacy.store, 3, legacy.now), 1);
  assert.equal((await legacy.admin('remove', { id: old.flight.id })).status, 200);
  assert.equal(legacy.rows.get('reservationFlights/' + old.flight.id).completedFlight, old.flown);
  console.log('PASS: durable credit recovery, fair queue, legacy retry and archived identity');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
