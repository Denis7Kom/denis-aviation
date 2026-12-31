const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-STATE-01 and 02 (#457): the ticket says what has happened to its flight and what comes next.
(async () => {
  const world = await bookingWorld();
  const { ticketState } = await import('../src/account/ticket-state.js');
  const { nearestTicket } = await import('../src/account/tickets.js');
  const at = (value) => Date.parse(value + ':00Z');
  const MIDDLE = [46.2, 7.1];
  const read = async (w, language = 'ru') => {
    const { tickets, journeys } = (await w.call('/account', 'anna')).data;
    return tickets.map((ticket) => ({
      ...ticketState(ticket, {
        journey: journeys.find(({ reference }) => reference === ticket.reference),
        next: tickets.find(({ replaces }) => replaces === ticket.reference),
        language,
      }),
      course: ticket.course,
      near: Boolean(nearestTicket([ticket], journeys, w.now)),
    }));
  };
  const says = async (w, key, line, near) => {
    const [state] = await read(w);
    assert.equal(state.key, key);
    assert.match(state.line, line);
    assert.equal(state.near, near, key + ': the nearest ticket');
    return state;
  };
  const bought = async () => {
    const w = world();
    const { id } = await w.publish();
    assert.equal((await w.buy('anna', id, '12A')).status, 200);
    return { w, id };
  };
  const inTheAir = async () => {
    const x = await bought();
    x.w.now = at('2027-01-10T13:50');
    x.w.file();
    await x.w.minute();
    x.w.fly('LIRN', 0, 200);
    await x.w.minute();
    x.w.fly('LIRN', 15, 200);
    await x.w.minute();
    x.w.fly(MIDDLE, 430, 34_000);
    await x.w.minute(3);
    return x;
  };

  // The way of a ticket from the purchase to the hours.
  {
    const { w } = await bought();
    const state = await says(w, 'confirmed', /^Место 12A закреплено за вами/, true);
    assert.equal(state.facts, '10 января, 14:00 UTC · место 12A');
  }
  {
    const { w, id } = await inTheAir();
    const state = await says(w, 'flying', /^Прилёт около \d\d:\d\d UTC\. Часы начислятся/, true);
    const off = w.live().blockOffAt;
    assert.equal(state.course.at, off);
    assert.ok(state.course.arrivesAt > off + 3600_000);
    assert.match(state.facts, /^Вылет 1\d:\d\d UTC · место 12A$/);

    // Ten minutes without VATSIM, then the aircraft again.
    w.offline();
    await w.minute(8);
    await says(w, 'flying', /./, true);
    await w.minute(5);
    await says(w, 'unseen', /^Связь с VATSIM пропала/, true);
    // Longer than the estimate: a time that has passed is not shown.
    await w.minute(200);
    w.logon = w.now;
    w.fly(MIDDLE, 430, 34_000);
    await w.minute(2);
    await says(w, 'flying', /^Часы начислятся сами/, true);

    // The landing is known before the hours are written.
    const flight = {
      ...w.rows.get('flightHistory/' + id),
      ...{ status: 'completed', phase: 'parked', arrivalStationary: true },
      ...{ blockOnAt: w.now, telemetryTime: w.now },
    };
    w.rows.set('flightHistory/' + id, flight);
    await says(w, 'landed', /^Начисляем часы/, false);
    w.rows.set('flightHistory/' + id, { ...flight, timingReliable: false });
    await says(w, 'uncredited', /не начислены/, false);
    w.rows.set('flightHistory/' + id, flight);
    await w.call('/account/reconcile', 'anna', {});
    const done = await says(w, 'credited', /^В SkyClub добавлено \d+ ч \d+ мин\.$/, false);
    assert.equal(done.course, undefined);
  }
  // The landing was not seen and the owner completes the flight using server time.
  {
    const { w, id } = await inTheAir();
    w.offline();
    await w.minute(20);
    assert.equal((await w.admin('end', { id, status: 'completed' })).status, 200);
    await says(w, 'credited', /В SkyClub добавлено/, false);
    await w.minute(2);
    await says(w, 'credited', /В SkyClub добавлено/, false);
    // The flight has left the planner: the ticket still knows it.
    w.rows.set('flightSchedule/current', { ...w.rows.get('flightSchedule/current'), flights: [] });
    w.now += 13 * 3600_000;
    await says(w, 'credited', /./, false);
  }
  // Another aircraft, then the cancellation.
  {
    const { w, id } = await bought();
    const [flight] = w.rows.get('flightSchedule/current').flights;
    const save = { ...flight, date: '2027-01-10', time: '14:00', aircraft: 'A320' };
    let answer = await w.admin('save', save);
    if (answer.status !== 200)
      answer = await w.admin('save', { ...save, confirmed: 1, confirmedMoves: 1 });
    assert.equal(answer.status, 200, JSON.stringify(answer.data));
    const states = await read(w);
    assert.deepEqual(states.map(({ key }) => key).sort(), ['changed', 'replaced']);
    assert.match(states.find(({ key }) => key === 'replaced').line, /A320 вместо A321/);
    assert.equal((await w.admin('end', { id, status: 'cancelled', confirmed: 1 })).status, 200);
    const lines = (await read(w)).map(({ key }) => key);
    assert.deepEqual(lines.sort(), ['flight', 'replaced']);
  }

  // 02: every state has its words in three languages, and no empty place in them.
  const ticket = { reference: 'a', seat: '12A', aircraft: 'A321', confirmedAt: 1, status: 'x' };
  const now = at('2027-01-10T16:45');
  const cases = [
    [{}],
    [{ released: true }],
    [{ airframeChange: { from: 'a', to: 'b' } }],
    ...['flying', 'landed', 'unseen', 'uncredited'].map((state) => [
      { course: { state, at: now } },
    ]),
    [{ course: { state: 'flying', at: now, arrivesAt: now } }],
    ...['flight', 'admin', 'seats', 'aircraft', undefined].map((cancelReason) => [
      { status: 'cancelled', cancelReason },
    ]),
    [{ status: 'cancelled' }, { next: { aircraft: 'A320' } }],
    [{ status: 'cancelled' }, { next: { aircraft: 'A321' } }],
    [{}, { journey: { status: 'credited', durationMs: 9_360_000, blockOffAt: now } }],
    [{}, { journey: { status: 'reversed', durationMs: 9_360_000, blockOffAt: now } }],
  ];
  for (const language of ['ru', 'en', 'it'])
    for (const [more, around] of cases) {
      const state = ticketState({ ...ticket, ...more }, { language, ...around });
      const said = [state.label, state.facts, state.line];
      for (const text of [...said, state.sign]) assert.ok(text);
      assert.doesNotMatch(said.join(' '), /\b(undefined|null|NaN|Invalid)/);
    }
  console.log('PASS: the ticket says what has happened to its flight and what comes next');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
