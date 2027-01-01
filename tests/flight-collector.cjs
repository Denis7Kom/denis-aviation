const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { request } = require('node:http');
const { PassThrough } = require('node:stream');
const childProcess = require('node:child_process');
const { syncBuiltinESMExports } = require('node:module');

// TCS-GATE-03: the real program of the collector is run through whole flights. Only its borders
// are replaced: the SimConnect reader, the VATSIM feed, Firestore and the clock.
const START = Date.parse('2026-12-28T07:00:00Z');
const FIELDS =
  'id callsign logon departure arrival aircraft phase status boardingClosed telemetryTime ' +
  'autoDepartureGate autoArrivalGate arrivalStationary blockOffAt blockOnAt timingReliable';
const real = {
  now: Date.now,
  fetch: globalThis.fetch,
  setTimeout: globalThis.setTimeout,
  clearTimeout: globalThis.clearTimeout,
  spawn: childProcess.spawn,
  log: console.log,
  error: console.error,
};
const settle = async () => {
  for (let turn = 0; turn < 12; turn++) await new Promise((done) => setImmediate(done));
};
let run = 0;

async function openCollector({ gsxVariable = true, scenery = true, current = null } = {}) {
  const { OWNER_CID, distanceTo } = await import('../src/live-flight/state.js');
  const { airports } = await import('../src/data/airports.js');
  const place = (code) => {
    const airport = airports.find(([id]) => id === code);
    return { latitude: airport[6], longitude: airport[7] };
  };
  const reader = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    exitCode: null,
    kill() {
      this.exitCode = 0;
    },
  });
  const messages = [];
  const published = [];
  const stands = [{ name: 12, suffix: 0, number: 12, heading: 150, x: 0, z: 0, radius: 25 }];
  let now = START + run * 86_400_000;
  let timers = [];
  let sequence = 0;
  let denied = false;
  let online = true;
  let stored = current;
  const plan = { departure: 'LIRF', arrival: 'LIRN', aircraft_short: 'B77W' };
  let logon = now - 600_000;
  const taken = [];
  // What the simulator reports.
  const aircraft = {
    ...place('LIRF'),
    agl: 0,
    speed: 0,
    forward: 0,
    heading: 150,
    vertical: 0,
    onGround: true,
    pushback: false,
    gsxFrozen: false,
    parkingBrake: true,
    // Still there from an earlier landing; feet per second.
    touchdown: 5,
  };

  function photograph() {
    const time = new Date(now).toISOString();
    const pilot = {
      cid: OWNER_CID,
      callsign: 'TEST72',
      logon_time: new Date(logon).toISOString(),
      last_updated: time,
      latitude: aircraft.latitude,
      longitude: aircraft.longitude,
      altitude: 700 + aircraft.agl,
      groundspeed: Math.round(aircraft.speed),
      heading: aircraft.heading,
      flight_plan: { ...plan },
    };
    taken.push({ time: now, pilots: online ? [pilot] : [] });
  }
  photograph();
  // One second of flight towards the filed arrival.
  function advance() {
    const target = place(plan.arrival);
    const part = Math.min(1, aircraft.speed / 3600 / distanceTo(plan.arrival, aircraft));
    aircraft.latitude += (target.latitude - aircraft.latitude) * part;
    aircraft.longitude += (target.longitude - aircraft.longitude) * part;
  }

  const json = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });
  const encode = (data) =>
    Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        typeof value === 'string'
          ? { stringValue: value }
          : typeof value === 'boolean'
            ? { booleanValue: value }
            : { integerValue: String(value) },
      ]),
    );
  const decode = (fields) =>
    Object.fromEntries(
      Object.entries(fields).map(([key, value]) => [
        key,
        'integerValue' in value
          ? Number(value.integerValue)
          : (value.stringValue ?? value.booleanValue),
      ]),
    );
  async function answer(url, options = {}) {
    const { hostname, pathname } = new URL(url);
    if (hostname === 'data.vatsim.net') {
      // The published feed is a picture taken every 15 s that arrives 22 s later (measured).
      const picture = taken.findLast(({ time }) => time <= now - 22_000) ?? taken[0];
      const time = new Date(picture.time).toISOString();
      return json({ general: { update_timestamp: time }, pilots: picture.pilots });
    }
    if (denied) return json({}, 403);
    if (pathname.endsWith('/flightCollector/access')) return json({}, 404);
    if (pathname.endsWith(':commit')) {
      const [history, open] = JSON.parse(options.body).writes;
      const flight = decode(open.update.fields);
      const known = [
        FIELDS,
        ...['landingRate', 'airborneObservedAt'].filter((key) => key in flight),
      ].join(' ');
      assert.deepEqual(Object.keys(flight).sort(), known.split(' ').sort());
      const { collector, ...archived } = decode(history.update.fields);
      assert.match(collector, /^[a-f0-9-]{36}$/);
      assert.deepEqual(archived, flight);
      const expected = stored ? { updateTime: stored.updateTime } : { exists: false };
      assert.deepEqual(open.currentDocument, expected);
      stored = {
        data: flight,
        collector,
        updateTime: 'v' + ++sequence,
      };
      published.push(flight);
      return json({
        writeResults: [{ updateTime: stored.updateTime }, { updateTime: stored.updateTime }],
      });
    }
    if (!stored) return json({}, 404);
    const collector = pathname.includes('/flightHistory/') ? { collector: stored.collector } : {};
    return json({
      fields: encode({ ...stored.data, ...collector }),
      updateTime: stored.updateTime,
    });
  }
  reader.stdin.on('data', (chunk) => {
    for (const airport of chunk.toString().split('\n').filter(Boolean))
      if (scenery)
        reader.stdout.write(JSON.stringify({ airport, ...place(airport), stands }) + '\n');
  });
  childProcess.spawn = () => reader;
  syncBuiltinESMExports();
  Date.now = () => now;
  globalThis.fetch = answer;
  globalThis.setTimeout = (action, delay, ...values) => {
    const timer = { action: () => action(...values), at: now + delay };
    timers.push(timer);
    return timer;
  };
  globalThis.clearTimeout = (timer) => {
    timers = timers.filter((item) => item !== timer);
  };
  console.log = (text) => messages.push(text);
  console.error = (text) => messages.push(text);
  process.argv[2] = 'SimReader.exe';
  await import('../tools/flight-collector/run.mjs?run=' + ++run);
  for (let wait = 0; wait < 100 && !messages.length; wait++) await settle();

  const pair = (code, origin = 'https://denis7kom.github.io') =>
    new Promise((done, fail) => {
      const headers = { origin, 'content-type': 'application/json' };
      request(
        { host: '127.0.0.1', port: 4176, path: '/pair', method: 'POST', headers },
        (reply) => {
          reply.resume();
          done(reply.statusCode);
        },
      )
        .on('error', fail)
        .end(JSON.stringify({ code, token: 'owner.token' }));
    });
  return {
    aircraft,
    messages,
    published,
    plan,
    place,
    pair,
    code: () => messages.findLast((text) => /[a-f0-9]{16}$/.test(text)).slice(-16),
    get flight() {
      return published.at(-1);
    },
    get now() {
      return now;
    },
    set online(value) {
      online = value;
    },
    set denied(value) {
      denied = value;
    },
    reconnect: () => (logon = now),
    // The simulator reports once a second; `silent` is a simulator that hangs.
    async fly(seconds, change = {}, { silent = false } = {}) {
      Object.assign(aircraft, change);
      for (let second = 0; second < seconds; second++) {
        now += 1000;
        if (!aircraft.onGround && !silent) advance();
        if (now % 15_000 === 0) photograph();
        const { pushback, ...frame } = aircraft;
        const attached = pushback || (gsxVariable && aircraft.gsxFrozen);
        if (!silent) reader.stdout.write(JSON.stringify({ ...frame, pushback: attached }) + '\n');
        await settle();
        const due = timers.filter(({ at }) => at <= now);
        timers = timers.filter(({ at }) => at > now);
        for (const { action } of due) action();
        await settle();
      }
      return published.at(-1)?.phase;
    },
    async flyTo(miles) {
      while (distanceTo(plan.arrival, aircraft) > miles) await this.fly(1);
    },
    quitSimulator() {
      reader.exitCode = 0;
      reader.emit('exit');
    },
    async close() {
      process.emit('SIGINT');
      process.removeAllListeners('SIGINT');
      process.removeAllListeners('SIGTERM');
      Object.assign(globalThis, {
        fetch: real.fetch,
        setTimeout: real.setTimeout,
        clearTimeout: real.clearTimeout,
      });
      Date.now = real.now;
      childProcess.spawn = real.spawn;
      syncBuiltinESMExports();
      console.log = real.log;
      console.error = real.error;
      await settle();
    },
  };
}

async function scenario(options, play) {
  const collector = await openCollector(options);
  try {
    await play(collector);
  } finally {
    await collector.close();
  }
}
const paired = async (collector) => {
  assert.equal(await collector.pair(collector.code()), 204);
  assert.equal(await collector.fly(10), 'gate');
};
const airborne = { onGround: false, parkingBrake: false, pushback: false, gsxFrozen: false };
async function takeOff(collector) {
  assert.equal(
    await collector.fly(6, {
      parkingBrake: false,
      pushback: false,
      gsxFrozen: false,
      speed: 12,
      forward: 20,
    }),
    'taxiOut',
  );
  assert.equal(
    await collector.fly(6, { ...airborne, speed: 150, agl: 200, vertical: 1500 }),
    'takeoff',
  );
  assert.equal(await collector.fly(6, { agl: 5000, speed: 250, vertical: 2000 }), 'climb');
  assert.equal(await collector.fly(6, { agl: 35_000, speed: 460, vertical: 0 }), 'cruise');
}
async function land(collector, touchdown = 3.07) {
  const { timingReliable } = collector.flight;
  await collector.flyTo(5);
  // The feed is up to 55 seconds behind: at cruise speed that is more than five miles.
  assert.equal(collector.flight.status, 'active', 'the late feed is not another aircraft');
  assert.equal(collector.flight.timingReliable, timingReliable);
  assert.equal(await collector.fly(6, { agl: 20_000, speed: 300, vertical: -1800 }), 'descent');
  await collector.flyTo(3);
  assert.equal(await collector.fly(6, { agl: 2000, speed: 160, vertical: -700 }), 'approach');
  await collector.flyTo(0.1);
  const runway = { ...collector.place(collector.plan.arrival), agl: 0, onGround: true };
  assert.equal(
    await collector.fly(6, { ...runway, speed: 110, forward: 180, vertical: 0, touchdown }),
    'landing',
  );
  assert.equal(await collector.fly(6, { speed: 14, forward: 22 }), 'taxiIn');
}
const stop = { speed: 0, forward: 0, parkingBrake: true, heading: 150 };

(async () => {
  // GSX freezes the aircraft for its tug and never attaches the tug of the simulator.
  await scenario({}, async (collector) => {
    assert.equal(await collector.pair('0'.repeat(16)), 403, 'wrong code');
    assert.equal(await collector.pair(collector.code(), 'https://example.com'), 403);
    await collector.fly(10);
    assert.equal(collector.published.length, 0, 'nothing is sent before the pairing');
    assert.match(collector.messages[0], /«Админка»/);
    await paired(collector);
    assert.equal(collector.flight.autoDepartureGate, 'A12');
    assert.equal(collector.flight.boardingClosed, false);
    assert.equal(
      await collector.fly(9, { gsxFrozen: true, parkingBrake: false, speed: 3, forward: -5 }),
      'pushback',
    );
    assert.equal(collector.flight.boardingClosed, false, 'boarding stays open in the pushback');
    // The tug has left, the crew starts the engines.
    assert.equal(await collector.fly(30, { gsxFrozen: false, speed: 0, forward: 0 }), 'pushback');
    await takeOff(collector);
    assert.equal(collector.flight.boardingClosed, true);
    const firstAirborne = collector.published.find(
      ({ phase }) => phase === 'takeoff',
    ).telemetryTime;
    assert.equal(collector.flight.airborneObservedAt, firstAirborne);
    await land(collector);
    assert.equal(collector.flight.airborneObservedAt, firstAirborne);
    assert.equal(await collector.fly(12, stop), 'parked');
    const { flight } = collector;
    assert.equal(flight.status, 'completed');
    assert.equal(flight.autoArrivalGate, 'A12');
    // TCS-LOG-05: 3.07 ft/s are 184 ft/min; before the landing there is no value.
    assert.equal(flight.landingRate, 184);
    assert(
      collector.published.every(
        (item) => !item.landingRate || /landing|taxiIn|parked/.test(item.phase),
      ),
    );
    assert.equal(flight.timingReliable, true);
    assert(flight.blockOnAt > flight.blockOffAt && flight.blockOffAt > START);
    assert.equal(new Set(collector.published.map(({ id }) => id)).size, 1, 'one flight');
    // The way back on the same connection is another flight.
    Object.assign(collector.plan, { departure: 'LIRN', arrival: 'LIRF' });
    assert.equal(await collector.fly(60), 'gate');
    assert.notEqual(collector.flight.id, flight.id);
    assert(!('landingRate' in collector.flight), 'the next flight starts without it');
  });

  // The tug of the simulator, a scenery without stands: the owner confirms the gate by hand.
  await scenario({ scenery: false }, async (collector) => {
    await paired(collector);
    assert.equal(collector.flight.autoDepartureGate, '');
    assert.equal(
      await collector.fly(9, { pushback: true, parkingBrake: false, speed: 3, forward: -5 }),
      'pushback',
    );
    await takeOff(collector);
    // A reader built before the value was added sends none.
    delete collector.aircraft.touchdown;
    await land(collector, null);
    assert(!('landingRate' in collector.flight));
    assert.equal(await collector.fly(12, stop), 'taxiIn');
    assert.equal(collector.flight.status, 'active');
    assert.equal(collector.flight.arrivalStationary, true);
  });

  // GSX without a readable variable: the backward movement is not taken for a taxi-out.
  await scenario({ gsxVariable: false }, async (collector) => {
    await paired(collector);
    assert.equal(
      await collector.fly(9, { gsxFrozen: true, parkingBrake: false, speed: 3, forward: -5 }),
      'unknown',
    );
    assert.equal(collector.flight.boardingClosed, false);
    await takeOff(collector);
  });

  // A stand without a pushback, a pause in the air, a short loss of the network.
  await scenario({}, async (collector) => {
    await paired(collector);
    await takeOff(collector);
    const { id } = collector.flight;
    await collector.fly(60, {}, { silent: true });
    assert.equal(collector.flight.status, 'uncertain', 'a paused simulator proves nothing');
    await collector.fly(10);
    assert.equal(collector.flight.status, 'active');
    assert.equal(collector.flight.timingReliable, false);
    collector.online = false;
    await collector.fly(60);
    assert.equal(collector.flight.status, 'uncertain');
    collector.online = true;
    collector.reconnect();
    await collector.fly(60);
    assert.equal(collector.flight.id, id, 'the flight goes on after the reconnection');
    assert.equal(collector.flight.status, 'active');
    // A diversion: the filed arrival changes in the air.
    collector.plan.arrival = 'LIRA';
    await collector.fly(60);
    assert.equal(collector.flight.arrival, 'LIRA');
    await land(collector);
    assert.equal(await collector.fly(12, stop), 'parked');
    assert.equal(collector.flight.id, id);
  });

  // A flight already followed by the booking service; a go-around; the end of the pairing.
  const followed = {
    collector: '00000000-0000-4000-8000-000000001942',
    updateTime: 'v0',
    data: null,
  };
  await scenario({ current: followed }, async (collector) => {
    followed.data = {
      ...Object.fromEntries(FIELDS.split(' ').map((field) => [field, ''])),
      id: 'a0b12c34-6d78-4123-a4f6-fabc123defab',
      callsign: 'TEST72',
      logon: collector.now - 600_000,
      departure: 'LIRF',
      arrival: 'LIRN',
      aircraft: 'B77W',
      phase: 'gate',
      status: 'active',
      boardingClosed: false,
      telemetryTime: collector.now - 60_000,
      arrivalStationary: false,
      blockOffAt: 0,
      blockOnAt: 0,
      timingReliable: true,
    };
    await paired(collector);
    assert.equal(collector.flight.id, followed.data.id, 'the tickets stay with their flight');
    await takeOff(collector);
    assert.equal(collector.flight.timingReliable, true);
    await collector.flyTo(3);
    await collector.fly(6, { agl: 900, speed: 150, vertical: -700 });
    assert.equal(collector.flight.phase, 'approach');
    assert.equal(await collector.fly(6, { agl: 1500, vertical: 1800 }), 'climb');
    collector.denied = true;
    await collector.fly(40);
    assert(collector.messages.some((text) => /declined/.test(text)));
    collector.denied = false;
    const before = collector.published.length;
    await collector.fly(20);
    assert(collector.published.length > before, 'goes on when Firestore answers again');
    await collector.fly(3000);
    assert.match(collector.messages.at(-1), /«Админка»/);
    collector.quitSimulator();
    const last = collector.published.length;
    await collector.fly(20);
    assert.equal(collector.published.length, last, 'stops together with the simulator');
  });

  console.log(
    'PASS: the collector through GSX and simulator pushbacks, no signal, pause, reconnection, diversion, go-around, turnaround, refused writes and exit',
  );
})().catch((error) => {
  console.log = real.log;
  real.error(error);
  process.exit(1);
});
