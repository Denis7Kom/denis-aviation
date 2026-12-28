const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-RPL-01 to 03: the record of a flight and its replay (DA-FR-222 to 224).
(async () => {
  const world = await bookingWorld();
  const { direction, events, gapAfter, moment, readTrack } = await import('../src/replay/track.js');
  const w = world();
  const tracks = () =>
    [...w.rows.keys()].filter((path) => /^flightTracks\/[a-f0-9-]{36}$/.test(path));
  const flight = await w.publish();
  for (const [user, seat] of [
    ['anna', '12A'],
    ['boris', '12B'],
  ])
    assert.equal((await w.buy(user, flight.id, seat)).status, 200);
  const [{ reference }] = await w.tickets('boris');
  await w.call('/admin/ticket/cancel', 'owner', { reference });

  // TCS-RPL-01.
  w.now = Date.parse('2027-01-10T13:50:00Z');
  await w.minute();
  w.fly('LIRN', 0, 200);
  await w.minute(3);
  assert.equal(tracks().length, 0, 'nothing at the stand');
  await w.complete();
  const path = 'flightTracks/' + flight.id;
  assert.deepEqual(tracks(), [path]);
  const record = w.rows.get(path);
  assert.equal(record.count, record.points.split(';').length);
  const times = record.points.split(';').map((point) => Number(point.split(',')[0]));
  assert.deepEqual(
    times,
    [...new Set(times)].sort((a, b) => a - b),
  );
  assert.equal(times[1] - times[0], 60);
  await w.minute(3);
  assert.deepEqual(w.rows.get(path), record, 'nothing after the end');
  assert.deepEqual(w.rows.get('flightTracks/index').flights, [flight.id]);

  // TCS-RPL-02.
  const read = (user, id = flight.id) => w.call('/replay?flight=' + id, user);
  const { data } = await read('anna');
  assert.deepEqual(data.points, record.points);
  assert.equal(data.collector, undefined);
  assert.equal((await read('owner')).status, 200);
  assert.equal((await read('boris')).status, 404);
  assert.equal((await read('clara')).status, 404);
  assert.equal((await read()).status, 401);
  assert.equal((await read('owner', 'index')).status, 404);
  assert.equal((await w.call('/account', 'anna')).data.journeys[0].replay, true);
  assert.equal((await w.call('/admin/log', 'owner')).data.flights[0].replay, true);
  assert.equal((await w.call('/log')).data.flights[0].replay, undefined);
  w.rows.set(path, { ...record, count: 9 });
  assert.equal((await read('owner')).status, 404);

  // TCS-RPL-03 on the flight above and on made records.
  const flown = readTrack(data);
  const names = (item) => events(item).map(({ name }) => name);
  assert.equal(names(flown)[0], 'offBlocks');
  assert.deepEqual(names(flown).slice(-2), ['landing', 'onBlocks']);
  const made = (...points) =>
    readTrack({ start: 0, points: points.map((point) => point.join()).join(';') });
  const full = made(
    [0, 0, 179000, 0, 10, 3],
    [60, 0, 179000, 0, 150, 4],
    [120, 0, 179500, 5000, 250, 5],
    [180, 0, -180000, 35000, 450, 6],
    [900, 0, -178000, 35000, 450, 6],
    [960, 0, -177000, 20000, 350, 7],
    [1020, 0, -176500, 0, 60, 10],
    [1080, 0, -176500, 0, 0, 10],
  );
  assert.deepEqual(events(full), [
    { name: 'offBlocks', seconds: 0 },
    { name: 'takeoff', seconds: 60 },
    { name: 'cruise', seconds: 180 },
    { name: 'descent', seconds: 960 },
    { name: 'landing', seconds: 1020 },
    { name: 'onBlocks', seconds: 1080 },
  ]);
  assert.equal(moment(full, 0).altitude, 0);
  const half = moment(full, 150);
  assert.deepEqual(
    [half.altitude, half.speed, half.longitude, half.phase],
    [20000, 350, 179.75, 'climb'],
  );
  assert.deepEqual(
    full.track.map((_, index) => index).filter((index) => gapAfter(full.track, index)),
    [3],
  );
  assert.equal(moment(full, 540).longitude, 181);
  assert.equal(moment(full, 5000).longitude, 183.5);
  assert.ok(Math.abs(full.track.at(-1).distance - 4.5 * 60) < 1);
  assert.deepEqual(
    direction(full, moment(full, 1080)).map(({ longitude }) => longitude),
    [183, 183.5],
  );
  assert.equal(direction(made([0, 1, 1, 0, 0, 3]), { index: 0 }), null);
  assert.deepEqual(names(made([0, 0, 0, 0, 10, 3], [60, 0, 9, 9000, 300, 5])), [
    'offBlocks',
    'takeoff',
  ]);

  // Another connection of the pilot does not write into the record.
  const { recordTrack } = await import('../booking-service/flight-track.js');
  const { OWNER_CID } = await import('../src/live-flight/state.js');
  const other = world();
  other.rows.set('liveFlight/current', {
    ...{ id: flight.id, status: 'active', phase: 'cruise', callsign: 'DKO321', blockOffAt: 1 },
  });
  const stamp = new Date(other.now).toISOString();
  const pilot = { cid: OWNER_CID, callsign: 'DKO9', latitude: 1, longitude: 1 };
  const source = {
    general: { update_timestamp: stamp },
    pilots: [{ ...pilot, altitude: 1, groundspeed: 1, last_updated: stamp, logon_time: stamp }],
  };
  assert.equal(await recordTrack({ store: other.store, source, now: other.now }), 'idle');
  source.pilots[0].callsign = 'DKO321';
  assert.equal(await recordTrack({ store: other.store, source, now: other.now }), 'recorded');
  assert.equal(await recordTrack({ store: other.store, source, now: other.now }), 'unchanged');
  console.log('PASS: the record of a flight and its replay.');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
