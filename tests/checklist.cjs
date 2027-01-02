const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-CHECK-01 to 04: the checklist and the mark «Допущен» (DA-FR-285 to 288).
(async () => {
  const world = await bookingWorld();
  const { PUBLIC_STATE, publicCabinPath } = await import('../booking-service/cabin-publication.js');
  const { POINTS } = await import('../src/data/checklist.js');
  const { ROLES } = await import('../src/data/rights.js');
  const prepared = async () => {
    const w = world();
    Object.assign(w.env, {
      CABIN_OCCUPANCY_SHADOW: 'true',
      CABIN_OCCUPANCY_PUBLIC: 'true',
      CABIN_OCCUPANCY_EPOCH: crypto.randomUUID(),
    });
    const control = (action, extra = {}) =>
      w.call('/admin/cabin-publication', 'owner', { action, confirm: true, ...extra });
    assert.equal((await control('prepare')).data.ready, false);
    const { revision } = (await w.call('/admin/cabin-publication', 'owner')).data;
    assert.equal(
      (await control('enable', { expectedRevision: revision, flights: [] })).data.ready,
      true,
    );
    const flight = await w.publish();
    for (const [uid, seat] of [
      ['anna', '10A'],
      ['bob', '10B'],
      ['carl', '10C'],
    ])
      assert.equal((await w.buy(uid, flight.id, seat)).status, 200);
    const join = async (uid, rights) => {
      const { token } = (
        await w.call('/admin/staff', 'owner', { action: 'invite', name: 'Marco Rossi', rights })
      ).data;
      await w.call('/staff/invitation', uid, { token, accept: true });
    };
    await join('marco', ROLES.supervisor);
    await join('dora', ['checklist']);
    const plan = {
      ...{ generatedAt: w.now - 60_000, units: 'kgs', departure: 'LIRN', arrival: 'EGLL' },
      ...{ aircraft: 'A321', registration: '', passengers: 3, fuel: { ramp: 8400, burn: 5200 } },
      ...{ departsAt: w.scheduled(flight.id).departsAt, blockMinutes: 165 },
      weights: { zfw: [60_000, 73_800], tow: [68_200, 93_500], ldw: [63_000, 77_800] },
    };
    w.rows.set('flightBriefings/' + flight.id, plan);
    const read = async (user = 'marco') =>
      (await w.call('/admin/checklist?flight=' + flight.id, user)).data;
    const send = async (action, input = {}, user = 'marco') => {
      const { updatedAt } = (await read()).sheet;
      return w.call('/admin/checklist', user, { id: flight.id, action, updatedAt, ...input });
    };
    // No VATSIM plan and no registration yet: these points need a remark.
    const full = { done: POINTS, aboard: 3, fuel: 8600, remark: 'Борт назначат позже' };
    const visible = async () => {
      w.now += 31_000;
      const row = (await w.call('/schedule')).data.flights.find(({ id }) => id === flight.id);
      const [ticket] = await w.tickets('anna');
      assert.equal(row.released, ticket.released);
      assert.ok(!/Marco|remark|aboard|8600/.test(JSON.stringify(row)));
      // The name stands only on the ticket (DA-FR-322).
      assert.ok(!/remark|aboard|8600/.test(JSON.stringify(ticket)));
      return row.released === true;
    };
    return { w, flight, plan, read, send, full, visible };
  };

  // TCS-CHECK-01.
  const { w, flight, read, send, full, visible } = await prepared();
  const missing = async (input) => {
    const { status, data } = await send('release', input);
    assert.deepEqual([status, data.error], [400, 'incomplete']);
    return data.missing;
  };
  assert.deepEqual(await missing({}), [...POINTS, 'aboard', 'fuel', 'remark']);
  for (const point of POINTS)
    assert.deepEqual(await missing({ ...full, done: POINTS.filter((x) => x !== point) }), [point]);
  assert.deepEqual(await missing({ ...full, aboard: undefined }), ['aboard']);
  assert.deepEqual(await missing({ ...full, fuel: undefined }), ['fuel']);

  // TCS-CHECK-02.
  assert.deepEqual(await missing({ ...full, aboard: 4 }), ['aboardOver']);
  assert.deepEqual(await missing({ ...full, remark: ' ' }), ['remark']);
  assert.deepEqual(await missing({ ...full, fuel: 8399 }), ['fuelLow']);
  assert.deepEqual(await missing({ ...full, fuel: 33_701 }), ['overweight']);
  for (const wrong of [
    { aboard: 1.5 },
    { fuel: -1 },
    { fuel: '8600' },
    { remark: 'a'.repeat(501) },
  ])
    assert.equal((await send('save', { ...full, ...wrong })).data.error, 'invalid');

  // Entries stay, and two people do not overwrite each other.
  assert.equal((await send('save', { done: ['ice'], aboard: 2 }, 'dora')).status, 200);
  assert.deepEqual((await read()).sheet.done, ['ice']);
  const old = await w.call('/admin/checklist', 'marco', {
    id: flight.id,
    action: 'save',
    done: [],
  });
  assert.equal(old.data.error, 'changed');
  assert.equal((await send('release', full, 'dora')).data.error, 'releaseRight');

  // TCS-CHECK-04.
  assert.equal(await visible(), false);
  const beforeRelease = await w.store.get(PUBLIC_STATE);
  const { data } = await send('release', { ...full, aboard: 2 });
  assert.equal(await w.store.get(publicCabinPath(flight.id)), null);
  assert.notEqual((await w.store.get(PUBLIC_STATE)).revision, beforeRelease.revision);
  assert.deepEqual([data.released, data.signed.name, data.withdrawn], [true, 'Marco Rossi', []]);
  assert.equal(await visible(), true);
  // A signed release must still close the sale, and the same timetable is needed just once.
  const realGet = w.store.get;
  const availabilityReads = [];
  w.store.get = async (path) => {
    availabilityReads.push(path);
    return realGet(path);
  };
  try {
    w.now += 3001;
    const closed = await w.call('/availability?flight=' + flight.id);
    assert.deepEqual([closed.status, closed.data.error], [409, 'closed']);
    assert.equal(availabilityReads.filter((path) => path === 'flightSchedule/current').length, 1);
    assert.ok(availabilityReads.includes('flightChecklists/current'));
  } finally {
    w.store.get = realGet;
  }
  assert.equal((await send('save', full)).data.error, 'released');
  const states = (await w.call('/admin/checklist', 'marco')).data.flights;
  assert.deepEqual([states.length, states[0].state, states[0].tickets], [1, 'released', 3]);
  assert.equal((await send('withdraw', {}, 'dora')).data.error, 'releaseRight');
  assert.equal((await send('withdraw')).data.released, false);
  assert.deepEqual((await w.store.get(publicCabinPath(flight.id))).occupied, ['10A', '10B', '10C']);
  assert.equal(await visible(), false);
  assert.deepEqual((await read()).sheet.done, POINTS, 'the entries stay');

  // TCS-CHECK-03.
  const cases = {
    tickets: async (x) => {
      // The release closes the sale (DA-FR-335): only a cancellation changes the tickets.
      assert.equal((await x.w.buy('dan', x.flight.id, '10D')).status, 400);
      const [{ reference }] = await x.w.valid('anna');
      assert.equal((await x.w.call('/admin/ticket/cancel', 'owner', { reference })).status, 200);
    },
    time: (x) => x.w.publish({ ...x.flight, time: '15:00', confirmed: 3 }),
    type: (x) => x.w.publish({ ...x.flight, aircraft: 'A320', confirmed: 3 }),
    registration: async (x) => {
      const save = { action: 'save', registration: 'EI-DKO', aircraft: 'A321', location: 'LIRN' };
      const fleet = (await x.w.call('/admin/fleet', 'owner', { ...save, simulator: '' })).data;
      await x.w.publish({ ...x.flight, airframe: fleet.aircraft[0].id });
    },
    plan: async (x) =>
      x.w.rows.set('flightBriefings/' + x.flight.id, { ...x.plan, generatedAt: x.w.now }),
  };
  for (const [name, change] of Object.entries(cases)) {
    const x = await prepared();
    assert.equal((await x.send('release', x.full)).data.released, true, name);
    assert.equal(await x.visible(), true);
    await change(x);
    const after = await x.read();
    assert.deepEqual([after.released, after.withdrawn], [false, [name]], name);
    assert.equal((await x.w.call('/admin/checklist', 'marco')).data.flights[0].state, 'withdrawn');
    x.w.now += 31_000;
    const row = (await x.w.call('/schedule')).data.flights[0];
    assert.equal(row.released, undefined, name);
    assert.equal((await x.send('save', x.full)).data.released, false);
    // A document changed after that does not become valid again by itself.
    x.w.rows.set('flightBriefings/' + x.flight.id, x.plan);
    assert.equal((await x.read()).released, false);
  }

  // Without a plan a remark is needed; after the departure the document is closed.
  const y = await prepared();
  y.w.rows.delete('flightBriefings/' + y.flight.id);
  assert.deepEqual((await y.send('release', { ...y.full, remark: '' })).data.missing, ['remark']);
  assert.equal((await y.send('release', y.full)).data.released, true);
  await y.w.call('/admin/schedule', 'owner', {
    ...{ action: 'end', id: y.flight.id, status: 'cancelled', confirmed: 3 },
  });
  assert.equal((await y.w.call('/admin/checklist?flight=' + y.flight.id, 'marco')).status, 400);
  assert.equal((await y.w.call('/admin/checklist', 'marco')).data.flights.length, 0);

  // The name leaves the signature with the data of the person (DA-FR-290).
  await send('release', full);
  w.store.removePassenger = async () => {};
  await w.call('/data-removal', 'marco', { confirm: true });
  assert.ok(!JSON.stringify(w.rows.get('flightChecklists/current')).includes('Marco'));
  assert.equal(await visible(), true, 'the release stays');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
