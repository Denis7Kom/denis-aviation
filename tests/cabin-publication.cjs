const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const world = await bookingWorld();
  const { PUBLIC_STATE, publicCabinPath, publicationConfig, liveMetadataChanged } =
    await import('../booking-service/cabin-publication.js');
  const { occupancyPath, withCabinOccupancy } =
    await import('../booking-service/cabin-occupancy.js');
  const { settleSchedule } = await import('../booking-service/schedule.js');
  const w = world();
  const epoch = crypto.randomUUID();
  const env = {
    CABIN_OCCUPANCY_SHADOW: 'true',
    CABIN_OCCUPANCY_PUBLIC: 'true',
    CABIN_OCCUPANCY_EPOCH: epoch,
  };
  const writes = [],
    reads = [];
  const apiReads = [];
  const get = w.store.get;
  w.store.get = async (path) => {
    apiReads.push(path);
    return get(path);
  };
  w.store.beforeCommit = (batch) => {
    assert.equal(new Set(batch.map(({ path }) => path)).size, batch.length);
    writes.push(...batch);
  };
  const transaction = w.store.transaction;
  w.store.transaction = (run) =>
    transaction((tx) =>
      run({
        ...tx,
        get: async (...paths) => {
          reads.push(...paths);
          return tx.get(...paths);
        },
        list: async (path, options) => {
          reads.push(path + '/*');
          return tx.list(path, options);
        },
      }),
    );
  const control = () => w.store.get(PUBLIC_STATE);
  const action = (action, extra = {}, user = 'owner') =>
    w.call('/admin/cabin-publication', user, { action, confirm: true, ...extra });
  const old = await w.publish();
  assert.equal(await w.store.get(publicCabinPath(old.id)), null);
  assert.equal(
    writes.some(({ path }) => path.startsWith('bookingPublic')),
    false,
  );
  assert.equal(
    reads.some((path) => path.startsWith('bookingPublic')),
    false,
  );
  assert.notEqual((await action('prepare')).status, 200);
  const offReads = apiReads.length;
  assert.deepEqual((await w.call('/admin/cabin-publication', 'owner')).data, {
    configured: false,
    prepared: null,
    ready: null,
    flights: [],
    more: false,
  });
  assert.equal(apiReads.length, offReads, 'disabled manual status has no Firestore reads');
  Object.assign(w.env, env);
  assert.equal((await action('prepare', {}, 'alice')).status, 403);
  assert.equal((await w.call('/admin/cabin-publication', 'alice')).status, 403);
  w.rows.set('staff/current', {
    people: [{ uid: 'staff-fixture', rights: ['schedule', 'requests'] }],
  });
  assert.equal((await w.call('/admin/cabin-publication', 'staff-fixture')).status, 403);
  assert.equal((await action('prepare', {}, 'staff-fixture')).status, 403);
  assert.equal(
    (await action('enable', { flights: [], expectedRevision: crypto.randomUUID() })).status,
    409,
  );
  assert.equal((await action('prepare')).data.ready, false);
  const flight = await w.publish({ date: '2027-01-11' });
  const path = publicCabinPath(flight.id);
  const read = () => w.store.get(path);
  const availability = async (id = flight.id) => {
    w.now += 3100;
    const result = await w.call('/availability?flight=' + id + '&events=1');
    assert.equal(result.status, 200, JSON.stringify(result));
    return result.data;
  };
  const empty = await read();
  assert.equal(empty.ready, true);
  assert.deepEqual(empty.occupied, []);
  assert.equal(await w.store.get('reservationFlights/' + flight.id), null);
  assert.equal((await availability()).events, undefined);
  const status = (await w.call('/admin/cabin-publication', 'owner')).data;
  assert.equal(status.prepared, true);
  assert.equal(status.ready, false);
  assert.deepEqual(
    status.flights.map((f) => f.id),
    [old.id, flight.id],
  );
  assert.doesNotMatch(JSON.stringify(status), /nickname|passenger|notes|callsign|seat|uid/);
  assert.equal((await action('enable')).status, 400, 'no legacy unverified enable path');
  assert.equal(
    (await action('enable', { flights: [], expectedRevision: status.revision })).status,
    400,
    'cannot omit eligible flights',
  );
  assert.equal(
    (await action('enable', { flights: [flight.id, flight.id], expectedRevision: status.revision }))
      .status,
    400,
  );
  assert.equal(
    (await action('enable', { flights: [flight.id], expectedRevision: crypto.randomUUID() }))
      .status,
    409,
  );
  assert.deepEqual(
    (await action('enable', { flights: [old.id], expectedRevision: status.revision })).data,
    { ready: false, verified: false, failed: [old.id] },
  );
  w.rows.set(path, { ...empty, occupied: ['12A'] });
  assert.deepEqual(
    (await action('enable', { flights: [flight.id], expectedRevision: status.revision })).data,
    { ready: false, verified: false, failed: [flight.id] },
  );
  assert.equal((await control()).ready, false);
  w.rows.set(path, empty);
  assert.deepEqual(
    (await action('enable', { flights: [flight.id], expectedRevision: status.revision })).data,
    { ready: true, verified: true, checked: 1 },
  );

  // Compare exact ordinary GET inventory with publication enabled and disabled.
  // Cache modes must be independent in both directions, including old tabs polling.
  const legacyQuery = '/availability?flight=' + flight.id;
  const beforeLegacy = apiReads.length;
  assert.equal((await w.call(legacyQuery)).data.events, undefined);
  const legacyReads = apiReads.slice(beforeLegacy);
  assert.ok(legacyReads.length > 0);
  assert.ok(
    !legacyReads.some(
      (path) => path.startsWith('bookingPublic') || path.startsWith('cabinOccupancy/'),
    ),
  );
  w.env.CABIN_OCCUPANCY_PUBLIC = 'false';
  w.now += 3100;
  const beforeDisabled = apiReads.length;
  assert.equal((await w.call(legacyQuery)).data.events, undefined);
  assert.deepEqual(apiReads.slice(beforeDisabled), legacyReads);
  w.env.CABIN_OCCUPANCY_PUBLIC = 'true';
  const beforeOptIn = apiReads.length;
  assert.equal((await w.call(legacyQuery + '&events=1')).data.events.token, empty.token);
  assert.deepEqual(
    apiReads
      .slice(beforeOptIn)
      .filter((path) => path.startsWith('bookingPublic') || path.startsWith('cabinOccupancy/')),
    [PUBLIC_STATE, publicCabinPath(flight.id), occupancyPath(flight.id)],
  );
  assert.equal((await w.call(legacyQuery)).data.events, undefined);
  w.now += 3100;
  assert.equal((await w.call(legacyQuery + '&events=1')).data.events.token, empty.token);
  assert.equal((await w.call(legacyQuery + '&events=2')).data.events, undefined);
  assert.equal((await w.call(legacyQuery)).data.events, undefined);
  const beforeUnspecified = apiReads.length;
  assert.equal((await w.call('/availability?events=1')).data.events, undefined);
  assert.ok(
    !apiReads
      .slice(beforeUnspecified)
      .some((path) => path.startsWith('bookingPublic') || path.startsWith('cabinOccupancy/')),
  );
  assert.equal((await availability()).events.token, empty.token);
  assert.equal((await availability(old.id)).events, undefined);
  assert.deepEqual((await action('backfill', { flight: old.id })).data, { ready: true, count: 0 });
  assert.equal((await availability(old.id)).events.mode, 'scheduled');
  // No-op transactions, heartbeat-only state and idle scheduler do not read/write public state.
  const snapshotReads = reads.length,
    snapshotWrites = writes.length;
  const store = withCabinOccupancy(w.store, true, publicationConfig(w.env));
  await store.transaction((tx) => {
    liveMetadataChanged(
      tx,
      { id: flight.id, phase: 'gate', telemetryTime: 1 },
      { id: flight.id, phase: 'gate', telemetryTime: 2 },
    );
    return { result: null, writes: [] };
  });
  await settleSchedule({ store, now: w.now, observed: true });
  assert.deepEqual(
    reads.slice(snapshotReads).filter((path) => path.startsWith('bookingPublic')),
    [],
  );
  assert.deepEqual(
    writes.slice(snapshotWrites).filter(({ path }) => path.startsWith('bookingPublic')),
    [],
  );
  const before = await control();
  const input = await w.input(flight.id, '12A', 'Alice');
  const booked = await w.call('/reservations', 'alice', input);
  assert.equal(booked.status, 200);
  const projection = await read(),
    privateSnapshot = await w.store.get(occupancyPath(flight.id));
  assert.deepEqual(projection.occupied, ['12A']);
  assert.equal(projection.cabinEpoch, privateSnapshot.epoch);
  assert.equal(projection.revision, privateSnapshot.revision);
  assert.equal((await control()).revision, before.revision);
  assert.doesNotMatch(JSON.stringify(projection), /Alice|uid|passenger|reference|email|name/i);
  assert.notEqual(projection.token, empty.token);
  assert.equal((await w.call('/reservations', 'alice', input)).status, 200);
  assert.deepEqual(await read(), projection);
  const liveResult = await availability();
  assert.equal(liveResult.passengers['12A'], 'Alice Test');
  assert.equal(liveResult.events.token, projection.token);
  const oldRevision = (await control()).revision;
  assert.equal((await w.call('/admin/settings', 'owner', { discountPercent: 50 })).status, 200);
  const discountRevision = (await control()).revision;
  assert.notEqual(discountRevision, oldRevision);
  assert.equal((await availability()).discountPercent, 50);
  assert.equal((await w.call('/admin/settings', 'owner', { discountPercent: 50 })).status, 200);
  assert.equal((await control()).revision, discountRevision);
  assert.equal(
    (await w.call('/admin/top/hide', 'owner', { id: 'alice', hidden: true })).status,
    200,
  );
  assert.notEqual((await control()).revision, discountRevision);
  assert.equal((await availability()).passengers['12A'], undefined);
  const beforeMove = await read();
  assert.equal((await w.admin('save', { ...flight, time: '16:00', confirmed: 1 })).status, 200);
  assert.equal(new Date((await read()).expiresAt).getTime(), Date.parse('2027-01-11T16:00Z'));
  assert.notEqual((await read()).token, beforeMove.token);
  assert.deepEqual((await read()).occupied, ['12A']);
  const beforeType = await read();
  assert.equal(
    (await w.admin('save', { ...flight, time: '16:00', aircraft: 'A320', confirmed: 1 })).status,
    200,
  );
  assert.equal((await read()).aircraft, 'A320');
  assert.notEqual((await read()).token, beforeType.token);
  assert.equal((await availability()).events.token, (await read()).token);
  const [next] = await w.valid('alice');
  assert.equal(
    (await w.call('/admin/ticket/cancel', 'owner', { reference: next.reference })).status,
    200,
  );
  assert.deepEqual((await read()).occupied, []);
  // An untrusted or corrupted public state cannot negotiate even if the authoritative API works.
  const good = await read();
  w.rows.set(path, { ...good, occupied: ['PRIVATE NAME'] });
  assert.equal((await availability()).events, undefined);
  assert.equal((await action('backfill', { flight: flight.id })).data.ready, true);
  assert.ok((await availability()).events);
  w.rows.set('liveFlight/current', {
    id: flight.id,
    status: 'planned',
    departsAt: w.scheduled(flight.id).departsAt,
    departure: 'LIRN',
    arrival: 'EGLL',
    aircraft: 'A320',
    callsign: 'TEST',
    boardingClosed: false,
  });
  assert.equal((await availability()).events, undefined, 'live/collector sale does not negotiate');
  w.rows.delete('liveFlight/current');
  assert.ok((await availability()).events);
  assert.equal((await action('revoke')).data.ready, false);
  assert.equal((await availability()).events, undefined);
  assert.equal(
    (await action('enable', { flights: [flight.id], expectedRevision: (await control()).revision }))
      .data.ready,
    true,
  );
  w.env.CABIN_OCCUPANCY_EPOCH = crypto.randomUUID();
  assert.equal((await availability()).events, undefined, 'mismatched rollout cannot negotiate');
  assert.equal(
    (await w.admin('end', { id: flight.id, status: 'cancelled', confirmed: 0 })).status,
    200,
  );
  assert.equal(await read(), null);
  assert.equal(
    (await control()).ready,
    false,
    'a meaningful incompatible writer event revokes control',
  );
  console.log(
    'PASS: public cabin disabled/readiness, empty/first purchase, replay, metadata, cancel, expiry, incompatible rollout and live fallback',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
