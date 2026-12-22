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
  assert.equal(quoteFare('UUEE', 'UUEE', { cabin: 'economy', attributes: [] }, 120), null);
  assert.equal(quoteFare('XXXX', 'LIRF', { cabin: 'economy', attributes: [] }, 120), null);
  console.log('PASS: booking concurrency, private ticket, retry, cutoff and fare');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
