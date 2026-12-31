const assert = require('node:assert/strict');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const { quoteFare } = await import('../booking-service/fare.js');
  const now = Date.parse('2026-12-20T12:00:00Z');
  const flight = {
    id: 'a0b12c34-6d78-4123-a4f6-fabc123defab',
    status: 'active',
    phase: 'pushback',
    boardingClosed: false,
    telemetryTime: now,
    callsign: 'TEST74',
    departure: 'UUEE',
    arrival: 'LIRF',
    aircraft: 'B77W',
  };
  const documents = new Map([['liveFlight/current', flight]]);
  let chain = Promise.resolve();
  const connect = async () => ({
    get: async (path) => documents.get(path) ?? null,
    listDocuments: async (prefix) =>
      [...documents]
        .filter(([path]) => path.startsWith(prefix + '/'))
        .map(([path, data]) => ({ id: path.slice(prefix.length + 1), ...data })),
    transaction: (run) => {
      const job = chain.then(async () => {
        const tx = {
          get: async (...paths) => paths.map((path) => documents.get(path) ?? null),
          create: (path, data) => ({ path, data }),
        };
        const { result, writes } = await run(tx);
        for (const { path } of writes) assert(!documents.has(path), 'atomic create conflict');
        for (const { path, data } of writes) documents.set(path, data);
        return result;
      });
      chain = job.catch(() => {});
      return job;
    },
  });
  let filed = 120;
  const api = bookingApi({
    connect,
    authenticate: async (token) => token,
    now: () => now,
    plan: async () => filed,
  });
  const env = { BOOKING_ORIGINS: 'https://denis7kom.github.io' };
  const request = (path, user, payload) =>
    new Request('https://booking.example' + path, {
      method: payload ? 'POST' : 'GET',
      headers: {
        origin: 'https://denis7kom.github.io',
        ...(user ? { authorization: 'Bearer ' + user } : {}),
        ...(payload ? { 'content-type': 'application/json' } : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
  const call = async (path, user, data) => {
    const response = await api(request(path, user, data), env);
    return { status: response.status, data: await response.json() };
  };
  const available = await call('/availability');
  assert.equal(available.status, 200);
  assert.deepEqual(available.data.taken, []);
  const select = {
    ...available.data.itinerary,
    flight: flight.id,
    cabin: 'comfort',
    seat: '25A',
  };
  const quote = await call('/quote', 'alice', select);
  assert.equal(quote.status, 200);
  assert.equal(quote.data.totalCents, 0);
  assert.equal(
    quote.data.fareCents,
    quoteFare(
      'UUEE',
      'LIRF',
      { cabin: 'comfort', attributes: ['window', 'exit', 'extraLegroom'] },
      120,
    ).fareCents,
  );
  // TCS-BOOK-12: the owner's discount changes the amount due, never the fare.
  documents.set('bookingSettings/current', { discountPercent: 50 });
  const half = await call('/quote', 'alice', select);
  assert.equal(half.data.fareCents, quote.data.fareCents);
  assert.equal(half.data.totalCents, half.data.fareCents - half.data.discountCents);
  assert.equal(half.data.discountCents, Math.round(half.data.fareCents / 2));
  documents.delete('bookingSettings/current');
  const input = {
    ...select,
    operation: '910b6ce9-ae5d-4c8b-97a9-dfbca428d027',
    nickname: 'Test passenger',
  };
  // Which of the two concurrent requests wins is not defined: assert the outcome, not the order.
  const attempts = [
    ['alice', input],
    ['bob', { ...input, operation: '810b6ce9-ae5d-4c8b-97a9-dfbca428d027' }],
  ];
  const results = await Promise.all(
    attempts.map(([user, data]) => call('/reservations', user, data)),
  );
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
  const first = results.findIndex(({ status }) => status === 200);
  const winner = results[first];
  const loser = results[1 - first];
  const [champion, championInput] = attempts[first];
  const [other] = attempts[1 - first];
  assert.equal(loser.data.error, 'taken');
  // TCS-BOOK-18: everybody sees the name of a taken seat, never the account; a passenger hidden by
  // the owner and a seat taken before the rule have no name.
  const seatsNow = async () => {
    // A new service has no answer kept for three seconds.
    const fresh = bookingApi({ connect, now: () => now, plan: async () => filed });
    const reply = await (await fresh(request('/availability'), env)).json();
    return [reply.taken, reply.passengers, JSON.stringify(reply).includes(champion)];
  };
  assert.deepEqual(await seatsNow(), [['25A'], { '25A': 'Test passenger' }, false]);
  documents.set('topHidden/' + champion, { id: champion });
  assert.deepEqual(await seatsNow(), [['25A'], {}, false]);
  documents.delete('topHidden/' + champion);
  const oldSeat = 'reservationFlights/' + flight.id + '/seats/25C';
  documents.set(oldSeat, { seat: '25C' });
  assert.deepEqual((await seatsNow())[1], { '25A': 'Test passenger' });
  documents.delete(oldSeat);
  assert.equal((await call('/tickets/' + winner.data.reference, other)).status, 404);
  assert.equal((await call('/tickets/' + winner.data.reference, champion)).status, 200);
  assert.equal(
    (await call('/reservations', champion, championInput)).data.reference,
    winner.data.reference,
  );
  assert.equal(
    (await call('/reservations', champion, { ...championInput, seat: '25C' })).data.error,
    'operation',
  );
  assert.equal(
    (
      await call('/reservations', champion, {
        ...championInput,
        operation: '710b6ce9-ae5d-4c8b-97a9-dfbca428d027',
        seat: '25C',
      })
    ).data.error,
    'alreadyBooked',
  );
  const { cabinSeats } = await import('../booking-service/passenger-cabin.js');
  const { CABIN_DETAIL_POLICY } = await import('../src/data/policy-version.js');
  const projection = cabinSeats(
    [
      { id: '1A', uid: 'new', name: 'Test Passenger', cabinInitials: true },
      { id: '1B', uid: 'legacy', name: 'Legacy Traveler' },
      { id: '1C', uid: 'allowed', name: 'Legacy Opt In', shareCabin: true },
      { id: '1D', uid: 'hidden', name: 'Hidden Traveler', cabinPolicy: CABIN_DETAIL_POLICY },
      { id: '1E', uid: 'new-policy', name: 'New Traveler', cabinPolicy: CABIN_DETAIL_POLICY },
      { id: '1F', uid: 'unknown', name: 'Unknown Policy', cabinPolicy: '99.9' },
      {
        id: '1G',
        uid: 'conflict',
        name: 'Restrict Traveler',
        cabinInitials: true,
        cabinPolicy: CABIN_DETAIL_POLICY,
      },
      { id: '1H', name: 'Unlinked Name', cabinPolicy: CABIN_DETAIL_POLICY },
    ],
    [{ id: 'hidden' }],
    false,
  );
  assert.deepEqual(projection.taken, ['1A', '1B', '1C', '1D', '1E', '1F', '1G', '1H']);
  assert.deepEqual(projection.passengers, {
    '1A': 'TP',
    '1C': 'Legacy Opt In',
    '1E': 'New Traveler',
    '1G': 'RT',
  });

  assert.deepEqual(
    cabinSeats([{ id: '1H', name: 'Unlinked Name', cabinPolicy: CABIN_DETAIL_POLICY }], [], true),
    { taken: ['1H'], passengers: {} },
  );
  const route = '/account/cabin?flight=' + flight.id;
  assert.equal((await call(route)).status, 401);
  assert.equal((await call(route, 'charlie')).status, 404);
  const opted = await call('/reservations', other, {
    ...input,
    operation: '510b6ce9-ae5d-4c8b-97a9-dfbca428d027',
    seat: '25C',
    nickname: 'Cabin opt-in',
    shareCabin: true,
  });
  assert.equal(opted.status, 200);
  assert.equal(opted.data.shareCabin, true);
  assert.deepEqual((await call(route, champion)).data, {
    taken: ['25A', '25C'],
    passengers: { '25A': 'Test passenger', '25C': 'Cabin opt-in' },
    seat: '25A',
  });

  const newInput = {
    ...input,
    operation: crypto.randomUUID(),
    seat: '25D',
    nickname: 'New Passenger',
    cabinPolicy: CABIN_DETAIL_POLICY,
  };
  const newer = await call('/reservations', 'new-test-uid', newInput);
  assert.equal(newer.status, 200);
  assert.equal(newer.data.cabinPolicy, CABIN_DETAIL_POLICY);
  assert.equal(
    (await call('/reservations', 'new-test-uid', newInput)).data.reference,
    newer.data.reference,
  );
  const oldInput = {
    ...input,
    operation: crypto.randomUUID(),
    seat: '25E',
    nickname: 'Initials Passenger',
    cabinPolicy: '2.12',
  };
  const older = await call('/reservations', 'old-test-uid', oldInput);
  assert.equal(older.status, 200);
  assert.equal(
    older.data.cabinInitials,
    true,
    'cached 2.12 client keeps initials-only after sales',
  );
  assert.equal(older.data.cabinPolicy, undefined);
  assert.deepEqual((await seatsNow())[1], {
    '25A': 'Test passenger',
    '25C': 'Cabin opt-in',
    '25D': 'New Passenger',
    '25E': 'Initials Passenger',
  });
  assert.equal(
    documents.get('reservationFlights/' + flight.id + '/seats/25D').cabinPolicy,
    CABIN_DETAIL_POLICY,
  );
  assert.equal(documents.get('reservationFlights/' + flight.id + '/seats/25E').cabinInitials, true);
  flight.phase = 'taxiOut';
  flight.boardingClosed = true;
  assert.equal(
    (await call('/reservations', champion, championInput)).data.reference,
    winner.data.reference,
  );
  assert.equal(
    (
      await call('/reservations', 'charlie', {
        ...input,
        operation: '610b6ce9-ae5d-4c8b-97a9-dfbca428d027',
        seat: '25C',
      })
    ).data.error,
    'closed',
  );
  // TCS-OWNED-04: non-buyers and guests cannot use the private cabin. Pre-existing seats
  // have no consent for the closed flight and stay occupied without a name.
  assert.deepEqual((await call(route, champion)).data, {
    taken: ['25A', '25C', '25D', '25E'],
    passengers: { '25C': 'Cabin opt-in', '25D': 'New Passenger', '25E': 'IP' },
    seat: '25A',
  });
  const result = await call(route, champion);
  assert(!JSON.stringify(result.data).includes('Initials Passenger'));
  assert(!JSON.stringify(result.data).includes('new-test-uid'));
  assert(!JSON.stringify(result.data).includes(newer.data.reference));
  assert.equal((await call(route, 'charlie')).status, 404);
  documents.set('topHidden/' + other, { id: other });
  documents.set('topHidden/new-test-uid', { id: 'new-test-uid' });
  assert.deepEqual((await call(route, champion)).data.passengers, { '25E': 'IP' });
  documents.delete('topHidden/new-test-uid');
  documents.delete('topHidden/' + other);
  const lock = 'reservationUsers/' + other + '/flights/' + flight.id;
  documents.delete(lock);
  assert.equal((await call(route, other)).status, 404, 'revoked ticket loses cabin access');

  const scheduledId = flight.id;
  const livePath = 'liveFlight/current';
  const schedulePath = 'flightSchedule/current';
  documents.delete(livePath);
  const delayed = {
    ...available.data.itinerary,
    status: 'published',
    departsAt: now - 60_000,
  };
  documents.set(schedulePath, { flights: [delayed] });
  assert.equal((await call(route, champion)).status, 200, 'late flight still waiting at the gate');
  delayed.departsAt = now - 3 * 3600_000 - 1;
  assert.equal((await call(route, champion)).status, 404, 'stale unused departure has expired');
  documents.set(livePath, flight);
  const actualId = 'c0b12c34-6d78-4123-a4f6-fabc123defab';
  documents.set('flightSchedule/current', {
    flights: [{ id: scheduledId, flight: actualId, status: 'departed' }],
  });
  flight.id = actualId;
  const actual = 'reservationFlights/' + actualId;
  documents.set(actual, available.data.itinerary);
  documents.set(actual + '/seats/25F', {
    uid: 'actualPassenger',
    name: 'Live passenger',
    shareCabin: true,
    reference: 'actual-booking',
  });
  assert.deepEqual((await call(route, champion)).data.passengers, {
    '25C': 'Cabin opt-in',
    '25D': 'New Passenger',
    '25E': 'IP',
    '25F': 'Live passenger',
  });
  flight.status = 'completed';
  assert.equal((await call(route, champion)).status, 404, 'arrival ends viewing access');

  assert.equal(quoteFare('UUEE', 'UUEE', { cabin: 'economy', attributes: [] }, 120), null);
  assert.equal(quoteFare('XXXX', 'LIRF', { cabin: 'economy', attributes: [] }, 120), null);
  console.log('PASS: booking concurrency, private ticket, retry, cutoff and fare');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
