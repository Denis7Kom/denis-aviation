const assert = require('node:assert/strict');

(async () => {
  const {
    default: worker,
    bookingApi,
    runBookingMinute,
  } = await import('../booking-service/worker.js');
  const { bookingBuild, ProviderError, reportFailure } =
    await import('../booking-service/diagnostics.js');
  const { firestore, FirestoreError } = await import('../booking-service/firestore.js');
  const { lookupIdentity } = await import('../booking-service/google.js');
  const originalWarn = console.warn;
  const originalFetch = globalThis.fetch;
  const warnings = [];
  const secret = 'fixture-private-token-or-record';
  console.warn = (line) => warnings.push(line);
  let connections = 0;
  let authentication = 0;
  let reads = 0;
  let failure = null;
  let network = false;
  const env = { BOOKING_ORIGINS: 'https://denis7kom.github.io' };
  const api = bookingApi({
    authenticate: async (token) => {
      authentication++;
      if (token === 'failed') throw new ProviderError('identity', 429);
      return { uid: token, owner: token === 'owner' };
    },
    connect: async () => {
      connections++;
      if (network) return firestore({ project: 'fixture', token: secret });
      return {
        get: async (path) => {
          assert(['liveFlight/current', 'liveFlightManual/current'].includes(path));
          reads++;
          if (failure) throw failure;
          return { privateValue: secret };
        },
      };
    },
  });
  const call = (path, token, method = 'GET', origin = env.BOOKING_ORIGINS) =>
    api(
      new Request('https://booking.example' + path, {
        method,
        headers: { origin, ...(token ? { authorization: 'Bearer ' + token } : {}) },
      }),
      env,
    );
  try {
    let result = await call('/version');
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), bookingBuild);
    assert.equal(typeof bookingBuild.version, 'string');
    assert.deepEqual([connections, authentication, reads], [0, 0, 0]);
    assert.equal((await call('/version', null, 'GET', 'https://unrelated.invalid')).status, 403);
    assert.equal((await call('/admin/health')).status, 401);
    assert.equal((await call('/admin/health', 'passenger')).status, 403);
    assert.deepEqual([connections, reads], [0, 0]);
    assert.equal((await call('/admin/health', 'owner', 'POST')).status, 404);
    result = await call('/admin/health', 'owner');
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { ...bookingBuild, datastore: 'ok' });
    assert.equal(reads, 1);
    assert.equal(warnings.length, 0);

    // Owner gets only a safe code, not the document or upstream message.
    failure = new FirestoreError(429, 'RESOURCE_EXHAUSTED');
    failure.cause = secret;
    result = await call('/admin/health', 'owner');
    assert.equal(result.status, 503);
    assert.deepEqual(await result.json(), {
      ...bookingBuild,
      datastore: 'unavailable',
      diagnostic: { provider: 'firestore', status: 429, code: 'RESOURCE_EXHAUSTED' },
    });
    assert.equal(reads, 2);
    assert.equal(result.headers.get('x-booking-failure'), null);

    // Exercise the real Firestore REST adapter, not only an injected typed error.
    network = true;
    globalThis.fetch = async () =>
      Response.json(
        {
          error: { status: 'RESOURCE_EXHAUSTED', message: secret, details: [{ private: secret }] },
        },
        { status: 429 },
      );
    result = await call('/flight-manual');
    assert.equal(result.status, 503);
    assert.deepEqual(await result.json(), { error: 'unavailable' });
    assert.equal(result.headers.get('x-booking-failure'), 'capacity');
    assert.equal(result.headers.get('access-control-expose-headers'), 'X-Booking-Failure');
    assert.deepEqual(warnings.at(-1), {
      event: 'booking-failure',
      stage: 'api',
      provider: 'firestore',
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
    });

    globalThis.fetch = async () => {
      throw new Error(secret);
    };
    result = await call('/flight-manual');
    assert.equal(result.status, 503);
    assert.equal(result.headers.get('x-booking-failure'), null);
    assert.deepEqual(warnings.at(-1), {
      event: 'booking-failure',
      stage: 'api',
      provider: 'firestore',
      status: 503,
      code: 'UNAVAILABLE',
    });
    network = false;
    failure = new FirestoreError(403, secret);
    result = await call('/flight-manual');
    assert.equal(result.status, 503);
    assert.equal(result.headers.get('x-booking-failure'), null);
    assert.deepEqual(await result.json(), { error: 'unavailable' });
    assert.deepEqual(warnings.at(-1), {
      event: 'booking-failure',
      stage: 'api',
      provider: 'firestore',
      status: 403,
      code: null,
    });

    result = await call('/admin/health', 'failed');
    assert.equal(result.status, 503);
    assert.deepEqual(await result.json(), { error: 'unavailable' });
    assert.equal(result.headers.get('x-booking-failure'), null);
    assert.equal(warnings.at(-1).provider, 'identity');
    globalThis.fetch = async () => Response.json({ error: { message: secret } }, { status: 503 });
    await assert.rejects(
      lookupIdentity('fixture', { FIREBASE_WEB_API_KEY: secret }),
      (e) => e instanceof ProviderError && e.provider === 'identity' && e.status === 503,
    );

    assert.deepEqual(reportFailure(secret, { provider: secret, status: 429, code: secret }), {
      provider: 'unknown',
      status: null,
      code: null,
    });
    const now = Date.parse('2027-01-08T10:01:00Z');
    await assert.rejects(
      runBookingMinute({}, now, {
        read: async () => ({ pilots: [], prefiles: [] }),
        track: async () => 'changed',
        schedule: async () => {
          throw new FirestoreError(429, 'RESOURCE_EXHAUSTED');
        },
        credit: async () => assert.fail('requires planner'),
        fleet: async () => 'idle',
        log: async () => assert.fail('requires planner'),
        record: async () => 'idle',
      }),
      /Booking minute failed: schedule/,
    );
    assert.deepEqual(warnings.at(-1), {
      event: 'booking-failure',
      stage: 'schedule',
      provider: 'firestore',
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
    });
    // The real scheduled entry point exposes only a safe stage when service config is absent.
    await assert.rejects(
      worker.scheduled({ cron: '* * * * *' }, { FIREBASE_PROJECT: secret }),
      /Booking scheduled failed: connect/,
    );
    assert.deepEqual(warnings.at(-1), {
      event: 'booking-failure',
      stage: 'connect',
      provider: 'configuration',
      status: null,
      code: null,
    });
    assert(
      !JSON.stringify(warnings).includes(secret),
      'no raw private values in structured diagnostic logs',
    );
  } finally {
    console.warn = originalWarn;
    globalThis.fetch = originalFetch;
  }
  console.log(
    'PASS: independent booking build, owner-only one-read health and sanitized structured diagnostics',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
