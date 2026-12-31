const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-LOGIC-01 to 11 (#450): a button of «Админка» does what it says. Each block is a row of the
// table in docs/ARCHITECTURE_DIAGRAMS.md. Bought before the plan is filed, 10 January, 14:00 UTC.
(async () => {
  const world = await bookingWorld();
  const at = (value) => Date.parse(value + ':00Z');
  const MIDDLE = [46.2, 7.1];
  const filed = async (tickets = []) => {
    const w = world();
    const flight = await w.publish();
    for (const [uid, seat] of tickets)
      assert.equal((await w.buy(uid, flight.id, seat)).status, 200);
    w.now = at('2027-01-10T12:30');
    w.file();
    await w.minute();
    assert.deepEqual([w.live().id, w.live().status], [flight.id, 'planned']);
    return { w, flight, id: flight.id };
  };
  const refused = async (answer, error) => {
    const { status, data } = await answer;
    assert.ok(status >= 400);
    assert.equal(data.error, error);
  };
  const inTheAir = async (tickets) => {
    const x = await filed(tickets);
    x.w.fly('LIRN', 0, 200);
    await x.w.minute();
    x.w.fly('LIRN', 15, 200);
    await x.w.minute();
    x.w.fly(MIDDLE, 430, 34_000);
    await x.w.minute(3);
    assert.deepEqual([x.w.live().status, x.w.scheduled(x.id).status], ['active', 'departed']);
    return x;
  };
  const land = async (w) => {
    w.fly([51.57, -0.36], 200, 3000);
    await w.minute(2);
    w.fly('EGLL', 0, 80);
    await w.minute(8);
  };
  const states = async (w, uid) => (await w.tickets(uid)).map(({ status = 'valid' }) => status);

  // 01: a withdrawn flight is not sold although its plan stays filed. Published again, it is.
  for (const status of ['draft', 'scheduled']) {
    const { w, flight, id } = await filed();
    const input = await w.input(id, '12A', 'anna');
    assert.equal((await w.admin('save', { ...flight, status })).status, 200);
    w.now += 61_000;
    await refused(w.call('/availability'), 'closed');
    await refused(w.call('/reservations', 'anna', input), 'closed');
    await w.minute();
    assert.equal(w.scheduled(id).status, status);
    await w.admin('save', flight);
    assert.equal((await w.buy('anna', id, '12A')).status, 200, 'on sale again');
  }

  // 02: a published flight is first withdrawn; when it is deleted nothing is left on sale.
  {
    const { w, flight, id } = await filed();
    await refused(w.admin('remove', { id }), 'published');
    await w.admin('save', { ...flight, status: 'draft' });
    assert.equal((await w.admin('remove', { id })).status, 200);
    for (let i = 0; i < 3; i += 1) {
      await w.minute();
      assert.notEqual((await w.call('/availability')).status, 200);
    }
    // At the gate in VATSIM it still has no sale.
    w.fly('LIRN', 0, 200);
    await w.minute(2);
    assert.notEqual((await w.call('/availability')).status, 200);
  }

  // 03: another route. The plan to EGLL is no longer this flight.
  {
    const { w, flight, id } = await filed();
    await w.admin('save', { ...flight, arrival: 'LFPG' });
    assert.notEqual(w.live().id, id);
    const { data } = await w.call('/availability?flight=' + id);
    assert.equal(data.itinerary.arrival, 'LFPG');
    assert.notEqual((await w.call('/availability')).data.itinerary?.arrival, 'EGLL');
    await w.complete();
    assert.equal(w.scheduled(id).status, 'published', 'the flight to EGLL is another one');
  }

  // 04: another day. The ticket shows it, and the flight of today does not use it up.
  {
    const { w, flight, id } = await filed([['anna', '12A']]);
    const moved = { ...flight, date: '2027-01-12', confirmed: 1 };
    assert.equal((await w.admin('save', moved)).status, 200);
    await w.minute(2);
    assert.equal((await w.tickets('anna'))[0].departsAt, at('2027-01-12T14:00'));
    await w.complete();
    assert.equal(w.scheduled(id).status, 'published');
    assert.deepEqual(await states(w, 'anna'), ['valid']);
  }
  // An hour later the same day: the time of the owner stands until the plan gets another one.
  {
    const { w, flight, id } = await filed([['anna', '12A']]);
    const time = async () => (await w.tickets('anna'))[0].departsAt;
    assert.equal(await time(), at('2027-01-10T14:20'), 'the time of the plan');
    await w.admin('save', { ...flight, time: '15:00', confirmed: 1 });
    await w.minute(2);
    assert.equal(w.live().id, id);
    assert.equal(await time(), at('2027-01-10T15:00'));
    w.file({ deptime: '1510' });
    await w.minute();
    assert.equal(await time(), at('2027-01-10T15:10'));
  }

  // 05: another type than the filed one is refused with the type; without the plan it is saved.
  {
    const { w, flight, id } = await filed([['anna', '12A']]);
    const other = { ...flight, aircraft: 'A320', confirmed: 1 };
    const { status, data } = await w.admin('save', other);
    assert.deepEqual([status, data.error, data.aircraft], [400, 'filedType', 'A321']);
    assert.deepEqual(await states(w, 'anna'), ['valid']);
    w.offline();
    await w.minute();
    assert.equal((await w.admin('save', other)).status, 200);
    await w.minute(2);
    assert.equal(w.scheduled(id).aircraft, 'A320');
    assert.equal((await w.tickets('anna')).length, 2, 'replaced once');
  }

  // 06: an active flight cannot be cancelled, but the owner may complete it; the feed cannot credit twice.
  {
    const { w, id } = await inTheAir([['anna', '12A']]);
    assert.equal((await w.call('/admin/schedule', 'owner')).data.flights[0].flying, true);
    await refused(w.admin('end', { id, status: 'cancelled', confirmed: 1 }), 'flying');
    const off = w.live().blockOffAt;
    const end = w.now;
    assert.equal((await w.admin('end', { id, status: 'completed' })).status, 200);
    assert.equal(w.live().status, 'completed');
    assert.equal(w.live().boardingClosed, true);
    await refused(w.admin('end', { id, status: 'completed' }), 'closed');
    await land(w);
    assert.equal(w.scheduled(id).status, 'completed');
    assert.equal(w.live().id, id);
    assert.deepEqual(
      (await w.call('/account', 'anna')).data.journeys.map(({ durationMs }) => durationMs),
      [end - off],
    );
  }

  // 07: 40 minutes without VATSIM. One flight, and the hours come by themselves.
  {
    const { w, id } = await inTheAir([['anna', '12A']]);
    w.offline();
    await w.minute(40);
    assert.equal(w.live().status, 'uncertain');
    assert.equal(w.scheduled(id).status, 'departed');
    w.logon = w.now;
    w.fly(MIDDLE, 430, 34_000);
    await w.minute(2);
    assert.deepEqual([w.live().id, w.live().status], [id, 'active']);
    await land(w);
    assert.equal(w.scheduled(id).status, 'completed');
    const { journeys } = (await w.call('/account', 'anna')).data;
    assert.equal(journeys.length, 1);
    assert.ok(journeys[0].durationMs > 40 * 60_000, 'with the time of the silence');
  }

  // 08: the landing was not seen. Use the specified arrival time or the server time.
  for (const counted of [true, false]) {
    const { w, id } = await inTheAir([['anna', '12A']]);
    w.offline();
    await w.minute(90);
    // «Закрыть рейс без подтверждения прилёта» leaves the decision open.
    for (const path of ['liveFlight/current', 'flightHistory/' + id])
      w.rows.set(path, { ...w.rows.get(path), status: 'closed', boardingClosed: true });
    await w.minute();
    const { status, departedAt, flying } = (await w.call('/admin/schedule', 'owner')).data
      .flights[0];
    assert.deepEqual([status, flying], ['departed', undefined]);
    const end = { id, status: 'completed' };
    for (const blockOnAt of [departedAt, departedAt + 24 * 60 * 60_000 + 1, 'soon', null])
      await refused(w.admin('end', { ...end, blockOnAt }), 'arrival');
    const blockOnAt = departedAt + 75 * 60_000;
    const expected = (counted ? blockOnAt : w.now) - departedAt;
    assert.equal((await w.admin('end', { ...end, ...(counted ? { blockOnAt } : {}) })).status, 200);
    {
      await refused(w.admin('remove', { id }), 'crediting');
      await w.minute(2);
      assert.equal((await w.admin('remove', { id })).status, 200);
    }
    const { journeys } = (await w.call('/account', 'anna')).data;
    assert.deepEqual(
      journeys.map(({ durationMs }) => durationMs),
      [expected],
    );
  }

  // 09: the release closes the sale and is signed for these passengers, not for their number.
  {
    const w = world();
    const { id } = await w.publish();
    const other = await w.publish({ date: '2027-01-11' });
    await w.buy('anna', id, '12A');
    const { SCHEDULE_PATH } = await import('../booking-service/schedule.js');
    const flight = w.rows.get(SCHEDULE_PATH).flights[0];
    const seat = [...w.rows].find(([path]) => path.includes(id + '/seats/'))[1];
    const facts = { time: flight.departsAt, route: 'LIRNEGLL', type: 'A321', registration: '' };
    const signed = { at: w.now, by: 'owner', name: 'Denis' };
    const release = (tickets) =>
      w.rows.set('flightChecklists/current', {
        sheets: [{ id, done: [], signed: { ...signed, for: { ...facts, tickets, plan: 0 } } }],
      });
    const input = await w.input(id, '14A', 'dan');
    release(seat.reference.slice(0, 8));
    const bookable = async () => {
      w.now += 61_000;
      return (await w.call('/schedule')).data.flights.map((item) => item.bookable);
    };
    assert.deepEqual(await bookable(), [false, true]);
    await refused(w.call('/reservations', 'dan', input), 'closed');
    assert.equal((await w.call('/availability')).data.itinerary.id, other.id);
    release(1);
    assert.deepEqual(await bookable(), [false, true], 'a release of before counts its tickets');
    release('another1');
    assert.deepEqual(await bookable(), [true, true], 'another passenger: not released');
  }

  // 10: a late flight stays in the timetable while its plan is filed, and is sold only then.
  {
    const { w } = await filed();
    const row = async () => (await w.call('/schedule')).data.flights[0];
    w.file({ deptime: '1830' });
    await w.minute();
    w.now = at('2027-01-10T17:30');
    await w.minute();
    assert.equal((await row()).bookable, true);
    w.offline();
    w.now += 61_000;
    assert.notEqual((await row())?.bookable, true, 'no plan, no sale');
  }
  // 11: a ticket of a flight outside the timetable knows its departure.
  {
    const w = world();
    w.now = at('2027-01-10T12:30');
    w.file();
    await w.minute();
    const { data } = await w.call('/availability');
    assert.equal(data.itinerary.departsAt, at('2027-01-10T14:20'));
  }
  console.log('PASS: every action of the planner does what its button says');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
