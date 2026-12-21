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
    list: async (prefix) =>
      [...documents.keys()]
        .filter((path) => path.startsWith(prefix + '/'))
        .map((path) => path.slice(prefix.length + 1)),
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
    seat: '11A',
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
  const input = {
    ...select,
    operation: '910b6ce9-ae5d-4c8b-97a9-dfbca428d027',
    nickname: 'Test passenger',
  };
  const [winner, loser] = await Promise.all([
    call('/reservations', 'alice', input),
    call('/reservations', 'bob', { ...input, operation: '810b6ce9-ae5d-4c8b-97a9-dfbca428d027' }),
  ]);
  assert.equal(winner.status, 200);
  assert.equal(loser.status, 409);
  assert.equal(loser.data.error, 'taken');
  assert.equal((await call('/tickets/' + winner.data.reference, 'bob')).status, 404);
  assert.equal((await call('/tickets/' + winner.data.reference, 'alice')).status, 200);
  assert.equal((await call('/reservations', 'alice', input)).data.reference, winner.data.reference);
  assert.equal(
    (await call('/reservations', 'alice', { ...input, seat: '11C' })).data.error,
    'operation',
  );
  assert.equal(
    (
      await call('/reservations', 'alice', {
        ...input,
        operation: '710b6ce9-ae5d-4c8b-97a9-dfbca428d027',
        seat: '11C',
      })
    ).data.error,
    'alreadyBooked',
  );
  flight.phase = 'taxiOut';
  flight.boardingClosed = true;
  assert.equal((await call('/reservations', 'alice', input)).data.reference, winner.data.reference);
  assert.equal(
    (
      await call('/reservations', 'charlie', {
        ...input,
        operation: '610b6ce9-ae5d-4c8b-97a9-dfbca428d027',
        seat: '11C',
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
