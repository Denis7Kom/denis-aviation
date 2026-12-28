const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');

// TCS-PRE-01 to 05 and 07: tickets of published flights in the booking service (DA-FR-188 to 195).
(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const { SCHEDULE_PATH, settleSchedule } = await import('../booking-service/schedule.js');
  const { trackFlight } = await import('../booking-service/tracker.js');
  const { filedRoute, vatsimPlan } = await import('../booking-service/vatsim.js');
  const { creditNextTickets, reconcileAccount } = await import('../booking-service/account.js');
  const { reseat } = await import('../booking-service/prebooking.js');
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const { OWNER_CID } = await import('../src/live-flight/state.js');
  const { airports } = require('../booking-service/airport-coordinates.json');

  const MINUTE = 60_000;
  const at = (value) => Date.parse(value + ':00Z');
  const seatsOf = (type) =>
    resolveCabinLayout(type).sections.flatMap(({ rows }) =>
      rows.flatMap(({ blocks }) => blocks.flat()),
    );

  // One pilot, one service, one feed; the time is moved by the test.
  function world() {
    const store = memoryStore();
    const { rows } = store;
    const w = { store, rows, now: at('2027-01-08T10:00'), feed: { pilots: [], prefiles: [] } };
    const stamp = (value) => new Date(value).toISOString();
    const source = () => ({ general: { update_timestamp: stamp(w.now) }, ...w.feed });
    const api = bookingApi({
      connect: async () => store,
      authenticate: async (token) => ({ uid: token, owner: token === 'owner' }),
      now: () => w.now,
      plan: (flight, now) => vatsimPlan({ readFeedData: async () => source() })(flight, now),
    });
    w.call = async (path, token, payload) => {
      const response = await api(
        new Request('https://booking.example' + path, {
          method: payload ? 'POST' : 'GET',
          headers: {
            ...(token ? { authorization: 'Bearer ' + token } : {}),
            ...(payload ? { 'content-type': 'application/json' } : {}),
          },
          body: payload ? JSON.stringify(payload) : undefined,
        }),
        {},
      );
      return { status: response.status, data: await response.json() };
    };
    w.admin = (action, input) => w.call('/admin/schedule', 'owner', { action, ...input });
    w.publish = async (input = {}) => {
      const flight = {
        date: '2027-01-10',
        time: '14:00',
        departure: 'LIRN',
        arrival: 'EGLL',
        aircraft: 'A321',
        callsign: 'SECRET1',
        note: 'private',
        status: 'published',
        ...input,
      };
      const known = (rows.get(SCHEDULE_PATH)?.flights ?? []).map(({ id }) => id);
      const { status, data } = await w.admin('save', flight);
      assert.equal(status, 200, JSON.stringify(data));
      return { ...flight, id: flight.id ?? data.flights.find(({ id }) => !known.includes(id)).id };
    };
    // The page: the scheme first, then the seat of this scheme.
    w.input = async (id, seat, first, extra = {}) => {
      w.now += 3000;
      const { status, data } = await w.call('/availability?flight=' + id);
      if (status !== 200)
        return { flight: id, operation: crypto.randomUUID(), refused: data.error };
      const { family, version, departure, arrival, aircraft } = data.itinerary;
      const { cabin } = seatsOf(aircraft).find((item) => item.id === seat) ?? {};
      return {
        operation: crypto.randomUUID(),
        flight: id,
        family,
        version,
        departure,
        arrival,
        cabin,
        seat,
        first,
        last: 'Test',
        ...extra,
      };
    };
    w.buy = async (uid, id, seat, extra) =>
      w.call('/reservations', uid, await w.input(id, seat, uid, extra));
    w.tickets = async (uid) => (await w.call('/account', uid)).data.tickets;
    w.valid = async (uid) => (await w.tickets(uid)).filter(({ status }) => status !== 'cancelled');
    w.scheduled = (id) => rows.get(SCHEDULE_PATH).flights.find((flight) => flight.id === id);
    w.live = () => rows.get('liveFlight/current');
    const plan = (route) => ({
      departure: 'LIRN',
      arrival: 'EGLL',
      aircraft_short: 'A321',
      deptime: '1420',
      enroute_time: '0245',
      ...route,
    });
    w.file = (route) => {
      w.feed = {
        pilots: [],
        prefiles: [{ cid: OWNER_CID, callsign: 'DKO321', flight_plan: plan(route) }],
      };
    };
    w.fly = (airport, groundspeed, altitude, route) => {
      const [latitude, longitude] = airports[airport] ?? airport;
      w.logon ??= w.now - MINUTE;
      const pilot = {
        cid: OWNER_CID,
        callsign: 'DKO321',
        latitude,
        longitude,
        groundspeed,
        altitude,
        heading: 300,
        logon_time: stamp(w.logon),
        last_updated: stamp(w.now),
        flight_plan: plan(route),
      };
      w.feed = { pilots: [pilot], prefiles: [] };
    };
    w.offline = () => {
      w.feed = { pilots: [], prefiles: [] };
    };
    // The minute task of the service.
    w.minute = async (minutes = 1) => {
      for (let i = 0; i < minutes; i++) {
        w.now += MINUTE;
        for (const { last_updated: _, ...pilot } of w.feed.pilots)
          w.feed = { pilots: [{ ...pilot, last_updated: stamp(w.now) }], prefiles: [] };
        const tracked = await trackFlight({ store, now: w.now, feed: async () => source() });
        const observed = tracked !== 'skipped';
        await settleSchedule({ store, now: w.now, observed, filed: filedRoute(source()) });
        await creditNextTickets(store);
      }
    };
    w.complete = async (route = {}, to = 'EGLL') => {
      const middle = airports.LIRN.map((value, i) => (value + airports[to][i]) / 2);
      w.fly('LIRN', 0, 200, route);
      await w.minute();
      w.fly('LIRN', 15, 200, route);
      await w.minute();
      w.fly(middle, 430, 34_000, route);
      await w.minute(3);
      w.fly(
        airports[to].map((value) => value + 0.1),
        200,
        3000,
        { ...route, arrival: to },
      );
      await w.minute(2);
      w.fly(to, 0, 80, { ...route, arrival: to });
      await w.minute(8);
    };
    return w;
  }
  const hours = (w, uid) =>
    [...w.rows].filter(([key]) => key.startsWith(`reservationUsers/${uid}/journeys/`)).length;
  // No seat has two passengers, no passenger two valid tickets, and every document agrees.
  function consistent(w, id) {
    const tickets = [...w.rows]
      .filter(([key]) => /^reservationUsers\/[^/]+\/tickets\//.test(key))
      .map(([key, ticket]) => ({ uid: key.split('/')[1], ...ticket }))
      .filter((ticket) => ticket.id === id && ticket.status !== 'cancelled');
    const seats = [...w.rows]
      .filter(([key]) => key.startsWith(`reservationFlights/${id}/seats/`))
      .map(([key, seat]) => [key.split('/').at(-1), seat.uid, seat.reference].join());
    assert.deepEqual(
      tickets.map((ticket) => [ticket.seat, ticket.uid, ticket.reference].join()).sort(),
      seats.sort(),
    );
    assert.equal(new Set(tickets.map(({ uid }) => uid)).size, tickets.length);
    for (const { uid, reference } of tickets) {
      assert.equal(w.rows.get(`reservationUsers/${uid}/flights/${id}`).reference, reference);
      assert.ok(!w.rows.get('reservationBookings/' + reference).cancelled);
    }
    const locks = [...w.rows.keys()].filter((key) => key.endsWith('/flights/' + id));
    assert.equal(locks.length, tickets.length);
    return tickets;
  }

  // TCS-PRE-01: one ticket per passenger and flight, one passenger per seat.
  {
    const w = world();
    const flight = await w.publish();
    const other = await w.publish({
      date: '2027-01-12',
      departure: 'EGLL',
      arrival: 'KJFK',
      aircraft: 'A359',
    });
    const input = await w.input(flight.id, '12A', 'Anna');
    const anna = await w.call('/reservations', 'anna', input);
    assert.equal(anna.status, 200);
    assert.equal(anna.data.departsAt, at('2027-01-10T14:00'));
    assert.equal(anna.data.aircraft, 'A321');
    assert.equal(anna.data.callsign, '', 'the callsign is known to the owner only');
    assert.deepEqual((await w.call('/reservations', 'anna', input)).data, anna.data, 'a retry');
    assert.equal((await w.buy('marco', flight.id, '2A')).data.cabin, 'business');
    w.now += 3000;
    const scheme = (await w.call('/availability?flight=' + flight.id)).data;
    assert.deepEqual(scheme.taken, ['12A', '2A']);
    assert.equal(scheme.passengers['12A'], 'Anna Test');
    assert.deepEqual(
      scheme.flights.map(({ id }) => id),
      [flight.id, other.id],
    );
    assert.equal((await w.call('/availability')).data.itinerary.id, flight.id, 'the nearest');
    const race = await Promise.all([
      w.buy('eva', flight.id, '14C'),
      w.buy('leo', flight.id, '14C'),
    ]);
    assert.deepEqual(race.map(({ status }) => status).sort(), [200, 409]);
    assert.equal((await w.buy('anna', flight.id, '15A')).data.error, 'alreadyBooked');
    assert.equal((await w.buy('anna', other.id, '20A')).status, 200);

    const draft = await w.publish({ date: '2027-01-13', status: 'draft' });
    const quiet = await w.publish({ date: '2027-01-14', status: 'scheduled' });
    const gone = await w.publish({ date: '2027-01-15' });
    await w.admin('end', { id: gone.id, status: 'cancelled' });
    const size = w.rows.size;
    const closed = async (id) => {
      assert.equal((await w.call('/availability?flight=' + id)).data.error, 'closed');
      const forged = { ...input, operation: crypto.randomUUID(), flight: id, seat: '16A' };
      assert.equal((await w.call('/reservations', 'zoe', forged)).data.error, 'closed');
      assert.equal((await w.call('/quote', 'zoe', forged)).data.error, 'closed');
    };
    for (const { id } of [draft, quiet, gone, { id: crypto.randomUUID() }]) await closed(id);
    assert.equal((await w.call('/availability?flight=../x')).status, 400);
    const published = (await w.call('/schedule')).data.flights;
    assert.deepEqual(
      published.map(({ id, bookable }) => [id, bookable]),
      [
        [flight.id, true],
        [other.id, true],
        [gone.id, false],
      ],
    );
    assert.ok(!/SECRET1|private|Anna/.test(JSON.stringify(published)));
    w.now = at('2027-01-10T14:00');
    await closed(flight.id);
    assert.equal(w.rows.size, size, 'nothing is written');
    consistent(w, flight.id);
    // The tickets of the owner's list: the number of valid ones.
    const own = (await w.call('/admin/schedule', 'owner')).data.flights;
    assert.equal(own.find(({ id }) => id === flight.id).tickets, 3);
    const board = await w.call('/admin/manifest?flight=' + flight.id, 'owner');
    assert.deepEqual(
      board.data.rows.map(({ seat }) => seat),
      ['2A', '12A', '14C'],
    );
    assert.equal((await w.call('/admin/manifest?flight=' + flight.id, 'anna')).status, 403);
  }

  // TCS-PRE-02: the estimated time gives the fare, a filed plan changes later tickets only.
  {
    const w = world();
    const { id } = await w.publish();
    const quote = async (seat) =>
      (await w.call('/quote', 'anna', await w.input(id, seat, 'Anna'))).data;
    const economy = await quote('12A');
    assert.deepEqual(
      [economy.distanceKm, economy.filedMinutes, economy.fareCents, economy.totalCents],
      [1630, 148, 19_748, 0],
    );
    assert.equal(economy.estimated, true);
    assert.equal((await quote('2A')).fareCents, 59_244);
    await w.buy('anna', id, '14A');
    const [before] = await w.tickets('anna');
    w.now = at('2027-01-10T12:00');
    w.file();
    await w.minute();
    const filed = await quote('12A');
    assert.deepEqual(
      [filed.filedMinutes, filed.fareCents, filed.estimated],
      [165, 20_640, undefined],
    );
    const [after] = await w.tickets('anna');
    assert.equal(after.fareCents, before.fareCents);
    assert.equal(after.estimated, true);
  }

  // TCS-PRE-03: the filed plan and the flight go on under the record of the schedule.
  for (const to of ['EGLL', 'EGKK']) {
    const w = world();
    const { id } = await w.publish();
    const seats = { anna: '12A', marco: '2A' };
    for (const [uid, seat] of Object.entries(seats)) await w.buy(uid, id, seat);
    const [{ reference }] = await w.tickets('anna');
    w.now = at('2027-01-10T12:00');
    w.file();
    await w.minute();
    assert.equal(w.live().id, id, 'the live flight is the flight of the schedule');
    const [ticket] = await w.tickets('anna');
    assert.deepEqual(
      [ticket.reference, ticket.seat, ticket.callsign, ticket.departsAt],
      [reference, '12A', 'DKO321', at('2027-01-10T14:20')],
    );
    assert.equal((await w.call('/tickets/' + reference, 'anna')).data.callsign, 'DKO321');
    assert.equal((await w.buy('eva', id, '12A')).data.error, 'taken');
    assert.equal((await w.buy('eva', id, '14C')).status, 200);
    // The plan is withdrawn and filed again.
    w.now = at('2027-01-10T13:00');
    w.offline();
    await w.minute();
    assert.equal(
      (await w.call('/quote', 'leo', await w.input(id, '15A', 'Leo'))).data.estimated,
      true,
    );
    w.now = at('2027-01-10T13:30');
    w.file();
    await w.minute();
    assert.equal(w.live().id, id);
    w.now = at('2027-01-10T14:10');
    await w.complete({}, to);
    assert.equal(w.scheduled(id).status, 'completed');
    for (const uid of ['anna', 'marco', 'eva']) {
      assert.equal(hours(w, uid), 1, uid);
      await reconcileAccount(w.store, uid);
      assert.equal(hours(w, uid), 1, 'hours come once');
    }
    // The next flight takes the live record; the old ticket keeps its callsign.
    w.rows.set('liveFlight/current', { ...w.live(), id: crypto.randomUUID(), callsign: 'NEXT1' });
    assert.equal((await w.tickets('anna'))[0].callsign, 'DKO321');
  }
  {
    // Another route and 4 hours late are other flights.
    for (const route of [{ arrival: 'LFPG' }, { deptime: '1800' }]) {
      const w = world();
      const { id } = await w.publish();
      await w.buy('anna', id, '12A');
      w.now = at('2027-01-10T12:00');
      w.file(route);
      await w.minute();
      assert.notEqual(w.live().id, id);
      assert.equal((await w.tickets('anna'))[0].callsign, '');
    }
    // A filed plan or the pilot at the gate keeps a late flight.
    const w = world();
    const { id } = await w.publish();
    await w.buy('anna', id, '12A');
    w.now = at('2027-01-10T13:00');
    w.file();
    await w.minute();
    w.now = at('2027-01-10T17:30');
    await w.minute();
    assert.equal(w.scheduled(id).status, 'published');
    await w.complete();
    assert.equal(hours(w, 'anna'), 1);
    // The return on the same day is not the finished flight.
    w.offline();
    await w.minute(12);
    w.file({ deptime: new Date(w.now).toISOString().slice(11, 16).replace(':', '') });
    await w.minute();
    assert.notEqual(w.live().id, id, 'a finished flight is never taken again');
  }
  {
    // The plan is filed first and the flight is published later.
    const w = world();
    w.now = at('2027-01-10T12:00');
    w.file();
    await w.minute();
    const { id } = await w.publish();
    assert.notEqual(w.live().id, id);
    await w.minute();
    assert.equal(w.live().id, id);
    // Recognised under another id: the hours still find the ticket, once.
    await w.buy('anna', id, '12A');
    const flown = crypto.randomUUID();
    w.rows.set('liveFlight/current', { ...w.live(), id: flown });
    w.rows.set('flightHistory/' + flown, w.rows.get('flightHistory/' + id));
    w.rows.set('flightHistory/' + flown, { ...w.rows.get('flightHistory/' + flown), id: flown });
    w.rows.set('reservationFlights/' + flown, { id: flown });
    w.now = at('2027-01-10T14:10');
    await w.complete();
    assert.equal(w.live().id, flown);
    assert.equal(w.scheduled(id).status, 'completed');
    assert.equal(hours(w, 'anna'), 1);
  }

  // TCS-PRE-04 and 07: the owner changes a flight that has tickets.
  {
    const w = world();
    const flight = await w.publish();
    const { id } = flight;
    await w.buy('anna', id, '12A', { email: 'anna@example.org' });
    await w.buy('marco', id, '2A');
    const [bought] = await w.tickets('anna');
    const save = (change) => w.admin('save', { ...flight, ...change });
    // TCS-PRE-09: the new time is confirmed in the window as well.
    const asked = await save({ time: '16:00' });
    assert.deepEqual(asked.data, { error: 'confirm', tickets: 2 });
    assert.equal((await w.tickets('anna'))[0].departsAt, at('2027-01-10T14:00'));
    assert.equal((await save({ time: '16:00', confirmed: 2 })).status, 200);
    flight.time = '16:00';
    for (const uid of ['anna', 'marco'])
      assert.equal((await w.tickets(uid))[0].departsAt, at('2027-01-10T16:00'));
    const refused = async (answer, error) => {
      assert.deepEqual([answer.status, answer.data.error, answer.data.tickets], [400, error, 2]);
    };
    await refused(await save({ arrival: 'EHAM' }), 'soldRoute');
    await refused(await save({ status: 'scheduled' }), 'sold');
    await refused(await save({ status: 'draft' }), 'sold');
    await refused(await w.admin('remove', { id }), 'sold');

    // The same cabin: new tickets, the same seats.
    let answer = await save({ aircraft: 'A21N' });
    assert.deepEqual(answer.data, {
      error: 'confirm',
      tickets: 2,
      moved: 0,
      otherClass: 0,
      cancelled: 0,
    });
    assert.equal(w.scheduled(id).aircraft, 'A321', 'the first press saves nothing');
    // A ticket bought between the two presses makes the planner ask again.
    await w.buy('eva', id, '14C');
    answer = await save({ aircraft: 'A21N', confirmed: 2 });
    assert.deepEqual([answer.data.error, answer.data.tickets], ['confirm', 3]);
    assert.equal((await save({ aircraft: 'A21N', confirmed: 3 })).status, 200);
    flight.aircraft = 'A21N';
    let anna = await w.tickets('anna');
    assert.equal(anna.length, 2);
    const [old] = anna.filter(({ status }) => status === 'cancelled');
    const [first] = await w.valid('anna');
    assert.equal(old.reference, bought.reference);
    assert.equal(old.cancelReason, 'aircraft');
    assert.equal(old.replacedBy, first.reference);
    assert.equal(first.replaces, old.reference);
    for (const key of ['seat', 'passenger', 'fareCents', 'totalCents', 'confirmedAt'])
      assert.equal(first[key], bought[key], key);
    assert.equal(first.aircraft, 'A21N');
    assert.ok(w.rows.has('reservationContacts/' + first.reference));
    assert.ok(!w.rows.has('reservationContacts/' + old.reference));
    consistent(w, id);

    // Another cabin, then a second change; a failed commit changes nobody.
    answer = await save({ aircraft: 'A320' });
    assert.deepEqual(answer.data, {
      error: 'confirm',
      tickets: 3,
      moved: 0,
      otherClass: 1,
      cancelled: 0,
    });
    const untouched = structuredClone([...w.rows]);
    w.store.beforeCommit = () => {
      throw new Error('interrupted');
    };
    assert.equal((await save({ aircraft: 'A320', confirmed: 3 })).status, 503);
    assert.deepEqual([...w.rows], untouched);
    w.store.beforeCommit = null;
    assert.equal((await save({ aircraft: 'A320', confirmed: 3 })).status, 200);
    const [marco] = await w.valid('marco');
    assert.deepEqual([marco.seat, marco.cabin, marco.fareCents], ['2A', 'economy', 59_244]);
    assert.deepEqual([marco.replacedCabin, marco.replacedAircraft], ['business', 'A21N']);
    anna = await w.tickets('anna');
    assert.deepEqual(anna.map(({ status }) => status ?? 'valid').sort(), [
      'cancelled',
      'cancelled',
      'valid',
    ]);
    consistent(w, id);
    const board = await w.call('/admin/manifest?flight=' + id, 'owner');
    assert.equal(board.data.rows.length, 3);

    // A filed type changes the flight in the same way, without a question.
    w.now = at('2027-01-10T14:00');
    w.file({ aircraft_short: 'E190', deptime: '1600' });
    await w.minute();
    assert.equal(w.live().id, id);
    assert.equal(w.scheduled(id).aircraft, 'E190');
    for (const { aircraft } of consistent(w, id)) assert.equal(aircraft, 'E190');
    w.now += 3000;
    assert.equal((await w.buy('leo', id, '20A')).status, 200, 'the sale goes on');
    // A type without a cabin changes no ticket and stops the sale.
    const kept = consistent(w, id);
    w.file({ aircraft_short: 'CONC', deptime: '1600' });
    await w.minute();
    assert.deepEqual(consistent(w, id), kept);
    assert.equal((await w.call('/availability?flight=' + id)).data.error, 'unsupported');
    // The hours come once, for the last ticket.
    w.file({ aircraft_short: 'E190', deptime: '1600' });
    await w.minute();
    w.now = at('2027-01-10T15:55');
    await w.complete({ aircraft_short: 'E190' });
    for (const uid of ['anna', 'marco', 'eva', 'leo']) assert.equal(hours(w, uid), 1, uid);
    const [journey] = [...w.rows].filter(([key]) => key.includes('/anna/journeys/'));
    assert.equal(journey[1].reference, (await w.valid('anna'))[0].reference);
  }
  {
    // 105 passengers and 100 seats: the last 5 buyers are left without a seat.
    const w = world();
    const flight = await w.publish();
    const seats = seatsOf('A321').slice(0, 105);
    for (const [index, { id }] of seats.entries())
      assert.equal((await w.buy('p' + index, flight.id, id)).status, 200);
    let answer = await w.admin('save', { ...flight, aircraft: 'E190' });
    assert.deepEqual([answer.data.tickets, answer.data.cancelled], [105, 5]);
    answer = await w.admin('save', { ...flight, aircraft: 'E190', confirmed: 105 });
    assert.equal(answer.status, 200);
    assert.equal(answer.data.flights[0].tickets, 100);
    const valid = consistent(w, flight.id);
    assert.equal(valid.length, 100);
    const existing = new Set(seatsOf('E190').map(({ id }) => id));
    assert.ok(valid.every(({ seat }) => existing.has(seat)));
    for (let index = 100; index < 105; index++) {
      const [ticket, ...rest] = await w.tickets('p' + index);
      assert.deepEqual(
        [rest.length, ticket.status, ticket.cancelReason],
        [0, 'cancelled', 'seats'],
      );
    }
  }
  {
    // The rule for one seat: own class, the same place in the row, the nearest row.
    const passenger = (seat, type = 'A321') => ({
      ...seatsOf(type).find(({ id }) => id === seat),
      seat,
    });
    const [low] = reseat([passenger(seatsOf('A321').at(-1).id)], resolveCabinLayout('E190'));
    assert.ok(low.seat.attributes.includes('window'));
    const [business] = reseat([passenger('2A')], resolveCabinLayout('B789'));
    assert.equal(business.seat.cabin, 'business');
    const [up] = reseat([{ ...passenger('2A'), cabin: 'economy' }], {
      sections: [resolveCabinLayout('A321').sections.find(({ cabin }) => cabin === 'business')],
    });
    assert.equal(up.seat.cabin, 'business', 'a seat above only when nothing else is left');
  }
  {
    // Without valid tickets the route and the type are free.
    const w = world();
    const flight = await w.publish();
    await w.buy('anna', flight.id, '12A');
    w.rows.set('reservationUsers/anna/tickets/' + (await w.tickets('anna'))[0].reference, {
      status: 'cancelled',
    });
    const answer = await w.admin('save', { ...flight, arrival: 'EHAM', aircraft: 'A320' });
    assert.equal(answer.status, 200);
    assert.equal((await w.buy('marco', flight.id, '12A')).data.arrival, 'EHAM');
  }

  // TCS-PRE-09: what the notifier finds about a new time and about a cancelled flight.
  {
    const w = world();
    const flight = await w.publish();
    await w.buy('anna', flight.id, '12A');
    const [{ reference }] = await w.tickets('anna');
    const booking = () => w.rows.get('reservationBookings/' + reference);
    const move = async (time, change = {}) => {
      const answer = await w.admin('save', { ...flight, ...change, time, confirmed: 1 });
      assert.equal(answer.status, 200);
    };
    const start = w.now;
    await move('16:00');
    const former = at('2027-01-10T14:00');
    assert.deepEqual([booking().changedAt, booking().movedFrom], [start, former]);
    w.now = start + 30_000;
    await move('16:30');
    assert.equal(booking().movedFrom, former, 'a correction is told with the first time');
    w.now += 30_000;
    await move('14:00');
    assert.equal(booking().changedAt, undefined, 'put back before anybody was told');
    await move('16:00');
    w.now += 90_000;
    await move('14:00');
    assert.equal(booking().movedFrom, at('2027-01-10T16:00'), 'it may have been told');
    w.now += 3_600_000;
    await move('17:00', { aircraft: 'A320' });
    const told = booking();
    assert.deepEqual([told.cancelled, told.movedFrom, told.changedAt], [true, former, w.now]);
    const [next] = await w.valid('anna');
    assert.equal(next.departsAt, at('2027-01-10T17:00'));
    w.now += 60_000;
    await w.admin('end', { id: flight.id, status: 'cancelled', confirmed: 1 });
    assert.equal(w.rows.get('reservationBookings/' + next.reference).changedAt, w.now);
  }

  // TCS-PRE-10: only the administrator cancels a ticket.
  {
    const w = world();
    const flight = await w.publish();
    await w.buy('anna', flight.id, '12A');
    await w.buy('marco', flight.id, '2A');
    const [{ reference }] = await w.tickets('marco');
    const cancel = (user, input = { reference }) => w.call('/admin/ticket/cancel', user, input);
    const untouched = structuredClone([...w.rows]);
    assert.equal((await cancel('marco')).status, 403);
    assert.equal((await cancel('')).status, 401);
    assert.equal((await cancel('owner', { reference: '../x' })).data.error, 'invalid');
    const unknown = { reference: crypto.randomUUID() };
    assert.equal((await cancel('owner', unknown)).data.error, 'noTicket');
    assert.deepEqual([...w.rows], untouched, 'a refused request writes nothing');
    const list = () => w.call('/admin/manifest?flight=' + flight.id, 'owner');
    assert.equal((await list()).data.open, true);
    assert.deepEqual((await cancel('owner')).data, { reference });
    assert.equal((await cancel('owner')).data.error, 'noTicket');
    const [ticket] = await w.tickets('marco');
    assert.deepEqual([ticket.status, ticket.cancelReason], ['cancelled', 'admin']);
    assert.equal(w.rows.get('reservationBookings/' + reference).changedAt, w.now);
    assert.deepEqual(
      (await list()).data.rows.map(({ seat }) => seat),
      ['12A'],
    );
    const log = [...w.rows].filter(([key]) => key.startsWith('adminLog/')).map(([, row]) => row);
    const entry = log.find(({ action }) => action === 'ticket-cancel');
    assert.deepEqual(Object.keys(entry).sort(), ['action', 'at', 'by', 'target']);
    consistent(w, flight.id);
    assert.equal((await w.buy('eva', flight.id, '2A')).status, 200, 'the seat is on sale again');
    assert.equal((await w.buy('marco', flight.id, '14C')).status, 200, 'he may buy again');
    // After the block-off nobody loses a ticket.
    w.now = at('2027-01-10T12:00');
    w.file();
    await w.minute();
    assert.equal((await list()).data.open, true);
    w.now = at('2027-01-10T14:10');
    await w.complete();
    assert.equal((await list()).data.open, false);
    const [{ reference: late }] = await w.valid('eva');
    assert.equal((await cancel('owner', { reference: late })).data.error, 'closed');
    assert.deepEqual([hours(w, 'eva'), hours(w, 'marco')], [1, 1]);
  }
  {
    // A flight known from the filed plan only.
    const w = world();
    w.now = at('2027-01-10T12:00');
    w.file();
    await w.minute();
    const { id } = w.live();
    assert.equal((await w.buy('anna', id, '12A')).status, 200);
    const [{ reference }] = await w.tickets('anna');
    const answer = await w.call('/admin/ticket/cancel', 'owner', { reference });
    assert.equal(answer.status, 200);
    assert.equal((await w.tickets('anna'))[0].status, 'cancelled');
    w.now += 3000;
    assert.deepEqual((await w.call('/availability?flight=' + id)).data.taken, []);
  }

  // TCS-PRE-05: no valid ticket stays on a cancelled flight.
  {
    const w = world();
    const flight = await w.publish();
    await w.buy('anna', flight.id, '12A');
    await w.buy('marco', flight.id, '2A');
    const end = (confirmed) => w.admin('end', { id: flight.id, status: 'cancelled', confirmed });
    assert.deepEqual((await end()).data, { error: 'confirm', tickets: 2 });
    assert.equal(consistent(w, flight.id).length, 2);
    // A purchase that meets the cancellation.
    const late = await w.input(flight.id, '14C', 'Eva');
    const [cancelled, bought] = await Promise.all([end(2), w.call('/reservations', 'eva', late)]);
    if (cancelled.status !== 200) assert.equal((await end(3)).status, 200);
    else assert.equal(bought.data.error, 'closed');
    assert.equal(consistent(w, flight.id).length, 0);
    const [ticket] = await w.tickets('anna');
    assert.deepEqual(
      [ticket.status, ticket.cancelReason, ticket.departure, ticket.departsAt],
      ['cancelled', 'flight', 'LIRN', at('2027-01-10T14:00')],
    );

    const second = await w.publish({ date: '2027-01-11' });
    await w.buy('anna', second.id, '12A');
    w.now = at('2027-01-11T16:59');
    await settleSchedule({ store: w.store, now: w.now + 2 * MINUTE, observed: false });
    assert.equal(consistent(w, second.id).length, 1, 'without the feed nothing is cancelled');
    await w.minute(1);
    assert.equal(consistent(w, second.id).length, 1);
    await w.minute(1);
    assert.equal(w.scheduled(second.id).status, 'cancelled');
    assert.equal(consistent(w, second.id).length, 0);
    assert.equal((await w.call('/account/reconcile', 'anna', {})).data.credits, 0);
  }
  console.log('PASS: pre-booking, estimated fare, one record, replaced and cancelled tickets');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
