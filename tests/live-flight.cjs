const assert = require('node:assert/strict');

(async () => {
  const { OWNER_CID, observeNetwork, weatherContext } = await import('../src/live-flight/state.js');
  const { radioFrequencies } = await import('../src/live-flight/sources.js');
  const { decodeMetar } = await import('../src/live-flight/weather.js');
  const { recordedPilotMinutes } = await import('../src/live-flight/pilot-time.js');
  const { airports } = await import('../src/data/airports.js');
  const now = Date.parse('2026-02-01T00:15:00Z');
  const stamp = (value) => new Date(value).toISOString();
  const origin = airports.find(([code]) => code === 'UUEE');
  const destination = airports.find(([code]) => code === 'LIRF');
  const pilot = {
    cid: OWNER_CID,
    name: 'Do not publish',
    callsign: 'TEST01',
    last_updated: stamp(now),
    logon_time: stamp(now - 3600_000),
    latitude: origin[6],
    longitude: origin[7],
    altitude: 650,
    groundspeed: 0,
    heading: 120,
    flight_plan: {
      departure: 'UUEE',
      arrival: 'LIRF',
      aircraft_short: 'B77W',
      route: 'TEST1 TEST2',
      enroute_time: '0425',
    },
  };
  const payload = (pilots, time = now) => ({ general: { update_timestamp: stamp(time) }, pilots });
  const observation = (overrides = {}, when = now) =>
    observeNetwork(
      payload([{ ...pilot, ...overrides, last_updated: stamp(when) }], when),
      OWNER_CID,
      when,
    );

  assert.equal(observeNetwork(null, OWNER_CID, now).status, 'unavailable');
  assert.equal(
    observeNetwork(payload([{ name: 'Incomplete' }]), OWNER_CID, now).status,
    'unavailable',
  );
  assert.equal(observeNetwork(payload([{ ...pilot, cid: 42 }]), OWNER_CID, now).status, 'offline');
  assert.equal(observeNetwork(payload([], now - 95_000), OWNER_CID, now).status, 'stale');
  assert.equal(
    observeNetwork(payload([{ ...pilot, last_updated: stamp(now - 95_000) }]), OWNER_CID, now)
      .status,
    'stale',
  );
  assert.equal(observeNetwork(payload([], now + 60_000), OWNER_CID, now).status, 'unavailable');
  assert.equal(observeNetwork(payload([pilot, pilot]), OWNER_CID, now).status, 'unavailable');
  const live = observation();
  assert.equal(live.status, 'live');
  assert.equal(live.data.filedDuration, 265);
  assert(!Object.hasOwn(live.data, 'name') && !Object.hasOwn(live.data, 'cid'));
  const incomplete = observation({ flight_plan: null, groundspeed: '150', heading: 900 });
  assert.equal(incomplete.status, 'live');
  assert.equal(incomplete.data.arrival, null);
  assert.equal(incomplete.data.speed, null);
  assert.equal(incomplete.data.heading, null);

  const transceivers = [
    { frequency: 122_800_000 },
    { frequency: 125_250_000 },
    { frequency: 122_800_000 },
    { frequency: '122800000' },
    { frequency: 6 },
  ];
  const clients = [{ callsign: 'TEST01', transceivers }];
  assert.deepEqual(radioFrequencies(clients, live.data), [122_800_000, 125_250_000]);
  assert.deepEqual(radioFrequencies([...clients, ...clients], live.data), []);
  const duplicateCallsign = observeNetwork(payload([pilot, { ...pilot, cid: 42 }]), OWNER_CID, now);
  assert.deepEqual(radioFrequencies(clients, duplicateCallsign.data), []);
  const controllerMatch = observeNetwork(
    { ...payload([pilot]), controllers: [{ callsign: pilot.callsign }] },
    OWNER_CID,
    now,
  );
  assert.deepEqual(radioFrequencies(clients, controllerMatch.data), []);

  const onGround = weatherContext(live, null, null);
  assert.equal(onGround.airport, 'UUEE');
  const takeoff = observation({ altitude: 1100, groundspeed: 150 }, now + 30_000);
  assert.equal(weatherContext(takeoff, live, onGround).airport, 'UUEE');
  const climb = observation({ altitude: 2900, groundspeed: 210 }, now + 60_000);
  assert.equal(weatherContext(climb, takeoff, onGround), null);

  const nearDestination = {
    latitude: destination[6] + 1,
    longitude: destination[7],
    groundspeed: 270,
    altitude: 11000,
  };
  const before = observation(nearDestination, now + 90_000);
  const approach = observation(
    {
      ...nearDestination,
      latitude: destination[6] + 0.7,
      altitude: 9500,
    },
    now + 120_000,
  );
  const arrival = weatherContext(approach, before, null);
  assert.equal(arrival.airport, 'LIRF');
  const parked = observation(
    {
      latitude: destination[6],
      longitude: destination[7],
      altitude: 50,
      groundspeed: 0,
    },
    now + 150_000,
  );
  assert.equal(weatherContext(parked, approach, arrival).airport, 'LIRF');
  assert.equal(
    weatherContext(
      observation(
        {
          ...nearDestination,
          flight_plan: { ...pilot.flight_plan, arrival: 'LIMC' },
        },
        now + 150_000,
      ),
      approach,
      arrival,
    ),
    null,
    'A diversion must discard the previous METAR target',
  );
  assert.equal(
    weatherContext(
      observation(
        {
          ...nearDestination,
          latitude: destination[6] + 0.6,
          altitude: 10500,
        },
        now + 150_000,
      ),
      approach,
      arrival,
    ),
    null,
    'Climbing out of an approach invalidates arrival context',
  );
  assert.equal(weatherContext({ status: 'offline' }, approach, arrival), null);

  const current = decodeMetar(
    'METAR LIRF 312355Z 27015KT 2000 TSRA BKN030 M02/M05 Q1004 RMK SN',
    'LIRF',
    now,
  );
  assert.deepEqual(current, {
    status: 'current',
    time: Date.parse('2026-01-31T23:55:00Z'),
    temperature: -2,
    condition: 'storm',
    precipitation: 'rain',
  });
  assert.equal(decodeMetar('LIRF 312100Z 00000KT CAVOK 10/03 Q1020', 'LIRF', now).status, 'stale');
  assert.equal(
    decodeMetar('KJFK 010000Z 00000KT CAVOK 10/03 Q1020', 'LIRF', now).status,
    'unavailable',
  );
  assert.equal(
    decodeMetar('LIRF 012499Z 00000KT CAVOK 10/03 Q1020', 'LIRF', now).status,
    'unavailable',
  );
  assert.equal(decodeMetar('LIRF 010000Z NIL', 'LIRF', now).status, 'unavailable');
  assert.equal(
    decodeMetar('LIRF 010000Z 00000KT 9999 SCT010 ///05 Q1020', 'LIRF', now).temperature,
    null,
  );
  assert.equal(
    recordedPilotMinutes([
      { start: stamp(now), end: stamp(now + 3_600_000) },
      { start: stamp(now - 1_800_000), end: stamp(now + 1_800_000) },
      { start: stamp(now + 7_200_000), end: stamp(now + 7_260_000) },
    ]),
    91,
  );
  assert.throws(() => recordedPilotMinutes([{ start: stamp(now), end: null }]), /invalid interval/);

  console.log(
    'PASS: VATSIM states, radio source boundaries, phase and diversion weather, METAR freshness and pilot-session aggregation',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
