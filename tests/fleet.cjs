const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-FLT-01 to 04: the fleet of individual aircraft (DA-FR-200, 201, 203, 204).
(async () => {
  const world = await bookingWorld();
  const at = (value) => Date.parse(value + ':00Z');
  const fleetOf = async (w) => {
    w.now += 60_000;
    return (await w.call('/fleet')).data.aircraft;
  };
  const change = (w, action, input, user = 'owner') =>
    w.call('/admin/fleet', user, { action, ...input });
  const reg = (value) => ({ remarks: `PBN/A1B1 DOF/270110 REG/${value} EET/EGTT0100 RMK/TCAS` });
  const land = async (w, route, to, from) => {
    await w.complete({ ...(from ? { departure: from, arrival: to } : {}), ...route }, to, from);
    w.offline();
    w.logon = undefined;
    await w.minute(12);
  };
  const block = (w, flight) => {
    const { blockOffAt, blockOnAt } = w.rows.get('flightHistory/' + flight);
    return blockOnAt - blockOffAt;
  };

  // TCS-FLT-01: two flights of one aircraft.
  {
    const w = world();
    assert.deepEqual(await fleetOf(w), []);
    w.fly('LIRN', 0, 200, reg('EIDKO'));
    await w.minute();
    let [item] = await fleetOf(w);
    assert.deepEqual(
      [item.registration, item.aircraft, item.state, item.route, item.location, item.flights],
      ['EIDKO', 'A321', 'flying', ['LIRN', 'EGLL'], 'LIRN', 0],
    );
    await land(w, reg('EIDKO'));
    [item] = await fleetOf(w);
    const [first] = item.log;
    assert.deepEqual([item.state, item.location, item.flights], ['active', 'EGLL', 1]);
    assert.equal(item.durationMs, block(w, first.id));
    assert.ok(item.durationMs > 0);
    await land(w, reg('EI-DKO'), 'EHAM', 'EGLL');
    const [after, ...others] = await fleetOf(w);
    assert.deepEqual(others, [], 'the hyphen makes no other aircraft');
    assert.deepEqual([after.location, after.flights, after.log.length], ['EHAM', 2, 2]);
    assert.equal(after.durationMs, item.durationMs + block(w, after.log[0].id));
    const saved = structuredClone(w.rows.get('fleet/current'));
    await w.minute(5);
    assert.deepEqual(w.rows.get('fleet/current'), saved, 'counted once');
    assert.ok(!Object.hasOwn(after, 'createdAt'));
  }

  // TCS-FLT-02.
  {
    const w = world();
    await land(w, reg('EIDKO'), 'EGKK');
    const [diverted] = await fleetOf(w);
    assert.equal(diverted.location, 'EGKK');
    // The start was missed: the flight is first seen in the air.
    w.fly([48, 5], 430, 34_000, reg('EIDKO'));
    await w.minute(2);
    w.fly('EGLL', 0, 80, reg('EIDKO'));
    await w.minute(8);
    const [missed] = await fleetOf(w);
    assert.deepEqual([missed.location, missed.flights], ['EGLL', 2]);
    assert.deepEqual([missed.durationMs, missed.log[0].durationMs], [diverted.durationMs, 0]);
    w.offline();
    w.logon = undefined;
    await w.minute(12);
    await land(w, { ...reg('EIDKO'), aircraft_short: 'B77W' });
    assert.deepEqual((await fleetOf(w)).map(({ id }) => id).sort(), ['EIDKO-A321', 'EIDKO-B77W']);
    // Without a registration nothing is counted.
    const before = await fleetOf(w);
    await land(w, {});
    await land(w, { remarks: 'REG/ZZ DOF/270110' });
    assert.deepEqual(await fleetOf(w), before);
  }
  {
    // A flight that is closed without an arrival.
    const w = world();
    w.fly('LIRN', 0, 200, reg('EIDKO'));
    await w.minute(2);
    const { id } = w.live();
    for (const path of ['liveFlight/current', 'flightHistory/' + id])
      w.rows.set(path, { ...w.rows.get(path), status: 'closed' });
    w.offline();
    await w.minute(2);
    const [item] = await fleetOf(w);
    assert.deepEqual([item.state, item.flights, item.location], ['active', 0, 'LIRN']);
  }

  // TCS-FLT-04: only the owner keeps the fleet.
  const own = { registration: 'n-401dz', aircraft: 'A339', location: 'phnl', name: ' Neo ' };
  {
    const w = world();
    for (const [user, status] of [
      ['anna', 403],
      ['', 401],
    ]) {
      assert.equal((await change(w, 'save', own, user)).status, status);
      assert.equal((await w.call('/admin/fleet', user)).status, status);
    }
    const refusals = {
      registration: { registration: 'N 401' },
      aircraft: { aircraft: '?' },
      airport: { location: 'XXXX' },
      hours: { hours: '41,5' },
      flights: { flights: '-1' },
      invalid: { name: 'x'.repeat(41) },
      identity: { id: 'N401DZ-A339' },
    };
    for (const [error, input] of Object.entries(refusals))
      assert.equal((await change(w, 'save', { ...own, ...input })).data.error, error);
    assert.equal((await change(w, 'remove', { id: 'x' })).data.error, 'notFound');
    assert.equal(w.rows.size, 0, 'nothing is written');
    const saved = await change(w, 'save', { ...own, hours: '41:20', flights: '6' });
    assert.equal(saved.status, 200);
    const [item] = await fleetOf(w);
    assert.deepEqual(
      [item.id, item.registration, item.name, item.location, item.durationMs, item.flights],
      ['N401DZ-A339', 'N-401DZ', 'Neo', 'PHNL', 2480 * 60_000, 6],
    );
    assert.equal((await change(w, 'save', own)).data.error, 'known');
    const { id } = item;
    const other = { ...own, id, registration: 'N402DZ' };
    assert.equal((await change(w, 'save', other)).data.error, 'identity');
    const edit = { ...own, id, registration: 'N401DZ', hours: '42', flights: '7' };
    assert.equal((await change(w, 'save', { ...edit, stored: true })).status, 200);
    const [stored] = await fleetOf(w);
    assert.deepEqual([stored.registration, stored.state, stored.flights], ['N401DZ', 'stored', 7]);
    const log = [...w.rows].filter(([key]) => key.startsWith('adminLog/'));
    assert.deepEqual(
      log.map(([, { action, target }]) => [action, target]),
      [
        ['fleet-save', id],
        ['fleet-save', id],
      ],
    );
    assert.equal((await change(w, 'remove', { id })).status, 200);
    assert.deepEqual(await fleetOf(w), []);
  }

  // TCS-FLT-03: a planned flight has an aircraft.
  {
    const w = world();
    const airframe = 'EIDKO-A321';
    const plane = { registration: 'EI-DKO', aircraft: 'A321', location: 'EHAM' };
    assert.equal((await change(w, 'save', plane)).status, 200);
    const plan = (input) =>
      w.admin('save', {
        ...{ time: '14:00', aircraft: 'A321', status: 'published', airframe },
        ...{ callsign: '', note: '', ...input },
      });
    const home = { date: '2027-01-10', departure: 'EHAM', arrival: 'LIRN' };
    let answer = await plan(home);
    assert.deepEqual([answer.status, answer.data.away], [200, undefined]);
    // After that flight it stands in Naples.
    answer = await plan({ date: '2027-01-11', departure: 'LIRN', arrival: 'EGLL' });
    assert.equal(answer.data.away, undefined);
    answer = await plan({ date: '2027-01-09', departure: 'EGLL', arrival: 'LIRN' });
    assert.deepEqual([answer.status, answer.data.away], [200, 'EHAM']);
    const { flights } = (await w.call('/schedule')).data;
    assert.ok(flights.every(({ registration }) => registration === 'EI-DKO'));
    assert.ok(flights.every((flight) => !Object.hasOwn(flight, 'airframe')));
    assert.equal((await plan({ ...home, aircraft: 'A320' })).data.error, 'airframeType');
    assert.equal((await plan({ ...home, airframe: 'NONE-A321' })).data.error, 'airframe');
    const edit = { ...plane, id: airframe };
    assert.equal((await change(w, 'save', { ...edit, stored: true })).data.error, 'planned');
    assert.equal((await change(w, 'remove', { id: airframe })).data.error, 'planned');
    const spare = { registration: 'EI-OLD', aircraft: 'A321', location: 'LIRN', stored: true };
    await change(w, 'save', spare);
    assert.equal((await plan({ ...home, airframe: 'EIOLD-A321' })).data.error, 'stored');
    // The planner knows the aircraft when the filed plan does not name it.
    const next = w.rows
      .get('flightSchedule/current')
      .flights.find(({ departsAt }) => departsAt === at('2027-01-11T14:00'));
    w.now = at('2027-01-11T14:00');
    await land(w, {});
    const [flown] = await fleetOf(w);
    assert.deepEqual([flown.id, flown.location, flown.log[0].id], [airframe, 'EGLL', next.id]);
  }
  {
    // A filed type takes the aircraft off the flight.
    const w = world();
    await change(w, 'save', { registration: 'EI-DKO', aircraft: 'A321', location: 'LIRN' });
    const { id } = await w.publish({ airframe: 'EIDKO-A321' });
    assert.equal(w.scheduled(id).registration, 'EI-DKO');
    w.now = at('2027-01-10T12:00');
    w.file({ aircraft_short: 'A320' });
    await w.minute();
    const { aircraft, airframe, registration } = w.scheduled(id);
    assert.deepEqual([aircraft, airframe, registration], ['A320', undefined, undefined]);
  }
  console.log('PASS: individual aircraft follow their flights, are planned and kept by the owner');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
