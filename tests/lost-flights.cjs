const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');
const { memoryD1 } = require('./helpers/memory-d1.cjs');

// TCS-LOGIC-14 to 21 (#470): nothing is lost when a connection drops or another flight follows.
(async () => {
  const world = await bookingWorld();
  const at = (value) => Date.parse(value + ':00Z');
  const MIDDLE = [46.2, 7.1];
  const plane = {
    action: 'save',
    aircraft: 'A321',
    registration: 'I-DKOA',
    location: 'LIRN',
    simulator: 'MSFS 2024',
    hours: '10',
    flights: '3',
  };
  const fleetOf = async (w) => (await w.call('/admin/fleet', 'owner')).data.aircraft;
  // Without opening the cabinet, which also counts the hours.
  const hours = (w, uid) =>
    [...w.rows.keys()].filter((key) => key.startsWith(`reservationUsers/${uid}/journeys/`));

  // The flight to EGLL leaves with Anna and I-DKOA and is lost over the Alps.
  const lost = async () => {
    const w = world();
    const [{ id: aircraft }] = (await w.call('/admin/fleet', 'owner', plane)).data.aircraft;
    const flight = await w.publish({ airframe: aircraft });
    assert.equal((await w.buy('anna', flight.id, '12A')).status, 200);
    w.now = at('2027-01-10T13:50');
    w.fly('LIRN', 0, 200);
    await w.minute();
    w.fly('LIRN', 15, 200);
    await w.minute();
    w.fly(MIDDLE, 430, 34_000);
    await w.minute(3);
    w.offline();
    await w.minute(12);
    assert.equal(w.live().status, 'uncertain');
    return { w, flight, id: flight.id, aircraft };
  };

  // 14: another flight is flown before the owner enters the landing of the lost one. Both give
  // hours, both are in the log and both count for the aircraft.
  {
    const { w, id, aircraft } = await lost();
    const route = { departure: 'EGLL', arrival: 'LIRN' };
    await w.publish({ ...route, date: '2027-01-11', time: '10:30', airframe: aircraft });
    w.now = at('2027-01-11T10:00');
    w.logon = undefined;
    await w.complete(route, 'LIRN', 'EGLL');
    const second = w.live().id;
    assert.equal(w.live().status, 'completed');
    const answer = await w.admin('end', {
      id,
      status: 'completed',
      blockOnAt: at('2027-01-10T16:30'),
    });
    assert.equal(answer.status, 200, JSON.stringify(answer.data));
    await w.minute(5);
    assert.equal(hours(w, 'anna').length, 1, 'the hours of the lost flight');
    const log = w.rows.get('flightLog/state');
    assert.deepEqual([...log.known].sort(), [id, second].sort());
    const [item] = await fleetOf(w);
    assert.equal(item.flights, 5);
    assert.equal(item.location, 'LIRN', 'the landing of the later flight');
    const before = structuredClone([...w.rows]);
    await w.minute(3);
    const credits = (rows) => rows.find(([key]) => key === 'flightTracker/credits');
    assert.deepEqual(credits([...w.rows]), credits(before), 'nothing is queued again');
  }

  // 15: manual completion counts the landing; cancellation just frees the aircraft.
  for (const [action, input] of [
    ['end', { status: 'completed' }],
    ['end', { status: 'cancelled', confirmed: 1 }],
  ]) {
    const { w, id, aircraft } = await lost();
    const answer = await w.admin(action, { id, ...input });
    assert.equal(answer.status, 200, JSON.stringify(answer.data));
    await w.minute(2);
    assert.equal(w.rows.get('fleet/current').open, null);
    const [item] = await fleetOf(w);
    assert.equal(item.location, input.status === 'completed' ? 'EGLL' : 'LIRN');
    const removed = await w.call('/admin/fleet', 'owner', { action: 'remove', id: aircraft });
    assert.equal(removed.status, 200, JSON.stringify(removed.data));
  }

  // 16: a form of an aircraft that was opened before the landing does not take the hours back.
  {
    const w = world();
    const [item] = (await w.call('/admin/fleet', 'owner', plane)).data.aircraft;
    const aircraft = item.id;
    await w.publish({ airframe: aircraft });
    w.now = at('2027-01-10T13:50');
    await w.complete();
    const [flown] = await fleetOf(w);
    assert.equal(flown.flights, 4);
    const old = { ...plane, id: item.id };
    const refused = await w.call('/admin/fleet', 'owner', { ...old, seen: 0 });
    assert.equal(refused.data.error, 'flown');
    assert.equal((await fleetOf(w))[0].flights, 4);
    const input = { ...old, flights: '9', seen: flown.lastFlightAt };
    assert.equal((await w.call('/admin/fleet', 'owner', input)).status, 200);
  }

  // 17: the plan of SimBrief is of the former route.
  {
    const w = world();
    const flight = await w.publish();
    const path = 'flightBriefings/' + flight.id;
    w.rows.set(path, { flight: flight.id, departure: 'LIRN', arrival: 'EGLL' });
    await w.admin('save', { ...flight, note: 'another note' });
    assert.ok(w.rows.has(path), 'the route is the same');
    assert.equal((await w.admin('save', { ...flight, arrival: 'LFPG' })).status, 200);
    assert.ok(!w.rows.has(path));
  }

  // 18: the connection is lost at the stand. The sale goes on and the flight stays the same.
  {
    const w = world();
    const { id } = await w.publish();
    assert.equal((await w.buy('anna', id, '12A')).status, 200);
    w.now = at('2027-01-10T12:30');
    w.fly('LIRN', 0, 200);
    await w.minute(2);
    assert.equal(w.live().id, id);
    w.offline();
    for (const [minutes, uid, seat] of [
      [5, 'bob', '12B'],
      [15, 'cara', '12C'],
    ]) {
      await w.minute(minutes);
      const { flights } = (await w.call('/schedule')).data;
      assert.equal(flights.find((flight) => flight.id === id).bookable, true);
      const bought = await w.buy(uid, id, seat);
      assert.equal(bought.status, 200, JSON.stringify(bought.data));
    }
    w.logon = undefined;
    w.fly('LIRN', 0, 200);
    await w.minute(2);
    assert.deepEqual([w.live().id, w.live().status], [id, 'active']);
    await w.complete();
    await w.minute(3);
    for (const uid of ['anna', 'bob', 'cara']) assert.equal(hours(w, uid).length, 1, uid);
  }

  // 19: the same without the planner: the ticket goes with the aircraft, another route does not.
  {
    const start = async () => {
      const w = world();
      w.now = at('2027-01-10T12:30');
      w.fly('LIRN', 0, 200);
      await w.minute(2);
      const { id } = w.live();
      assert.equal((await w.buy('anna', id, '12A')).status, 200);
      w.offline();
      await w.minute(20);
      assert.equal(w.live().status, 'uncertain');
      w.logon = undefined;
      return { w, id };
    };
    const { w, id } = await start();
    w.fly('LIRN', 0, 200);
    await w.minute(2);
    assert.equal(w.live().id, id);
    await w.complete();
    await w.minute(3);
    assert.equal(hours(w, 'anna').length, 1);
    for (const route of [{ arrival: 'LFPG' }, { aircraft_short: 'B738' }]) {
      const other = await start();
      other.w.fly('LIRN', 0, 200, route);
      await other.w.minute(2);
      assert.notEqual(other.w.live().id, other.id);
    }
  }

  // 20: the flight that «Кто на борту» shows by itself.
  {
    const { nearestSold, stateOf } = await import('../src/admin/on-board.js');
    const now = at('2026-12-30T11:40');
    const seen = (status, telemetryTime, blockOffAt) =>
      stateOf({ status, telemetryTime, blockOffAt }, now);
    assert.equal(stateOf(null, now), '');
    assert.equal(seen('planned', now), 'on');
    assert.equal(seen('active', now, now - 1), 'on');
    assert.equal(seen('uncertain', now - 3600_000, now - 7200_000), 'on', 'lost in the air');
    assert.equal(seen('uncertain', now - 3600_000), '', 'lost before it moved');
    assert.equal(seen('uncertain', at('2026-12-23T18:00'), at('2026-12-23T17:00')), '');
    assert.equal(seen('completed', now - 3600_000, now - 7200_000), 'past');
    assert.equal(seen('completed', at('2026-12-28T18:00'), at('2026-12-28T17:00')), '');
    const plan = (id, departsAt, tickets, status = 'published') => ({
      ...{ id, departsAt, status },
      ...(tickets ? { tickets } : {}),
    });
    const flights = [plan('c', 3, 2), plan('a', 1), plan('b', 2, 1), plan('d', 0, 4, 'cancelled')];
    assert.equal(nearestSold(flights).id, 'b');
    assert.equal(nearestSold([plan('a', 1)]), undefined);
  }

  // 21: «Регистрация открыта» only for a flight that is sold.
  {
    const { scanFlight } = await import('../telegram-notifier/flight-notices.js');
    const id = '11111111-2222-3333-4444-555555555555';
    const now = at('2027-01-10T12:30');
    const value = (data) => {
      if (Array.isArray(data)) return { arrayValue: { values: data.map(value) } };
      if (typeof data === 'object') return { mapValue: { fields: fields(data) } };
      if (typeof data === 'boolean') return { booleanValue: data };
      return typeof data === 'number' ? { integerValue: String(data) } : { stringValue: data };
    };
    const fields = (data) =>
      Object.fromEntries(Object.entries(data).map(([key, item]) => [key, value(item)]));
    const route = { departure: 'LIRN', arrival: 'EGLL', aircraft: 'A321' };
    const live = { id, status: 'planned', phase: 'unknown', callsign: 'DKO1', ...route };
    const announced = async (status, sheets = []) => {
      const { db, sqlite } = await memoryD1();
      sqlite.prepare("INSERT INTO email_links VALUES ('anna', 'a@example.com', 'ru', 'x')").run();
      const flight = { id, status, departsAt: now + 3600_000, ...route };
      const documents = {
        'liveFlight/current': { ...live, telemetryTime: now, departsAt: now + 3600_000 },
        'flightChecklists/current': { sheets },
        ...(status ? { 'flightSchedule/current': { updatedAt: now, flights: [flight] } } : {}),
      };
      const firestore = async (url) => {
        if (url.endsWith(':runQuery')) return Response.json([]);
        const path = Object.keys(documents).find((key) => url.endsWith('/' + key));
        return path
          ? Response.json({ fields: fields(documents[path]) })
          : new Response('{}', { status: 404 });
      };
      await scanFlight(db, 'token', firestore, now);
      return sqlite.prepare('SELECT kind FROM email_delivery').all().length;
    };
    assert.equal(await announced('published'), 1);
    assert.equal(await announced(''), 1, 'a flight outside the planner');
    for (const status of ['draft', 'scheduled', 'cancelled'])
      assert.equal(await announced(status), 0, status);
    assert.equal(await announced('published', [{ id, signed: { at: now } }]), 0, 'released');
    const withdrawn = [{ id, signed: { at: now, void: true } }];
    assert.equal(await announced('published', withdrawn), 1, 'the release is withdrawn');
  }
  console.log(
    'PASS: lost connections, two landings, the aircraft, the plan and the sale at the stand',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
