const assert = require('node:assert/strict');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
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
    seat: '25A',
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
  let queue = Promise.resolve();
  const store = {
    get: async (path) => rows.get(path) ?? null,
    list: async (prefix) =>
      [...rows.keys()]
        .filter((path) => path.startsWith(prefix + '/'))
        .map((path) => path.slice(prefix.length + 1)),
    listDocuments: async (path) =>
      [...rows]
        .filter(([key]) => key.startsWith(path + '/') && !key.slice(path.length + 1).includes('/'))
        .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value })),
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
    seat: '25A',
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
  console.log('PASS: own ticket list, current-flight recovery, isolation and no duplicate booking');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
