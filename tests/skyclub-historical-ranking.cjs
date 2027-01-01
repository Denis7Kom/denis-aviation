const assert = require('node:assert/strict');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const { skyclubRanking, publicEntry } = await import('../booking-service/ranking.js');
  const hour = 3600_000;
  const now = Date.parse('2027-01-01T12:00:00Z');
  const rows = new Map();
  const records = [];
  let projectionReads = 0;
  let historyReads = 0;
  const batches = [];
  const seed = (
    id,
    hours,
    reachedAt,
    { preference, legacy = hours, migrated = true, hidden, removing, consent = true } = {},
  ) => {
    const nickname = 'Passenger ' + id;
    const profile = {
      nickname,
      ...(consent ? { consent: { version: '2.13' } } : {}),
      ...(preference !== undefined ? { skyclubRanking: preference } : {}),
    };
    rows.set('reservationUsers/' + id, { removing: !!removing });
    rows.set('reservationUsers/' + id + '/profile/current', profile);
    if (hidden) rows.set('topHidden/' + id, { hidden: true });
    if (migrated)
      rows.set('reservationUsers/' + id + '/wallet/current', {
        legacyDurationMs: legacy * hour,
        sm: 9999,
        xp: 9999,
        reservedSm: 100,
      });
    const journey = {
      status: 'credited',
      departure: 'LIRN',
      arrival: 'EGLL',
      durationMs: hours * hour,
      blockOnAt: reachedAt,
    };
    const entry = { id, ...publicEntry(profile, [journey]) };
    if (preference === true)
      Object.assign(entry, {
        status: 'Silver',
        level: 8,
        values: { all: { prefix: 'all', hours: hours * hour, flights: 9, xp: 2250 } },
      });
    records.push(entry);
    if (legacy !== hours && legacy > 0)
      rows.set('reservationUsers/' + id + '/journeys', [
        { ...journey, durationMs: legacy * hour, blockOnAt: reachedAt - hour },
        { ...journey, durationMs: (hours - legacy) * hour, reward: { sm: 100, xp: 150 } },
      ]);
  };
  seed('hidden', 100, now, { hidden: true });
  seed('withdrawn', 90, now, { preference: false });
  seed('removing', 80, now, { removing: true });
  seed('unconsented', 70, now, { consent: false });
  seed('new-private', 60, now, { legacy: 0 });
  seed('mixed', 50, now, { legacy: 8 });
  seed('old-first', 20, now - 2 * hour, { migrated: false });
  seed('v2-second', 20, now - hour, { preference: true });
  seed('old-third', 12, now);
  seed('old-fourth', 10, now);
  seed('not-needed', 5, now);

  const store = {
    get: async (path) => rows.get(path) ?? null,
    getAll: async (paths) => {
      batches.push(paths.length);
      return paths.map((path) => rows.get(path) ?? null);
    },
    listDocuments: async (path) => {
      if (path === 'publicPassengers') {
        projectionReads++;
        return [...records];
      }
      historyReads++;
      assert.ok(path.endsWith('/journeys'));
      return rows.get(path) ?? [];
    },
    rankedDocuments: async () =>
      assert.fail('default hours uses the existing historical projection'),
  };
  const expected = ['Passenger old-first', 'Passenger v2-second', 'Passenger old-third'];
  const api = bookingApi({
    connect: async () => store,
    authenticate: async () => assert.fail('public'),
    now: () => now,
  });
  const call = async () => {
    const response = await api(new Request('https://booking.example/leaderboard'), {
      SKYCLUB_V2_ACCRUAL: 'true',
      SKYCLUB_V2_UI: 'true',
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  const first = await call();
  assert.equal(first.version, 2);
  assert.deepEqual(
    first.passengers.map((p) => p.nickname),
    expected,
  );
  assert.deepEqual(Object.keys(first.passengers[0]).sort(), [
    'durationMs',
    'legacy',
    'nickname',
    'tier',
  ]);
  assert.deepEqual(Object.keys(first.passengers[1]).sort(), [
    'completedFlights',
    'details',
    'durationMs',
    'level',
    'nickname',
    'tier',
  ]);
  assert.equal(historyReads, 1, 'only old mixed-duration record needs its historical journeys');
  assert.ok(
    batches.every((size) => size <= 9),
    'bounded guard batches',
  );
  assert.equal(projectionReads, 1);
  rows.get('reservationUsers/old-first/profile/current').skyclubRanking = false;
  const second = await call();
  assert.deepEqual(
    second.passengers.map((p) => p.nickname),
    ['Passenger v2-second', 'Passenger old-third', 'Passenger old-fourth'],
  );
  assert.equal(projectionReads, 1, 'cache candidates, not visibility');
  rows.set('topHidden/v2-second', { hidden: true });
  const third = await call();
  assert.deepEqual(
    third.passengers.map((p) => p.nickname),
    ['Passenger old-third', 'Passenger old-fourth', 'Passenger mixed'],
  );
  assert.equal(
    third.passengers[2].durationMs,
    8 * hour,
    'new opted-out data is not added to legacy history',
  );
  assert.ok(third.passengers[2].legacy);
  await assert.rejects(skyclubRanking(store, new URLSearchParams('metric=bad'), now), /invalid/);
  console.log(
    'PASS: historical top, v2 opt-in, exact ties, withdrawal, cached candidates, restricted fields',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
