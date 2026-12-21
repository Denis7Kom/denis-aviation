const assert = require('node:assert/strict');

(async () => {
  const {
    stepFlight,
    estimateDeparturePhase,
    phasePermitsBooking,
    visibleGate,
    DISPLAY_PUSHBACK_AFTER,
  } = await import('../src/flight-lifecycle/phase.js');
  const { matchStand } = await import('../tools/flight-collector/stands.mjs');
  const { airports } = await import('../src/data/airports.js');
  const origin = airports.find(([code]) => code === 'UUEE');
  const arrival = airports.find(([code]) => code === 'LIRF');
  const now = Date.parse('2026-12-20T07:00:00Z');
  const make = () => 'stable-id';
  const network = (time, extra = {}) => ({
    status: 'live',
    time,
    data: {
      callsign: 'TEST72',
      logon: now - 60_000,
      departure: 'UUEE',
      arrival: 'LIRF',
      aircraft: 'B77W',
      latitude: origin[6],
      longitude: origin[7],
      altitude: 700,
      speed: 0,
      ...extra,
    },
  });
  const sensor = (time, changes = {}) => ({
    time,
    collector: 'one-collector',
    latitude: origin[6],
    longitude: origin[7],
    onGround: true,
    parkingBrake: true,
    pushback: false,
    speed: 0,
    forward: 0,
    agl: 0,
    vertical: 0,
    stationarySince: time - 4000,
    heading: 150,
    ...changes,
  });
  let flight = stepFlight(null, network(now), sensor(now), now, make);
  assert.equal(flight.phase, 'gate');
  assert.equal(phasePermitsBooking(flight, now), true);
  assert.equal(phasePermitsBooking(flight, now + 151_000), false);
  const gates = {
    departureAirport: 'UUEE',
    departureGate: 'G15',
    arrivalAirport: 'LIRF',
    plannedArrivalGate: 'A11',
    actualArrivalGate: 'A12',
  };
  assert.deepEqual(visibleGate(flight, gates, network(now), now), {
    kind: 'departure',
    airport: 'UUEE',
    gate: 'G15',
  });

  let estimate = null;
  let display;
  for (let elapsed = 0; elapsed <= DISPLAY_PUSHBACK_AFTER; elapsed += 30_000) {
    ({ stationary: estimate, display } = estimateDeparturePhase(
      network(now + elapsed),
      estimate,
      now + elapsed,
    ));
    assert.deepEqual(display, {
      phase: elapsed === DISPLAY_PUSHBACK_AFTER ? 'pushback' : 'gate',
      estimated: true,
    });
  }
  assert.equal(
    estimateDeparturePhase(
      network(now + DISPLAY_PUSHBACK_AFTER + 100_000),
      estimate,
      now + DISPLAY_PUSHBACK_AFTER + 100_000,
    ).display.phase,
    'gate',
  );
  assert.equal(estimateDeparturePhase({ status: 'offline' }, estimate, now).display, null);
  assert.equal(phasePermitsBooking(display, now), false);

  let time = now + 6000;
  flight = stepFlight(
    flight,
    network(time),
    sensor(time, { parkingBrake: false, pushback: true, speed: 4, forward: -6 }),
    time,
    make,
  );
  assert.equal(flight.phase, 'pushback');
  assert.equal(flight.blockOffAt, time);
  assert.equal(flight.timingReliable, true);
  assert.equal(phasePermitsBooking(flight, time), true);
  time += 6000;
  const stopped = stepFlight(flight, { status: 'offline' }, sensor(time), time, make);
  assert.equal(stopped.status, 'uncertain');
  assert.equal(stopped.timingReliable, false);
  assert.equal(phasePermitsBooking(stopped, time), false);
  assert.equal(visibleGate(stopped, gates, network(time), time), null);
  time += 6000;
  const reconnected = network(time, { logon: now + 10_000 });
  flight = stepFlight(
    stopped,
    reconnected,
    sensor(time, { pushback: true }),
    time,
    () => 'duplicate',
  );
  assert.equal(flight.id, 'stable-id');
  assert.equal(flight.logon, reconnected.data.logon);

  const update = (motion, networkOverrides = {}) => {
    time += 6000;
    const location =
      motion.latitude === undefined
        ? {}
        : { latitude: motion.latitude, longitude: motion.longitude };
    flight = stepFlight(
      flight,
      network(time, { logon: reconnected.data.logon, ...location, ...networkOverrides }),
      sensor(time, motion),
      time,
      make,
    );
    return flight.phase;
  };
  assert.equal(update({ parkingBrake: false, speed: 11, forward: 15 }), 'taxiOut');
  assert.equal(phasePermitsBooking(flight, time), false);
  assert.equal(visibleGate(flight, gates, network(time, { logon: flight.logon }), time), null);
  assert.equal(update({ onGround: false, speed: 145, agl: 90, vertical: 800 }), 'takeoff');
  assert.equal(update({ onGround: false, speed: 200, agl: 1600, vertical: 1600 }), 'climb');
  assert.deepEqual(visibleGate(flight, gates, network(time, { logon: flight.logon }), time), {
    kind: 'planned',
    airport: 'LIRF',
    gate: 'A11',
  });
  assert.equal(
    visibleGate(
      { ...flight, arrival: 'LIMC' },
      gates,
      network(time, { logon: flight.logon }),
      time,
    ),
    null,
  );
  assert.equal(update({ onGround: false, speed: 350, agl: 29_000 }), 'cruise');

  const airport = { latitude: arrival[6], longitude: arrival[7] };
  const lost = stepFlight(flight, { status: 'offline' }, null, time + 9_000, make);
  const afterGap = time + 130_000;
  const candidate = stepFlight(
    lost,
    network(afterGap, { ...airport, logon: flight.logon }),
    sensor(afterGap, airport),
    afterGap,
    make,
  );
  assert.equal(
    candidate.status,
    'uncertain',
    'A parked frame after a disconnect must not establish completion',
  );

  assert.equal(
    update({ ...airport, onGround: false, speed: 180, agl: 2000, vertical: -900 }),
    'approach',
  );
  assert.equal(update({ ...airport, parkingBrake: false, speed: 75 }), 'landing');
  assert.equal(update({ ...airport, parkingBrake: false, speed: 15 }), 'taxiIn');
  assert.equal(update({ ...airport, stationarySince: undefined }), 'taxiIn');
  assert.equal(update(airport), 'taxiIn');
  assert.equal(flight.arrivalStationary, true);
  assert.equal(update({ ...airport, arrivalStand: 'A10' }), 'parked');
  assert.equal(flight.status, 'completed');
  assert.equal(flight.blockOnAt, time);
  assert.equal(flight.timingReliable, false);
  assert.equal(phasePermitsBooking(flight, time), false);
  assert.equal(
    visibleGate(flight, gates, network(time, { logon: flight.logon }), time).gate,
    'A12',
  );
  assert.deepEqual(
    visibleGate(
      { ...flight, autoArrivalGate: 'A10' },
      null,
      network(time, { logon: flight.logon }),
      time,
    ),
    { kind: 'actual', airport: 'LIRF', gate: 'A10' },
  );

  const scenery = {
    airport: 'LIRF',
    ...airport,
    stands: [{ name: 12, suffix: 0, number: 12, heading: 150, x: 0, z: 0, radius: 25 }],
  };
  const parked = sensor(time, airport);
  assert.equal(matchStand(scenery, parked, time - 3000, 'LIRF'), 'A12');
  assert.equal(matchStand(scenery, parked, time - 2000, 'LIRF'), '');
  assert.equal(
    matchStand(
      { ...scenery, stands: [...scenery.stands, ...scenery.stands] },
      parked,
      time - 3000,
      'LIRF',
    ),
    '',
  );
  assert.equal(matchStand(scenery, { ...parked, heading: 250 }, time - 3000, 'LIRF'), '');

  // Issue #85: timing stays reliable only within one collector session.
  const base = now + 3_600_000;
  const cruising = {
    id: 'stable-id',
    status: 'active',
    phase: 'cruise',
    callsign: 'TEST72',
    logon: now - 60_000,
    departure: 'UUEE',
    arrival: 'LIRF',
    aircraft: 'B77W',
    boardingClosed: true,
    telemetryTime: base,
    collector: 'one-collector',
    autoDepartureGate: '',
    autoArrivalGate: '',
    arrivalStationary: false,
    blockOffAt: now,
    blockOnAt: 0,
    timingReliable: true,
  };
  const cruise = (time, collector) =>
    stepFlight(
      cruising,
      network(time, { logon: cruising.logon }),
      sensor(time, { collector, onGround: false, speed: 350, agl: 29_000 }),
      time,
      make,
    );
  const same = cruise(base + 15_000, 'one-collector');
  assert.equal(same.timingReliable, true, 'continuous collector session keeps timing reliable');
  const restarted = cruise(base + 15_000, 'restarted-collector');
  assert.equal(restarted.timingReliable, false, 'a collector restart interrupts timing evidence');
  assert.equal(restarted.collector, 'restarted-collector');
  const later = stepFlight(
    restarted,
    network(base + 30_000, { logon: cruising.logon }),
    sensor(base + 30_000, {
      collector: 'restarted-collector',
      onGround: false,
      speed: 350,
      agl: 29_000,
    }),
    base + 30_000,
    make,
  );
  assert.equal(later.timingReliable, false, 'reliability is never restored automatically');
  console.log(
    'PASS: display estimate, pushback cutoff, reconnect, uncertain arrival, collector continuity, gate precedence and scenery confidence',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
