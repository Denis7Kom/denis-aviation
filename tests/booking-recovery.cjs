const assert = require('node:assert/strict');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const { SCHEDULE_PATH } = await import('../booking-service/schedule.js');
  const { ownTickets, passengerName, ticketForFlight } = await import('../src/booking/recovery.js');
  const now = Date.parse('2026-12-20T12:00:00Z');
  const flight = {
    id: 'c0b12c34-6d78-4123-a4f6-fabc123defab',
    status: 'active',
    phase: 'pushback',
    boardingClosed: false,
    telemetryTime: now,
    callsign: 'TEST72',
    departure: 'UUEE',
    arrival: 'LIRF',
    aircraft: 'B77W',
  };
  const earlierFlight = 'd0b12c34-6d78-4123-a4f6-fabc123defab';
  const earlierReference = 'e0b12c34-6d78-4123-a4f6-fabc123defab';

  // Frame A: pure list and current-flight selection.
  const row = (reference, id, confirmedAt, extra = {}) => ({
    reference,
    id,
    seat: '14A',
    confirmedAt,
    ...extra,
  });
  const ok1 = row(earlierReference, earlierFlight, 1);
  const ok2 = row(flight.id.replace('c0', 'f0'), flight.id, 2);
  const list = ownTickets({
    tickets: [
      ok1,
      ok2,
      row('not-a-reference', flight.id, 9),
      row(earlierReference.replace('e0', 'a0'), flight.id, 8, { seat: 7 }),
      row(earlierReference.replace('e0', 'b0'), flight.id, 7, { status: 'cancelled' }),
      null,
    ],
  });
  assert.deepEqual(
    list.map((item) => item.confirmedAt),
    [2, 1],
    'newest first, damaged and cancelled rows ignored',
  );
  assert.equal(ticketForFlight(list, flight.id), ok2);
  assert.equal(ticketForFlight(list, 'unknown'), null);
  assert.equal(ticketForFlight(list, undefined), null);
  assert.deepEqual(ownTickets(null), []);
  assert.deepEqual(ownTickets({ tickets: 'x' }), []);
  assert.deepEqual(ownTickets({}), []);

  // DA-FR-176: the remembered name first, then the name on the newest ticket.
  const named = {
    tickets: [
      { ...ok1, passenger: 'Old' },
      { ...ok2, passenger: 'Anna Rossi' },
    ],
  };
  assert.equal(passengerName({ ...named, nickname: 'Anna R' }), 'Anna R');
  assert.equal(passengerName({ ...named, nickname: '' }), 'Anna Rossi');
  assert.equal(passengerName({ tickets: [] }), '');

  // Frame B: service-level recovery, isolation and no duplicate reservation.
  const rows = new Map([['liveFlight/current', flight]]);
  const ownershipReads = [];
  const listDocuments = (path) =>
    [...rows]
      .filter(([key]) => key.startsWith(path + '/') && !key.slice(path.length + 1).includes('/'))
      .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value }));
  let queue = Promise.resolve();
  const store = {
    get: async (path) => rows.get(path) ?? null,
    async getAll(paths) {
      ownershipReads.push(...paths);
      return paths.map((path) => rows.get(path) ?? null);
    },
    async findDocuments(path, field, ids) {
      assert.equal(field, 'id');
      assert.ok(ids.length <= 30);
      const matches = listDocuments(path).filter((ticket) => ids.includes(ticket.id));
      ownershipReads.push({ path, ids, count: matches.length });
      return matches;
    },
    async listDocuments(path) {
      ownershipReads.push(path + '/*');
      return listDocuments(path);
    },
    transaction(run) {
      const task = queue.then(async () => {
        const tx = {
          get: async (...paths) => paths.map((path) => rows.get(path) ?? null),
          create: (path, data) => ({ path, data }),
        };
        const { result, writes } = await run(tx);
        for (const { path } of writes) assert(!rows.has(path), 'atomic create conflict');
        for (const { path, data } of writes) rows.set(path, data);
        return result;
      });
      queue = task.catch(() => {});
      return task;
    },
  };
  const api = bookingApi({
    connect: async () => store,
    authenticate: async (token) => token,
    now: () => now,
    plan: async () => 120,
  });
  const call = async (path, user, payload) => {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: payload ? 'POST' : 'GET',
        headers: {
          origin: 'https://denis7kom.github.io',
          ...(user ? { authorization: 'Bearer ' + user } : {}),
          ...(payload ? { 'content-type': 'application/json' } : {}),
        },
        body: payload ? JSON.stringify(payload) : undefined,
      }),
      { BOOKING_ORIGINS: 'https://denis7kom.github.io' },
    );
    return { status: response.status, data: await response.json() };
  };
  const count = (prefix) => [...rows.keys()].filter((path) => path.startsWith(prefix)).length;
  const available = await call('/availability');
  const input = {
    ...available.data.itinerary,
    flight: flight.id,
    cabin: 'comfort',
    seat: '14A',
    operation: '910b6ce9-ae5d-4c8b-97a9-dfbca428d027',
    nickname: 'Anna',
  };
  const booked = await call('/reservations', 'anna', input);
  assert.equal(booked.status, 200);
  const reference = booked.data.reference;

  // An older ticket on another flight, as stored by an earlier booking.
  rows.set('reservationUsers/anna/tickets/' + earlierReference, {
    ...booked.data,
    reference: earlierReference,
    id: earlierFlight,
    confirmedAt: now - 86_400_000,
  });

  const mine = ownTickets((await call('/account', 'anna')).data);
  assert.deepEqual(
    mine.map((item) => item.reference),
    [reference, earlierReference],
    'own tickets, newest first',
  );
  assert.equal(ticketForFlight(mine, flight.id).reference, reference);
  assert.deepEqual(ownTickets((await call('/account', 'ben')).data), [], 'other account sees none');
  assert.equal((await call('/tickets/' + reference, 'ben')).status, 404);
  assert.equal((await call('/tickets/' + reference, 'anna')).data.reference, reference);

  const tickets = count('reservationUsers/anna/tickets/');
  const seats = count('reservationFlights/' + flight.id + '/seats/');
  const bookings = count('reservationBookings/');
  const replay = await call('/reservations', 'anna', input);
  assert.equal(replay.status, 200);
  assert.equal(replay.data.reference, reference, 'same attempt returns the same ticket');
  const again = await call('/reservations', 'anna', {
    ...input,
    operation: '810b6ce9-ae5d-4c8b-97a9-dfbca428d027',
  });
  assert.equal(again.status, 409);
  assert.equal(again.data.error, 'alreadyBooked');
  assert.equal(count('reservationUsers/anna/tickets/'), tickets);
  assert.equal(count('reservationFlights/' + flight.id + '/seats/'), seats);
  assert.equal(count('reservationBookings/'), bookings);
  const alias = 'f1b12c34-6d78-4123-a4f6-fabc123defab';
  const cancelled = 'a1b12c34-6d78-4123-a4f6-fabc123defab';
  const earlierPath = 'reservationUsers/anna/tickets/' + earlierReference;
  rows.set(earlierPath, { ...rows.get(earlierPath), scheduled: true });
  rows.set(SCHEDULE_PATH, { flights: [{ id: earlierFlight, flight: alias }] });
  rows.set('reservationUsers/anna/tickets/cancelled', {
    ...booked.data,
    id: cancelled,
    status: 'cancelled',
  });
  for (let index = 0; index < 250; index++) {
    rows.set('reservationUsers/anna/tickets/history-' + index, {
      ...booked.data,
      id: 'a1b12c34-6d78-4123-a4f6-' + String(index).padStart(12, '0'),
    });
  }
  const lookup = '/account/ownership?flight=' + alias + '&flight=' + cancelled + '&flight=' + alias;
  assert.equal(count('reservationUsers/anna/tickets/'), 253);
  ownershipReads.length = 0;
  assert.deepEqual(await call(lookup, 'anna'), { status: 200, data: { flightIds: [alias] } });
  assert.deepEqual(ownershipReads, [
    'reservationUsers/anna',
    SCHEDULE_PATH,
    { path: 'reservationUsers/anna/tickets', ids: [alias, cancelled, earlierFlight], count: 2 },
  ]);
  assert.deepEqual(await call(lookup, 'ben'), { status: 200, data: { flightIds: [] } });
  ownershipReads.length = 0;
  assert.equal((await call(lookup)).status, 401);
  assert.equal((await call('/account/ownership?flight=invalid', 'anna')).status, 400);
  assert.equal(
    (await call('/account/ownership?' + ('flight=' + alias + '&').repeat(31), 'anna')).status,
    400,
  );
  assert.deepEqual(ownershipReads, []);
  rows.set('reservationUsers/anna', { removing: true });
  assert.equal((await call(lookup, 'anna')).status, 409);
  console.log('PASS: own ticket list, current-flight recovery, isolation and no duplicate booking');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
