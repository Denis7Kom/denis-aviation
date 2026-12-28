const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-LOG-01 to 04: the flight log and its statistics (DA-FR-209 to 212).
(async () => {
  const world = await bookingWorld();
  const { nightTime, isNight, nauticalMiles } = await import('../booking-service/night.js');
  const { summary, groupBy } = await import('../src/flight-log/statistics.js');
  const { airportCountry } = await import('../src/data/icao-countries.js');
  const { airports } = require('../booking-service/airport-coordinates.json');
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const at = (value) => Date.parse(value + ':00Z');
  const logOf = async (w) => {
    w.now += MINUTE;
    return (await w.call('/log')).data.flights;
  };
  const rest = async (w) => {
    w.offline();
    w.logon = undefined;
    await w.minute(12);
  };

  // TCS-LOG-01: the first run takes the completed flights of the history.
  {
    const w = world();
    const record = (id, status, input = {}) =>
      w.rows.set('flightHistory/' + id, {
        ...{ id, status, callsign: 'SECRET1', departure: 'LIRN', arrival: 'EGLL' },
        ...{ aircraft: 'A321', timingReliable: true, collector: 'x' },
        ...{ blockOffAt: at('2026-12-01T10:00'), blockOnAt: at('2026-12-01T12:50') },
        ...input,
      });
    // TCS-LOG-05: the landing rate of the simulator, and a value that cannot be true.
    record('one', 'completed', { landingRate: 184 });
    record('two', 'completed', {
      landingRate: 9000,
      ...{ departure: 'EGLL', arrival: 'EHAM', timingReliable: false },
      ...{ blockOffAt: 0, blockOnAt: at('2026-12-02T12:00') },
    });
    record('three', 'closed');
    record('four', 'planned');
    await w.minute();
    const [last, first, ...others] = await logOf(w);
    assert.deepEqual(others, []);
    assert.deepEqual([first.id, last.id], ['one', 'two']);
    assert.deepEqual([last.offAt, last.nightMs], [0, 0], 'no times without evidence');
    assert.deepEqual([first.landingRate, last.landingRate], [184, 0]);
    assert.ok(first.distance > 860 && first.distance < 900, String(first.distance));
    assert.ok(!JSON.stringify([first, last]).includes('SECRET1'));

    // A published flight with a plan, three passengers and a cancelled ticket.
    const flight = await w.publish({ note: 'private' });
    for (const [uid, seat] of [
      ['anna', '10A'],
      ['marco', '10B'],
      ['ivan', '10C'],
      ['olga', '10D'],
    ]) {
      const { status, data } = await w.buy(uid, flight.id, seat);
      assert.ok(status < 300, JSON.stringify(data));
    }
    const [{ reference }] = await w.valid('olga');
    assert.equal((await w.call('/admin/ticket/cancel', 'owner', { reference })).status, 200);
    w.simbrief = async () => ({ departure: 'LIRN', arrival: 'EGLL', blockMinutes: 170 });
    await w.call('/admin/briefing', 'owner', { action: 'pilot', id: flight.id, pilot: '123456' });
    const plan = await w.call('/admin/briefing', 'owner', { action: 'plan', id: flight.id });
    assert.equal(plan.status, 200, JSON.stringify(plan.data));
    w.now = at('2027-01-10T14:02');
    await w.complete({ remarks: 'REG/EIDKO' });
    const [flown] = await logOf(w);
    const saved = w.rows.get('flightHistory/' + flight.id);
    assert.deepEqual(
      [flown.id, flown.registration, flown.passengers, flown.plannedMinutes, flown.plannedOffAt],
      [flight.id, 'EIDKO', 3, 170, at('2027-01-10T14:00')],
    );
    assert.deepEqual([flown.offAt, flown.onAt], [saved.blockOffAt, saved.blockOnAt]);
    assert.ok(!JSON.stringify(flown).match(/private|SECRET1|DKO321|anna/));

    const log = structuredClone(w.rows.get('flightLog/current'));
    const state = structuredClone(w.rows.get('flightLog/state'));
    await rest(w);
    assert.deepEqual(w.rows.get('flightLog/current'), log, 'once');
    assert.deepEqual(w.rows.get('flightLog/state'), state, 'an idle minute writes nothing');

    // TCS-LOG-02: a diverted flight counts to its real airport.
    await w.complete({}, 'EGKK');
    const [diverted] = await logOf(w);
    assert.equal(diverted.arrival, 'EGKK');
    assert.equal(diverted.distance, Math.round(nauticalMiles(airports.LIRN, airports.EGKK)));
    assert.deepEqual([diverted.plannedOffAt, diverted.registration], [0, '']);

    // TCS-LOG-04.
    const save = (input, user = 'owner') =>
      w.call('/admin/log', user, { id: diverted.id, ...input });
    assert.equal((await save({ landingRate: '184' }, 'anna')).status, 403);
    assert.equal((await w.call('/admin/log', undefined, { id: diverted.id })).status, 401);
    assert.equal((await w.call('/admin/log', 'anna')).status, 403);
    for (const landingRate of ['9000', '0', 'soft', '18.4', '3001'])
      assert.equal((await save({ landingRate })).data.error, 'landing', landingRate);
    assert.equal((await save({ id: 'nobody' })).data.error, 'notFound');
    assert.equal((await save({ airframe: 'NOBODY-A321' })).data.error, 'airframeType');
    const aircraft = { registration: 'EI-DKO', aircraft: 'A321', location: 'EGLL' };
    const extra = { addon: 'Fenix A321', simulator: 'MSFS 2024' };
    const fleet = await w.call('/admin/fleet', 'owner', {
      ...{ action: 'save', id: 'EIDKO-A321', ...aircraft, ...extra },
    });
    assert.equal(fleet.status, 200, JSON.stringify(fleet.data));
    const wrong = await w.call('/admin/fleet', 'owner', {
      ...{ action: 'save', id: 'EIDKO-A321', ...aircraft, simulator: 'Other' },
    });
    assert.equal(wrong.data.error, 'invalid');
    const done = await save({ landingRate: '-184', airframe: 'EIDKO-A321' });
    assert.equal(done.status, 200, JSON.stringify(done.data));
    const [completed, earlier] = await logOf(w);
    assert.deepEqual(
      [completed.landingRate, completed.registration, completed.addon, completed.simulator],
      [184, 'EI-DKO', 'Fenix A321', 'MSFS 2024'],
    );
    assert.equal(earlier.addon, 'Fenix A321', 'the add-on belongs to all flights of the aircraft');
    assert.equal((await save({ landingRate: '', airframe: '' })).data.flights[0].landingRate, 0);
  }
  {
    const w = world();
    await w.minute(3);
    assert.deepEqual(await logOf(w), []);
    // The start was missed: the flight is first seen in the air.
    w.fly([48, 5], 430, 34_000);
    await w.minute(2);
    w.fly('EGLL', 0, 80);
    await w.minute(8);
    const [missed, ...others] = await logOf(w);
    assert.deepEqual([missed.offAt, missed.nightMs, others.length], [0, 0, 0]);
    assert.ok(missed.distance > 0);
  }

  // TCS-LOG-02: night. In London on 10 January the civil dusk ends at about 16:50 UTC, and in
  // June the sun of Tromsø (ENTC) does not set.
  assert.ok(!isNight(airports.EGLL, at('2027-01-10T16:35')));
  assert.ok(isNight(airports.EGLL, at('2027-01-10T17:05')));
  assert.ok(isNight(airports.EGLL, at('2027-01-10T07:10')));
  assert.ok(!isNight(airports.EGLL, at('2027-01-10T07:40')));
  assert.ok(!isNight(airports.ENTC, at('2027-06-21T23:00')));
  const night = (from, to, start, hours) =>
    nightTime(airports[from], airports[to], at(start), at(start) + hours * HOUR);
  assert.equal(night('LIRN', 'EGLL', '2027-01-10T10:00', 3), 0);
  assert.equal(night('LIRN', 'EGLL', '2027-01-10T20:00', 3), 3 * HOUR);
  const dusk = night('LIRN', 'EGLL', '2027-01-10T14:10', 3);
  assert.ok(dusk > 0 && dusk < HOUR, String(dusk));

  // TCS-LOG-03: numbers counted by hand.
  const start = at('2027-01-10T14:00');
  const flight = (input) => ({
    ...{ departure: 'LIRN', arrival: 'EGLL', aircraft: 'A321', registration: '' },
    ...{ offAt: start, onAt: start + 3 * HOUR, plannedOffAt: 0, plannedMinutes: 0 },
    ...{ distance: 880, nightMs: 0, passengers: 0, landingRate: 0, simulator: '', addon: '' },
    ...input,
  });
  const list = [
    flight({
      ...{ plannedOffAt: start - 15 * MINUTE, plannedMinutes: 180, passengers: 3 },
      ...{ nightMs: HOUR, landingRate: 184, simulator: 'MSFS 2024', addon: 'Fenix A321' },
    }),
    flight({ plannedOffAt: start - 16 * MINUTE, plannedMinutes: 160, landingRate: 300 }),
    flight({ plannedOffAt: start, arrival: 'LIRF', distance: 100, passengers: 2 }),
    flight({ offAt: 0, aircraft: 'B77W', plannedOffAt: start }),
  ];
  assert.deepEqual(summary(list), {
    ...{ flights: 4, durationMs: 9 * HOUR, distance: 2740, passengers: 5 },
    night: { ms: HOUR, of: 9 * HOUR },
    departures: { onTime: 2, of: 3 },
    arrivals: { onTime: 1, of: 2 },
    block: { flights: 2, actualMs: 3 * HOUR, plannedMs: 170 * MINUTE },
    landing: { flights: 2, average: 242, softest: 184 },
  });
  const bare = summary([flight({ offAt: 0 })]);
  for (const name of ['night', 'departures', 'arrivals', 'block', 'landing'])
    assert.equal(bare[name], null, name);
  const rows = (name) => groupBy(list, name).map(({ key, flights }) => [key, flights]);
  assert.deepEqual(rows('aircraft'), [
    ['A321', 3],
    ['B77W', 1],
  ]);
  assert.deepEqual(rows('country'), [
    ['IT', 4],
    ['GB', 3],
  ]);
  assert.deepEqual(rows('airport'), [
    ['LIRN', 4],
    ['EGLL', 3],
    ['LIRF', 1],
  ]);
  assert.deepEqual(rows('route')[0], ['LIRN → EGLL', 3]);
  assert.deepEqual(rows('addon')[0], ['', 3]);
  assert.deepEqual(rows('simulator'), [
    ['VATSIM', 3],
    ['MSFS 2024 · VATSIM', 1],
  ]);
  const countries = { UUEE: 'RU', UTAA: 'TM', UTTT: 'UZ', KJFK: 'US', CYYZ: 'CA', RJFF: 'JP' };
  for (const [code, country] of Object.entries(countries))
    assert.equal(airportCountry(code), country, code);
  assert.deepEqual(
    Object.keys(airports).filter((code) => !airportCountry(code)),
    ['DMDM', 'GXUD'], // no such beginnings are assigned
  );
  console.log(
    'PASS: every completed flight is logged once, night, statistics and the entries of the owner',
  );
})();
