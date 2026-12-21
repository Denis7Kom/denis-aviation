const assert = require('node:assert/strict');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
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
  const store = {
    get: async (path) => rows.get(path) ?? null,
    listDocuments: async (path) =>
      [...rows]
        .filter(([key]) => key.startsWith(path + '/'))
        .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value })),
  };
  const api = bookingApi({
    connect: async () => store,
    authenticate: async (token) =>
      token === 'none' ? null : { uid: token, owner: token === 'owner' },
  });
  const call = async (token, method = 'GET') => {
    const response = await api(
      new Request('https://booking.example/admin/manifest', {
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
  console.log('PASS: owner-only read-only manifest of the current flight');
})();
