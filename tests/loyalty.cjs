const assert = require('node:assert/strict');

(async () => {
  const { accountSummary, eligibleFlight } = await import('../booking-service/loyalty.js');
  const { bookingApi } = await import('../booking-service/worker.js');
  const flightId = 'a0b12c34-6d78-4123-a4f6-fabc123defab';
  const aliceRef = '91ab6ce9-ae5d-4c8b-97a9-dfbca428d027';
  const bobRef = '81ab6ce9-ae5d-4c8b-97a9-dfbca428d027';
  const start = Date.parse('2026-12-20T12:00:00Z');
  const end = start + 2 * 3600_000;
  const flight = {
    id: flightId,
    status: 'completed',
    phase: 'parked',
    departure: 'UUEE',
    arrival: 'LIRF',
    aircraft: 'B77W',
    logon: start - 60_000,
    blockOffAt: start,
    blockOnAt: end,
    telemetryTime: end,
    timingReliable: true,
    arrivalStationary: true,
    autoArrivalGate: 'A10',
  };
  const ticket = (reference) => ({
    reference,
    id: flightId,
    departure: 'UUEE',
    arrival: 'LIRF',
    aircraft: 'B77W',
    callsign: 'TEST71',
    seat: '25A',
    confirmedAt: start + 30_000,
    distanceKm: 2300,
  });
  const rows = new Map([
    ['flightHistory/' + flightId, flight],
    ['reservationUsers/alice/tickets/' + aliceRef, ticket(aliceRef)],
    ['reservationUsers/bob/tickets/' + bobRef, ticket(bobRef)],
    ['reservationBookings/' + aliceRef, { uid: 'alice', flight: flightId }],
    ['reservationBookings/' + bobRef, { uid: 'bob', flight: flightId }],
  ]);
  let queue = Promise.resolve();
  const store = {
    get: async (path) => rows.get(path) ?? null,
    listDocuments: async (path) =>
      [...rows]
        .filter(([key]) => key.startsWith(path + '/') && !key.slice(path.length + 1).includes('/'))
        .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value })),
    transaction(run) {
      const task = queue.then(async () => {
        const tx = {
          get: async (...paths) => paths.map((path) => rows.get(path) ?? null),
          list: (path) => store.listDocuments(path),
          create: (path, data) => ({ action: 'create', path, data }),
          update: (path, data) => ({ action: 'update', path, data }),
          delete: (path) => ({ action: 'delete', path }),
        };
        const { result, writes } = await run(tx);
        for (const write of writes) {
          assert.equal(rows.has(write.path), write.action !== 'create');
          if (write.action === 'delete') rows.delete(write.path);
          else rows.set(write.path, write.data);
        }
        return result;
      });
      queue = task.catch(() => {});
      return task;
    },
  };
  const api = bookingApi({
    connect: async () => store,
    authenticate: async (token) => ({ uid: token, owner: token === 'owner' }),
    now: () => end,
  });
  const call = async (path, identity, payload) => {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: payload ? 'POST' : 'GET',
        headers: {
          origin: 'https://denis7kom.github.io',
          authorization: 'Bearer ' + identity,
          ...(payload ? { 'content-type': 'application/json' } : {}),
        },
        body: payload ? JSON.stringify(payload) : undefined,
      }),
      { BOOKING_ORIGINS: 'https://denis7kom.github.io' },
    );
    return { status: response.status, data: await response.json() };
  };

  assert.equal((await call('/account/reconcile', 'alice', {})).data.credits, 1);
  assert(!rows.has('publicPassengers/alice'), 'no nickname, not listed');
  const first = await call('/account', 'alice');
  assert.equal(first.status, 200);
  const originalList = store.listDocuments;
  const lists = [];
  store.listDocuments = async (path) => {
    lists.push(path);
    return originalList(path);
  };
  const combined = await call('/account/reconcile?include=account', 'alice', {});
  store.listDocuments = originalList;
  assert.deepEqual(combined.data, { credits: 0, account: first.data });
  for (const name of ['tickets', 'journeys'])
    assert.equal(lists.filter((path) => path.endsWith('/' + name)).length, 1);
  // Simulate a credit committed between the list and the transaction.
  let stale = true;
  store.listDocuments = async (path) => {
    if (stale && path.endsWith('/journeys')) {
      stale = false;
      return [];
    }
    return originalList(path);
  };
  const concurrent = await call('/account/reconcile?include=account', 'alice', {});
  store.listDocuments = originalList;
  assert.deepEqual(concurrent.data, { credits: 0, account: first.data });
  assert.equal(first.data.summary.durationMs, end - start);
  assert.equal(first.data.summary.tier, 'Bronze');
  assert.equal(first.data.summary.completedFlights, 1);
  const { routeKm } = await import('../booking-service/fare.js');
  assert.equal(first.data.summary.distanceKm, routeKm('UUEE', 'LIRF'));
  assert(first.data.summary.distanceKm > 2000, 'credited journey keeps its route distance');
  assert.equal(routeKm('UUEE', 'UUEE'), null);
  assert.equal(routeKm('XXXX', 'LIRF'), null);
  assert.equal(first.data.summary.airports.length, 2);
  assert.equal(first.data.summary.countries, 2);
  assert.equal(first.data.tickets.length, 1);
  assert.equal(first.data.tickets[0].reference, aliceRef);
  assert.equal(
    (await call('/account/profile', 'alice', { action: 'rename', nickname: 'Aviator' })).status,
    200,
  );
  assert.equal((await call('/account', 'alice')).data.nickname, 'Aviator');
  assert.deepEqual(
    { ...rows.get('publicPassengers/alice') },
    { nickname: 'Aviator', tier: 'Bronze', durationMs: end - start, reachedAt: end },
    'a nickname and a credited journey list the passenger',
  );
  assert.deepEqual((await call('/leaderboard')).data.passengers, [
    { nickname: 'Aviator', tier: 'Bronze', durationMs: end - start },
  ]);
  assert.equal((await call('/account/reconcile', 'bob', {})).data.credits, 1);
  assert.equal((await call('/account', 'bob')).data.tickets[0].reference, bobRef);
  assert.equal((await call('/account', 'bob')).data.nickname, '');
  assert.equal((await call('/account/reconcile', 'alice', {})).data.credits, 0);
  assert.equal((await call('/account', 'alice')).data.summary.completedFlights, 1);
  assert.equal(
    [...rows.keys()].filter((path) => path.startsWith('reservationUsers/alice/ledger/')).length,
    1,
  );
  assert.equal(
    (
      await call('/admin/review', 'alice', {
        action: 'reverse',
        reference: aliceRef,
        reason: 'Invalid flight evidence',
      })
    ).status,
    403,
  );
  const reversed = await call('/admin/review', 'owner', {
    action: 'reverse',
    reference: aliceRef,
    reason: 'Invalid flight evidence',
  });
  assert.equal(reversed.status, 200);
  assert(!rows.has('publicPassengers/alice'), 'a reversed journey removes the entry');
  assert.equal((await call('/account', 'alice')).data.summary.durationMs, 0);
  assert.equal((await call('/account', 'alice')).data.summary.airports.length, 0);
  assert.equal((await call('/account', 'bob')).data.summary.durationMs, end - start);
  const corrected = await call('/admin/review', 'owner', {
    action: 'correct',
    reference: aliceRef,
    reason: 'Verified earlier movement from owner log',
    blockOffAt: start - 30_000,
    blockOnAt: end,
  });
  assert.equal(corrected.status, 200);
  assert.equal(corrected.data.revision, 3);
  assert.equal(rows.get('publicPassengers/alice').durationMs, end - start + 30_000);
  assert.equal((await call('/account', 'alice')).data.summary.durationMs, end - start + 30_000);
  assert.equal(
    [...rows.keys()].filter((path) => path.startsWith('reservationUsers/alice/ledger/')).length,
    3,
  );
  flight.timingReliable = false;
  assert.equal(eligibleFlight(ticket(aliceRef), flight), false);
  const pendingRef = '71ab6ce9-ae5d-4c8b-97a9-dfbca428d027';
  rows.set('reservationUsers/charlie/tickets/' + pendingRef, ticket(pendingRef));
  assert.equal((await call('/account/reconcile', 'charlie', {})).data.credits, 0);
  assert.equal((await call('/account', 'charlie')).data.summary.durationMs, 0);
  assert.equal(
    eligibleFlight(ticket(aliceRef), { ...flight, timingReliable: true, arrival: 'LIMC' }),
    true,
  );

  for (const [minimum, tier] of [
    [0, 'Explorer'],
    [1, 'Bronze'],
    [4, 'Silver'],
    [10, 'Gold'],
    [20, 'Platinum'],
    [40, 'Diamond'],
    [80, 'Elite'],
  ]) {
    const journey = [
      { status: 'credited', durationMs: minimum * 3600_000, departure: 'UUEE', arrival: 'LIRF' },
    ];
    assert.equal(accountSummary(journey).tier, tier);
    if (minimum) {
      journey[0].durationMs--;
      assert.notEqual(accountSummary(journey).tier, tier);
    }
  }
  assert.equal(accountSummary([{ status: 'reversed', durationMs: 99 * 3600_000 }]).durationMs, 0);
  assert.equal(
    accountSummary([
      { status: 'credited', durationMs: 1, departure: 'UUEE', arrival: 'LIRF' },
      { status: 'credited', durationMs: 1, departure: 'LIRF', arrival: 'UUEE' },
    ]).airports.length,
    2,
  );
  console.log(
    'PASS: full block time, one credit, private accounts, owner reversal, correction and tier boundaries',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
