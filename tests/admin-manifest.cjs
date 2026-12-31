const assert = require('node:assert/strict');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const now = Date.UTC(2027, 0, 5, 12);
  const flight = '11111111-1111-4111-8111-111111111111';
  const rows = new Map([
    [
      'liveFlight/current',
      { id: flight, callsign: 'DENIS1', departure: 'UUEE', arrival: 'LIRF', aircraft: 'B77W' },
    ],
    ['reservationBookings/r2', { uid: 'bob', flight }],
    ['reservationBookings/r1', { uid: 'alice', flight }],
    ['reservationBookings/r3', { uid: 'eve', flight: '22222222-2222-4222-8222-222222222222' }],
    [
      'reservationUsers/alice/tickets/r1',
      { seat: '2A', cabin: 'business', passenger: 'Alice A.', confirmedAt: 1, email: 'secret' },
    ],
    [
      'reservationUsers/bob/tickets/r2',
      { seat: '12C', cabin: 'economy', passenger: 'Bob B.', confirmedAt: 2 },
    ],
  ]);
  let scans = 0;
  let batches = 0;
  let queries = 0;
  const store = {
    get: async (path) => rows.get(path) ?? null,
    getAll: async (paths) => {
      batches++;
      return paths.map((path) => rows.get(path) ?? null);
    },
    findDocuments: async (path, field, values, { after = '', limit = 200 } = {}) => {
      queries++;
      return [...rows]
        .filter(([key]) => key.startsWith(path + '/'))
        .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value }))
        .filter((row) => values.includes(row[field]) && row.id > after)
        .sort((a, b) => (a.id < b.id ? -1 : 1))
        .slice(0, limit);
    },
    listDocuments: async (path) => {
      if (path === 'reservationBookings') scans++;
      return [...rows]
        .filter(([key]) => key.startsWith(path + '/'))
        .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value }));
    },
  };
  const api = bookingApi({
    connect: async () => store,
    now: () => now,
    authenticate: async (token) =>
      token === 'none' ? null : { uid: token, owner: token === 'owner' },
  });
  const call = async (token, method = 'GET', query = '', path = '/admin/manifest') => {
    const response = await api(
      new Request('https://booking.example' + path + query, {
        method,
        headers: {
          origin: 'https://denis7kom.github.io',
          ...(token ? { authorization: 'Bearer ' + token } : {}),
        },
      }),
      { BOOKING_ORIGINS: 'https://denis7kom.github.io' },
    );
    return { status: response.status, data: await response.json() };
  };

  // TCS-ADM-02: owner reads the manifest of the current flight only, in seat order.
  const owner = await call('owner');
  assert.equal(owner.status, 200);
  assert.equal(owner.data.flight.callsign, 'DENIS1');
  assert.deepEqual(
    owner.data.rows.map((row) => row.seat),
    ['2A', '12C'],
  );
  assert.deepEqual(Object.keys(owner.data.rows[0]).sort(), [
    'cabin',
    'confirmedAt',
    'passenger',
    'reference',
    'seat',
  ]);
  // Non-owners, anonymous callers and other methods are refused; no data leaks.
  assert.equal((await call('alice')).status, 403);
  assert.equal((await call(null)).status, 401);
  assert.equal((await call('owner', 'POST')).status, 404);
  // No current flight: an empty manifest.
  rows.delete('liveFlight/current');
  assert.deepEqual((await call('owner')).data, { flight: null, rows: [] });

  const overview = '?view=upcoming';
  assert.deepEqual((await call('owner', 'GET', overview)).data, { manifests: [] });

  const base = { departure: 'LIRN', arrival: 'EGLL', aircraft: 'A321' };
  const entry = (n, status, minutes) => ({
    ...base,
    id: n.toString().repeat(8) + '-1111-4111-8111-111111111111',
    status,
    departsAt: now + minutes * 60_000,
  });
  const upcoming = entry(2, 'published', 30);
  const empty = entry(3, 'scheduled', 10);
  const linked = { ...entry(4, 'published', 20), flight };
  rows.set('flightSchedule/current', {
    flights: [
      upcoming,
      linked,
      empty,
      entry(5, 'published', -1),
      entry(6, 'draft', 10),
      entry(7, 'cancelled', 10),
      entry(8, 'completed', 10),
      entry(9, 'departed', -10),
    ],
  });
  rows.set('liveFlight/current', { ...base, id: flight, status: 'active', blockOffAt: now - 1 });
  rows.get('reservationBookings/r3').flight = upcoming.id;
  rows.set('reservationUsers/eve/tickets/r3', { seat: '2A', passenger: 'Eve', confirmedAt: 3 });
  rows.get('reservationBookings/r1').flight = linked.id;
  rows.set('reservationBookings/cancelled', { uid: 'eve', flight: empty.id, cancelled: true });
  rows.set('reservationUsers/eve/tickets/cancelled', { seat: '3A', passenger: 'Cancelled' });

  rows.set('reservationBookings/missing', { uid: 'eve', flight: upcoming.id });
  rows.set('reservationBookings/outdated', { uid: 'eve', flight: upcoming.id });
  rows.set('reservationUsers/eve/tickets/outdated', { seat: '4A', status: 'cancelled' });

  scans = batches = queries = 0;
  const result = await call('owner', 'GET', overview);
  assert.equal(result.status, 200);
  const manifests = result.data.manifests;
  assert.deepEqual(
    manifests.map(({ id }) => id),
    [flight, empty.id, upcoming.id],
  );
  assert.deepEqual(
    manifests.map(({ current }) => current),
    [true, false, false],
  );
  assert.deepEqual(
    manifests.map(({ open }) => open),
    [false, true, true],
  );
  assert.equal(manifests[0].scheduleId, linked.id);
  assert.equal(manifests[0].flight.departsAt, linked.departsAt);
  assert.deepEqual(
    manifests.map(({ rows }) => rows.map(({ passenger }) => passenger)),
    [['Alice A.', 'Bob B.'], [], ['Eve']],
  );
  assert.equal(scans, 0, 'no scan of booking history');
  assert.equal(queries, 1, 'a single indexed query for the whole overview');
  assert.equal(batches, 1, 'ticket documents are read together');

  const schedule = await call('owner', 'GET', '', '/admin/schedule');
  assert.equal(schedule.status, 200);
  assert.equal(
    schedule.data.flights.find(({ id }) => id === upcoming.id).tickets,
    manifests.find(({ id }) => id === upcoming.id).rows.length,
    'the planner and manifest exclude missing and cancelled tickets',
  );

  rows.get('liveFlight/current').status = 'completed';
  const after = await call('owner', 'GET', overview);
  assert.deepEqual(
    after.data.manifests.map(({ id }) => id),
    [empty.id, upcoming.id],
  );
  assert.equal((await call('alice', 'GET', overview)).status, 403);
  assert.equal((await call(null, 'GET', overview)).status, 401);
  console.log(
    'PASS: protected manifest, all upcoming flights, current flight alias and passenger grouping',
  );
})();
