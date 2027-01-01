const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

(async () => {
  const { CREDITS_PATH, NETWORK_OBSERVER, STATE_PATH, stepNetwork, trackFlight } =
    await import('../booking-service/tracker.js');
  const { pilotFeed } = await import('../booking-service/vatsim.js');
  const { default: worker, PURGE_CRON } = await import('../booking-service/worker.js');
  const { eligibleFlight } = await import('../booking-service/loyalty.js');
  const { phasePermitsBooking } = await import('../src/flight-lifecycle/phase.js');
  const { OWNER_CID } = await import('../src/live-flight/state.js');

  const MINUTE = 60_000;
  const start = Date.parse('2026-12-20T18:00:00Z');
  const UUEE = [55.9726, 37.4146];
  const ULLI = [59.8003, 30.2625];
  const between = (share) => UUEE.map((value, i) => value + (ULLI[i] - value) * share);
  const stamp = (value) => new Date(value).toISOString();
  const pilot = (time, [latitude, longitude], groundspeed, altitude, extra = {}) => ({
    cid: OWNER_CID,
    callsign: 'TEST88',
    latitude,
    longitude,
    groundspeed,
    altitude,
    heading: 300,
    logon_time: stamp(extra.logon ?? start - MINUTE),
    last_updated: stamp(time),
    flight_plan: {
      departure: extra.departure ?? 'UUEE',
      arrival: extra.arrival ?? 'ULLI',
      aircraft_short: 'A320',
      enroute_time: '0120',
    },
  });
  const feedOf = (time, pilots, prefiles = []) => ({
    general: { update_timestamp: stamp(time) },
    pilots,
    prefiles,
  });

  // The store keeps documents like Firestore: update needs a document, create needs none.
  function memory(rows = {}) {
    const documents = new Map(Object.entries(rows));
    const commits = [];
    const purged = [];
    return {
      documents,
      commits,
      purged,
      get: async (path) => documents.get(path) ?? null,
      listDocuments: async (path) =>
        [...documents]
          .filter(
            ([key]) => key.startsWith(path + '/') && !key.slice(path.length + 1).includes('/'),
          )
          .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value })),
      findDocuments: async (path, field, values, { after = '', limit = 200 } = {}) =>
        [...documents]
          .filter(
            ([key]) => key.startsWith(path + '/') && !key.slice(path.length + 1).includes('/'),
          )
          .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value }))
          .filter((row) => values.includes(row[field]) && row.id > after)
          .sort((a, b) => (a.id < b.id ? -1 : 1))
          .slice(0, limit),
      purgeContacts: async (now) => purged.push(now),
      transaction: async (run) => {
        const { result, writes } = await run({
          get: async (...paths) => paths.map((path) => documents.get(path) ?? null),
          list: async (path) =>
            [...documents]
              .filter(
                ([key]) => key.startsWith(path + '/') && !key.slice(path.length + 1).includes('/'),
              )
              .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value })),
          create: (path, data) => ({ path, data, exists: false }),
          update: (path, data) => ({ path, data, exists: true }),
        });
        for (const { path, exists } of writes) assert.equal(documents.has(path), exists, path);
        for (const { path, data } of writes) documents.set(path, data);
        if (writes.length) commits.push(writes.map(({ path }) => path));
        return result;
      },
    };
  }
  let made = 0;
  const allocateId = () => 'a0b12c34-6d78-4123-a4f6-' + String(++made).padStart(12, '0');
  function session(rows) {
    const store = memory(rows);
    const at = async (minute, pilots, prefiles) => {
      const now = start + minute * MINUTE;
      const list = pilots.map((entry) => pilot(now - 5000, ...entry));
      const feed = async () => feedOf(now - 5000, list, prefiles);
      await trackFlight({ store, now, allocateId, feed });
      return store.documents.get('liveFlight/current');
    };
    return { store, at, current: () => store.documents.get('liveFlight/current') };
  }

  // TCS-TRACK-01: the whole flight.
  const script = [
    [0, UUEE, 0, 620, 'gate'],
    [1, UUEE, 1, 620, 'gate'],
    [2, UUEE, 3, 620, 'pushback'],
    [3, UUEE, 0, 620, 'pushback'],
    [4, UUEE, 12, 620, 'taxiOut'],
    [5, UUEE, 0, 620, 'taxiOut'],
    [6, UUEE, 150, 700, 'takeoff'],
    [7, between(0.03), 260, 4000, 'climb'],
    [8, between(0.3), 440, 34000, 'climb'],
    [9, between(0.5), 450, 34000, 'cruise'],
    [10, between(0.8), 400, 26000, 'descent'],
    [11, between(0.98), 180, 3000, 'approach'],
    [12, ULLI, 130, 80, 'approach'],
    [13, ULLI, 20, 80, 'taxiIn'],
    [14, ULLI, 0, 80, 'taxiIn'],
    [18, ULLI, 0, 80, 'taxiIn'],
  ];
  const fly = async (run, until = Infinity) => {
    for (const [minute, position, speed, altitude, phase] of script) {
      if (minute > until) break;
      const flight = await run.at(minute, [[position, speed, altitude]]);
      assert.equal(flight.phase, phase, 'minute ' + minute);
      assert.equal(flight.status, 'active');
      if (minute === 6)
        assert.equal(flight.airborneObservedAt, undefined, 'fast runway roll is not proof');
      if (minute >= 7)
        assert.equal(flight.airborneObservedAt, seen(7), 'first confirmed climb stays immutable');
      assert.equal(
        phasePermitsBooking(flight, start + minute * MINUTE + MINUTE),
        ['gate', 'pushback'].includes(phase),
        'booking at minute ' + minute,
      );
    }
  };
  const seen = (minute) => start + minute * MINUTE - 5000;
  const whole = session();
  await fly(whole);
  const parked = await whole.at(19, [[ULLI, 0, 80]]);
  assert.equal(parked.status, 'completed');
  assert.equal(parked.phase, 'parked');
  assert.equal(parked.blockOffAt, seen(2), 'block-off is the first movement');
  assert.equal(parked.blockOnAt, seen(14), 'block-on is the first standing minute');
  const record = whole.store.documents.get('flightHistory/' + parked.id);
  const ticket = { id: parked.id, departure: 'UUEE', aircraft: 'A320' };
  assert.equal(eligibleFlight(ticket, record), true, 'the ticket earns its hours');
  assert.equal(eligibleFlight(ticket, { ...record, collector: 'x' }), false);
  assert(!('collector' in parked), 'the public record has no observer id');
  assert(!('stationarySince' in parked));

  const left = session();
  await fly(left, 14);
  await left.at(15, []);
  assert.equal(left.current().status, 'active', 'one missing minute proves nothing');
  await left.at(16, []);
  assert.equal(left.current().status, 'completed');
  assert.equal(left.current().blockOnAt, seen(14));
  const after = left.store.commits.length;
  await left.at(17, []);
  assert.equal(left.store.commits.length, after, 'nothing is written after the end');

  // TCS-TRACK-02: interruptions and other flights.
  const dropped = session();
  await fly(dropped, 9);
  const { id } = dropped.current();
  await dropped.at(11, []);
  await dropped.at(12, [[between(0.6), 450, 34000, { logon: start + 11 * MINUTE }]]);
  assert.equal(dropped.current().id, id, 'a short disconnection keeps the flight');
  assert.equal(dropped.current().timingReliable, true);
  await dropped.at(23, []);
  assert.equal(dropped.current().status, 'uncertain');
  assert.equal(dropped.current().timingReliable, true, 'the first movement was seen');
  // TCS-LOGIC-07: 40 minutes later it is still the same flight in the air (DA-FR-333).
  const later = start + 51 * MINUTE;
  await dropped.at(52, [[between(0.8), 450, 34000, { logon: later }]]);
  assert.deepEqual([dropped.current().id, dropped.current().status], [id, 'active']);

  // Seen again on the ground after the silence: nobody has seen the landing, the owner decides.
  const unseen = session();
  await fly(unseen, 9);
  const lostId = unseen.current().id;
  await unseen.at(40, []);
  await unseen.at(41, [[ULLI, 0, 80, { logon: start + 40 * MINUTE }]]);
  assert.equal(unseen.current().id, lostId);
  assert.equal(unseen.current().status, 'uncertain');
  assert.equal(unseen.store.documents.get('flightHistory/' + lostId).status, 'uncertain');

  const air = session();
  await air.at(0, [[between(0.5), 450, 34000]]);
  assert.equal(air.current().phase, 'cruise');
  assert.equal(air.current().timingReliable, false, 'the start was not observed');
  assert.equal(air.current().boardingClosed, true);

  const refiled = session();
  const first = await refiled.at(0, [[UUEE, 0, 620]]);
  const second = await refiled.at(1, [[UUEE, 0, 620, { arrival: 'UUDD' }]]);
  assert.notEqual(second.id, first.id, 'another plan at the gate is another flight');
  assert.equal(refiled.store.documents.get('flightHistory/' + first.id).status, 'uncertain');

  // TCS-TRACK-06: the arrival airport changes in the air.
  const diverted = session();
  await fly(diverted, 9);
  const rerouted = diverted.current().id;
  assert(!('divertedFrom' in diverted.current()));
  const cruise = (arrival) => [[between(0.5), 450, 34000, { arrival }]];
  const changed = await diverted.at(10, cruise('ULOO'));
  assert.deepEqual([changed.id, changed.arrival, changed.divertedFrom], [rerouted, 'ULOO', 'ULLI']);
  const again = await diverted.at(11, cruise('UUDD'));
  assert.deepEqual([again.arrival, again.divertedFrom], ['UUDD', 'ULLI'], 'the first plan stays');
  const returned = await diverted.at(12, cruise('ULLI'));
  assert(!('divertedFrom' in returned), 'the plan is as at first');
  const UUDD = [55.4088, 37.9063];
  await diverted.at(13, cruise('UUDD'));
  for (const minute of [14, 15, 20])
    await diverted.at(minute, [[UUDD, minute === 14 ? 20 : 0, 590, { arrival: 'UUDD' }]]);
  const landed = diverted.current();
  assert.deepEqual([landed.status, landed.divertedFrom], ['completed', 'ULLI']);
  const kept = diverted.store.documents.get('flightHistory/' + rerouted);
  assert.equal(eligibleFlight({ ...ticket, id: rerouted }, kept), true, 'the ticket still counts');

  // TCS-TRACK-04: every passenger is credited after the landing without opening the cabinet.
  const { creditNextTickets } = await import('../booking-service/account.js');
  const cabin = whole.store;
  for (const n of [1, 2, 3, 4]) {
    const reference = 'r' + n;
    cabin.documents.set('reservationBookings/' + reference, { uid: 'u' + n, flight: parked.id });
    cabin.documents.set(`reservationUsers/u${n}/tickets/${reference}`, { ...ticket, reference });
    cabin.documents.set(`reservationUsers/u${n}/profile/current`, { nickname: 'P' + n });
  }
  cabin.documents.set('reservationBookings/r9', { uid: 'u9', flight: 'another' });
  const credited = () =>
    [1, 2, 3, 4].filter((n) => cabin.documents.has(`reservationUsers/u${n}/journeys/${parked.id}`));
  assert.equal(cabin.documents.get(CREDITS_PATH).flight, parked.id, 'queued with the landing');
  const broken = {
    ...cabin,
    get: async (path) => {
      if (path.includes('/tickets/r2')) throw new Error('down');
      return cabin.get(path);
    },
  };
  await creditNextTickets(broken);
  assert.deepEqual(credited(), [1], 'a failure stops the run');
  assert.equal(cabin.documents.get(CREDITS_PATH).attempts, 1);
  assert.equal(await creditNextTickets(cabin), 3);
  assert.deepEqual(credited(), [1, 2, 3], 'a few tickets per minute');
  assert.equal(await creditNextTickets(cabin), 1);
  assert.deepEqual(credited(), [1, 2, 3, 4]);
  assert.equal(await creditNextTickets(cabin), 0, 'the queue is empty');
  assert.equal(cabin.documents.get('publicPassengers/u4').nickname, 'P4', 'in the ranking at once');
  assert.equal(
    cabin.documents.get('publicPassengers/u4').durationMs,
    parked.blockOnAt - parked.blockOffAt,
  );
  assert(!cabin.documents.has('reservationUsers/u9/journeys/' + parked.id));

  const back = await whole.at(30, [[ULLI, 0, 80, { departure: 'ULLI', arrival: 'UUEE' }]]);
  assert.notEqual(back.id, parked.id, 'the return flight on the same connection');
  assert.equal(back.phase, 'gate');
  assert.equal(whole.store.documents.get('flightHistory/' + parked.id).status, 'completed');

  const same = { id: 'x', status: 'active' };
  for (const status of ['stale', 'unavailable'])
    assert.equal(stepNetwork(same, null, { status }, start, allocateId).flight, same);

  const owner = pilot(start, UUEE, 0, 620);
  // The feed is searched as bytes; names in other alphabets must survive.
  owner.name = 'Денис Łódź 飛行';
  const neighbour = { ...owner, cid: 1, remarks: 'é } ] , {"x' };
  const bytes = (text) => new TextEncoder().encode(text);
  for (const pilots of [[neighbour, owner], [owner, neighbour], [owner], [neighbour], []]) {
    const { general } = feedOf(start, []);
    const text = JSON.stringify({
      general,
      pilots,
      controllers: [owner],
      servers: [],
      prefiles: pilots,
      facilities: [],
    });
    const own = pilots.filter(({ cid }) => cid === OWNER_CID);
    assert.deepEqual(pilotFeed(bytes(text), OWNER_CID), feedOf(start, own, own));
  }
  assert.throws(() => pilotFeed(bytes('<html>'), OWNER_CID));

  // TCS-TRACK-09: the documents of a minute are asked once and again after a transaction.
  const { firestore, readTogether } = await import('../booking-service/firestore.js');
  {
    const rows = { 'a/1': { n: '1' }, 'b/1': { n: '2' }, 'c/1': { n: '3' } };
    const asked = [];
    let broken = false;
    const network = globalThis.fetch;
    globalThis.fetch = async (url, { body }) => {
      const action = String(url).split('/documents')[1];
      asked.push(action);
      if (broken) return new Response('{}', { status: 503 });
      const row = (name) => {
        const known = rows[name.split('/documents/')[1]];
        return known
          ? { found: { name, fields: { n: { integerValue: known.n } } } }
          : { missing: name };
      };
      if (action === ':batchGet')
        return Response.json(JSON.parse(body).documents.map(row).reverse());
      if (action === ':beginTransaction') return Response.json({ transaction: 't' });
      return Response.json(action.startsWith('/') ? row('x/documents' + action).found : {});
    };
    try {
      const minute = readTogether(firestore({ project: 'demo', token: 't' }), [
        'a/1',
        'b/1',
        'd/1',
      ]);
      assert.deepEqual(await minute.get('a/1'), { n: 1 });
      assert.deepEqual(await Promise.all(['b/1', 'd/1'].map(minute.get)), [{ n: 2 }, null]);
      assert.deepEqual(asked.splice(0), [':batchGet'], 'one request for all');
      assert.deepEqual(await minute.get('c/1'), { n: 3 }, 'another document as before');
      assert.deepEqual(asked.splice(0), ['/c/1']);
      rows['a/1'].n = '7';
      await minute.transaction(async () => ({ result: null, writes: [{}] }));
      assert.deepEqual(await minute.get('a/1'), { n: 7 }, 'read again after a write');
      await minute.transaction(async () => ({ result: null, writes: [] }));
      broken = true;
      await assert.rejects(minute.get('a/1'));
      broken = false;
      assert.deepEqual(await minute.get('a/1'), { n: 7 }, 'a failure is not remembered');
    } finally {
      globalThis.fetch = network;
    }
  }

  // TCS-TRACK-03: the collector on the owner's computer has priority.
  const flight = { ...first, logon: start - MINUTE, telemetryTime: seen(0) };
  const rows = {
    'liveFlight/current': flight,
    ['flightHistory/' + flight.id]: { ...flight, collector: 'pc' },
  };
  const pc = session(rows);
  await pc.at(1, [[UUEE, 12, 620]]);
  assert.equal(pc.store.commits.length, 0, 'a fresh collector record is not touched');
  await pc.at(3, [[UUEE, 0, 620]]);
  assert.equal(pc.current().id, flight.id);
  assert.equal(
    pc.store.documents.get('flightHistory/' + flight.id).collector,
    NETWORK_OBSERVER,
    'a silent collector is replaced',
  );
  assert.deepEqual(pc.store.commits, [
    ['liveFlight/current', 'flightHistory/' + flight.id, STATE_PATH],
  ]);

  // TCS-TRACK-08: a flight completed by the collector is credited without opening the cabinet.
  for (const offline of [true, false]) {
    const done = { ...parked, id: 'b0b12c34-6d78-4123-a4f6-000000000001', autoArrivalGate: 'A12' };
    const landed = session({
      'liveFlight/current': done,
      ['flightHistory/' + done.id]: { ...done, collector: 'pc' },
      'reservationBookings/r1': { uid: 'u1', flight: done.id },
      'reservationUsers/u1/tickets/r1': { ...ticket, id: done.id, reference: 'r1' },
      'reservationUsers/u1/profile/current': { nickname: 'P1' },
    });
    const after = Math.ceil((done.telemetryTime - start) / MINUTE) + 1;
    const stand = offline ? [] : [[ULLI, 0, 80]];
    await landed.at(after, stand);
    assert.equal(await creditNextTickets(landed.store), 1);
    const journey = landed.store.documents.get('reservationUsers/u1/journeys/' + done.id);
    assert.equal(journey.durationMs, done.blockOnAt - done.blockOffAt);
    const { length } = landed.store.commits;
    await landed.at(after + 1, stand);
    assert.equal(await creditNextTickets(landed.store), 0);
    assert.equal(landed.store.commits.length, length, 'queued once');
    assert.deepEqual(landed.current(), done, 'the record of the collector is not changed');
  }

  const idle = session();
  await idle.at(0, []);
  assert.equal(idle.store.commits.length, 0);

  // TCS-TRACK-05: tickets for a planned flight stay valid when the owner connects (#224).
  const hhmm = (minute) =>
    stamp(start + minute * MINUTE)
      .slice(11, 16)
      .replace(':', '');
  const prefile = (minute, extra = {}) => ({
    cid: OWNER_CID,
    callsign: 'TEST88',
    flight_plan: {
      departure: 'UUEE',
      arrival: 'ULLI',
      aircraft_short: 'A320',
      deptime: hhmm(minute),
      enroute_time: '0120',
      remarks: '',
      ...extra,
    },
  });
  const open = (flight, minute) => phasePermitsBooking(flight, start + minute * MINUTE);
  const planned = session();
  await planned.at(-120, [], [prefile(60)]);
  const announced = planned.current();
  assert.equal(announced.status, 'planned');
  assert.equal(announced.departsAt, start + 60 * MINUTE);
  assert.equal(open(announced, -120), true, 'registration is open from the filed plan');
  await planned.at(-119, [], [prefile(60)]);
  assert.equal(planned.store.commits.length, 1, 'an unchanged plan writes nothing');
  await planned.at(-118, [], []);
  assert.equal(planned.store.commits.length, 1, 'a plan missing for a minute keeps the flight');
  await planned.at(-117, [], [prefile(90)]);
  assert.equal(planned.current().id, announced.id, 'another time is the same flight');
  assert.equal(planned.current().departsAt, start + 90 * MINUTE);
  await fly(planned);
  assert.equal(planned.current().id, announced.id, 'the connection keeps the flight and tickets');
  assert(!('departsAt' in planned.current()), 'the record of a live flight keeps its fields');
  await planned.at(19, [[ULLI, 0, 80]]);
  const flown = planned.store.documents.get('flightHistory/' + announced.id);
  assert.equal(eligibleFlight({ ...ticket, id: announced.id }, flown), true);
  await planned.at(25, [], [prefile(10)]);
  assert.equal(planned.current().status, 'completed', 'the flown plan is not sold again');
  await planned.at(26, [], [prefile(120)]);
  assert.equal(planned.current().status, 'planned');
  assert.notEqual(planned.current().id, announced.id, 'the same route again is a new flight');
  assert.equal(planned.store.documents.get('flightHistory/' + announced.id).status, 'completed');

  const replanned = session();
  await replanned.at(-60, [], [prefile(60)]);
  const before = replanned.current();
  await replanned.at(-50, [], [prefile(60, { aircraft_short: 'A321' })]);
  assert.notEqual(replanned.current().id, before.id, 'another aircraft is another flight');
  assert.equal(replanned.store.documents.get('flightHistory/' + before.id).status, 'uncertain');
  assert.equal(open(replanned.current(), 60 + 6 * 60), true);
  assert.equal(open(replanned.current(), 60 + 6 * 60 + 1), false, 'an abandoned plan closes');

  const airborne = session();
  await airborne.at(0, [[UUEE, 0, 620]]);
  await airborne.at(1, [], [prefile(60)]);
  assert.equal(airborne.current().status, 'active', 'a short disconnection is not a new flight');

  const config = readFileSync('booking-service/wrangler.jsonc', 'utf8');
  assert(config.includes('"* * * * *"') && config.includes('"' + PURGE_CRON + '"'));
  assert.equal(typeof worker.scheduled, 'function');
  console.log('PASS: flight followed from the VATSIM feed, interruptions and collector priority');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
