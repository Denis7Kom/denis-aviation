const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-CON-01, 02 and the service part of 04: chains and transfers (DA-FR-216 to 219).
(async () => {
  const world = await bookingWorld();
  const { arrivesAt, journeys, transfer } = await import('../booking-service/connections.js');
  const MINUTE = 60_000;

  // TCS-CON-01. The first flight arrives at minute 170 by its plan.
  const first = { id: 'a', departsAt: 0, departure: 'LIRN', arrival: 'EGLL', blockMinutes: 170 };
  const next = (minutes, input) => ({
    ...{ id: 'b', departsAt: (170 + minutes) * MINUTE, departure: 'EGLL', arrival: 'EHAM' },
    ...input,
  });
  assert.equal(transfer(first, next(59)), null);
  assert.equal(transfer(first, next(60)), 60);
  assert.equal(transfer(first, next(24 * 60)), 24 * 60);
  assert.equal(transfer(first, next(24 * 60 + 1)), null);
  assert.equal(transfer(first, next(90, { departure: 'EGKK' })), null);
  const { blockMinutes: _, ...bare } = first;
  assert.ok(arrivesAt(bare) > 100 * MINUTE && arrivesAt(bare) < 200 * MINUTE, 'an estimate');
  assert.deepEqual(journeys([first, next(60, { arrival: 'LIRN' })]), [], 'no way back');
  const leg = (id, hour, departure, arrival) => ({
    ...{ id, departsAt: hour * 60 * MINUTE, departure, arrival, blockMinutes: 60 },
  });
  const row = [
    leg('a', 0, 'LIRN', 'LIRF'),
    leg('b', 3, 'LIRF', 'EGLL'),
    leg('c', 6, 'EGLL', 'EHAM'),
    leg('d', 9, 'EHAM', 'EDDF'),
  ];
  assert.deepEqual(
    journeys(row).map(({ flights }) => flights.join('')),
    ['ab', 'abc', 'bc', 'bcd', 'cd'],
  );
  assert.deepEqual(journeys(row)[1].transfers, [120, 120]);

  // The public schedule: only flights on sale make a journey.
  const w = world();
  const london = await w.publish();
  const york = {
    ...{ date: '2027-01-10', time: '19:00', departure: 'EGLL', arrival: 'KJFK', aircraft: 'B77W' },
  };
  const boston = await w.publish({ ...york, status: 'draft' });
  const shown = async () => {
    w.now += 31_000;
    return (await w.call('/schedule')).data.journeys;
  };
  assert.deepEqual(await shown(), []);
  const far = await w.publish({ ...boston, status: 'published' });
  const [journey] = await shown();
  assert.deepEqual(journey.flights, [london.id, far.id]);
  assert.ok(journey.transfers[0] >= 60);
  const planned = (await w.call('/admin/schedule', 'owner')).data.flights;
  assert.ok(planned[0].arrivesAt > planned[0].departsAt, 'the planner knows the arrival');

  // TCS-CON-02.
  assert.equal((await w.buy('anna', london.id, '12A')).status, 200);
  assert.equal((await w.tickets('anna'))[0].transfer, undefined);
  assert.equal((await w.buy('anna', far.id, '30C')).status, 200);
  assert.equal((await w.buy('boris', far.id, '31C')).status, 200);
  const ticket = async (user, id) => (await w.tickets(user)).find((item) => item.id === id);
  assert.deepEqual((await ticket('anna', far.id)).transfer, {
    airport: 'EGLL',
    minutes: journey.transfers[0],
  });
  assert.equal((await ticket('anna', london.id)).transfer, undefined);
  assert.equal((await ticket('boris', far.id)).transfer, undefined);
  const moved = await w.admin('save', { ...london, time: '16:20', confirmed: 1 });
  assert.deepEqual(moved.data.lost, { departure: 'EGLL', arrival: 'KJFK' });
  assert.equal(moved.data.overlap, false);
  assert.deepEqual(await shown(), []);
  assert.equal((await ticket('anna', far.id)).transfer, undefined);
  const back = await w.admin('save', { ...london, confirmed: 1 });
  assert.equal(back.data.lost, undefined);
  const { reference } = await ticket('anna', london.id);
  assert.equal((await w.call('/admin/ticket/cancel', 'owner', { reference })).status, 200);
  assert.equal((await ticket('anna', far.id)).transfer, undefined);
  console.log('PASS: chains of flights and transfers.');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
