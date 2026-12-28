const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-ECO-01 and 02: the virtual economy of the owner (DA-FR-226 to 228).
(async () => {
  const world = await bookingWorld();
  const { flightMoney } = await import('../booking-service/economy.js');
  const { quoteFare, routeKm } = await import('../booking-service/fare.js');
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const HOUR = 3600_000;
  const rates = { load: 50, litres: 4, fuelPrice: 1, seatHour: 10, airport: 20 };
  const flight = {
    ...{ id: 'a', departure: 'LIRN', arrival: 'EGLL', aircraft: 'A321' },
    ...{ offAt: 100 * HOUR, onAt: 103 * HOUR, plannedMinutes: 160 },
  };

  // TCS-ECO-01: against the fares that a passenger sees, seat by seat.
  const seats = resolveCabinLayout('A321').sections.flatMap(({ rows }) =>
    rows.flatMap(({ blocks }) => blocks.flat()),
  );
  const fares = (minutes) =>
    seats.reduce((sum, seat) => sum + quoteFare('LIRN', 'EGLL', seat, minutes).fareCents, 0) / 100;
  const km = routeKm('LIRN', 'EGLL');
  const money = flightMoney(flight, rates);
  const near = (value, wanted) => assert.ok(Math.abs(value - wanted) / wanted < 0.001, `${value}`);
  near(money.revenue, fares(160) / 2);
  near(money.fuel, seats.length * km * 0.04);
  assert.equal(money.crew, seats.length * 3 * 10);
  assert.equal(money.passengers, Math.round(seats.length / 2));
  assert.equal(money.airports, money.passengers * 20);
  const estimated = Math.round((km / 830 + 0.5) * 60);
  const unplanned = flightMoney({ ...flight, plannedMinutes: 0, offAt: 0 }, rates);
  near(unplanned.revenue, fares(estimated) / 2);
  near(unplanned.crew, (seats.length * estimated) / 6);
  assert.equal(flightMoney({ ...flight, aircraft: 'CONC' }, rates), null);
  assert.equal(flightMoney({ ...flight, arrival: 'LIRN' }, rates), null);

  // TCS-ECO-02.
  const w = world();
  const call = (user, input) => w.call('/admin/economy', user, input);
  const empty = await call('owner');
  assert.deepEqual(empty.data, {
    rates: { load: 83, litres: 3, fuelPrice: 0.7, seatHour: 25, airport: 25 },
    ...{ flights: [], uncounted: 0 },
  });
  assert.equal((await call('anna')).status, 403);
  assert.equal((await call()).status, 401);
  w.rows.set('flightLog/current', { flights: [flight, { ...flight, id: 'b', aircraft: 'CONC' }] });
  const read = (await call('owner')).data;
  assert.deepEqual([read.flights.length, read.uncounted], [1, 1]);
  const input = { load: '50', litres: '4', fuelPrice: '1,0', seatHour: '10', airport: '20' };
  assert.equal((await call('anna', input)).status, 403);
  const saved = await call('owner', input);
  assert.deepEqual(saved.data.rates, rates);
  assert.deepEqual(saved.data.flights, [money]);
  for (const [name, value] of [
    ['load', '0'],
    ['load', '101'],
    ['litres', ''],
    ['fuelPrice', '50'],
    ['seatHour', '-1'],
    ['airport', '1e2'],
  ]) {
    const refused = await call('owner', { ...input, [name]: value });
    assert.deepEqual([refused.status, refused.data.error], [400, 'rate-' + name]);
  }
  assert.deepEqual((await call('owner')).data.rates, rates);
  assert.ok([...w.rows.values()].some(({ action }) => action === 'economy-rates'));
  console.log('PASS: the virtual economy of the owner.');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
