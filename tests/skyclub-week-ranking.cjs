const assert = require('node:assert/strict');

(async () => {
  const { rankingPeriod, skyclubRanking, refreshPublicEntry } =
    await import('../booking-service/ranking.js');
  const hour = 3600_000;
  const now = Date.parse('2027-01-01T12:00:00Z');
  assert.equal(rankingPeriod('week', '2027-01-01T12:00:00Z'), '2026-12-28');
  assert.equal(rankingPeriod('week', '2027-01-03T23:59:59Z'), '2026-12-28');
  assert.equal(rankingPeriod('week', '2027-01-04T00:00:00Z'), '2027-01-04');
  const rows = new Map();
  const candidates = [];
  const seed = (id, hours, week, opts = true) => {
    const nickname = 'Passenger ' + id;
    rows.set('reservationUsers/' + id, {});
    rows.set('reservationUsers/' + id + '/profile/current', {
      nickname,
      consent: { version: '2.13' },
      skyclubRanking: opts,
    });
    const data = {
      id,
      nickname,
      tier: 'Bronze',
      status: 'Silver',
      level: 8,
      durationMs: hours * hour,
      reachedAt: now,
      values: {
        all: { prefix: 'all', hours: hours * hour, flights: 9, xp: 2250, reachedAt: now },
        month: { prefix: '2027-01', hours: hour, flights: 1, xp: 150, reachedAt: now },
        ...(week ? { week } : {}),
      },
      sm: 12345,
      reservedSm: 100,
    };
    candidates.push(data);
    return data;
  };
  const existing = seed('existing', 27);
  const recent = seed('recent', 18, {
    prefix: '2026-12-28',
    hours: 2 * hour,
    flights: 1,
    xp: 200,
    reachedAt: now,
  });
  seed('private', 99, undefined, false);
  seed('past-week', 77, {
    prefix: '2026-12-21',
    hours: 65 * hour,
    flights: 20,
    xp: 3900,
    reachedAt: now - 7 * 86400_000,
  });
  const journey = (duration, at) => ({
    status: 'credited',
    departure: 'LIRN',
    arrival: 'EGLL',
    durationMs: duration * hour,
    blockOnAt: Date.parse(at),
  });
  rows.set('reservationUsers/existing/journeys', [
    journey(5, '2026-12-28T00:00:00Z'),
    journey(3, '2027-01-01T09:00:00Z'),
    journey(12, '2026-12-27T23:59:59Z'),
    { ...journey(4, '2027-01-01T10:00:00Z'), status: 'reversed' },
  ]);
  let historyReads = 0;
  let candidateReads = 0;
  const store = {
    getAll: async (paths) => paths.map((p) => rows.get(p) ?? null),
    listDocuments: async (path) => {
      if (path === 'publicPassengers') {
        candidateReads++;
        return candidates;
      }
      historyReads++;
      assert.equal(
        path,
        'reservationUsers/existing/journeys',
        'read history only for an opted-in pre-week projection',
      );
      return rows.get(path) ?? [];
    },
    rankedDocuments: async (field, prefix) => {
      if (field.startsWith('week')) {
        assert.equal(prefix, '2026-12-28:');
        return [recent];
      }
      assert.equal(field, 'monthxp');
      return [existing, recent];
    },
    transaction: async (fn) => {
      const result = await fn({
        get: async (...paths) => paths.map((p) => rows.get(p) ?? null),
        list: async (path) => rows.get(path) ?? [],
        create: (path, data) => ({ path, data }),
        update: (path, data) => ({ path, data }),
      });
      for (const { path, data } of result.writes) rows.set(path, data);
      return result.result;
    },
  };
  const cache = new Map();
  const cachedWeek = async (key, load) => {
    if (!cache.has(key)) cache.set(key, await load());
    return cache.get(key);
  };
  const get = (period, metric) =>
    skyclubRanking(
      store,
      new URLSearchParams({ period, metric }),
      now,
      () => store.listDocuments('publicPassengers'),
      cachedWeek,
    );
  const hours = await get('week', 'hours');
  assert.ok(hours.periods.includes('week'));
  assert.deepEqual(
    hours.passengers.map((p) => p.nickname),
    ['Passenger existing', 'Passenger recent'],
  );
  assert.equal(hours.passengers[0].durationMs, 8 * hour);
  assert.equal(hours.passengers[0].details.durationMs, 27 * hour);
  assert.equal(hours.passengers[0].details.levelXp, 150);
  assert.equal(hours.passengers[0].details.xp, 2250);
  assert.equal(hours.passengers[0].xp, undefined);
  assert.doesNotMatch(JSON.stringify(hours), /reservedSm|12345|legacyDurationMs|reservationUsers/);
  const xp = await get('week', 'xp');
  assert.equal(xp.passengers[0].xp, 600);
  assert.equal(historyReads, 1, 'cached week derivation across metrics');
  rows.get('reservationUsers/existing/profile/current').skyclubRanking = false;
  const after = await get('week', 'flights');
  assert.deepEqual(
    after.passengers.map((p) => p.nickname),
    ['Passenger recent'],
    'fresh opt-out guard for cached weekly data',
  );
  rows.get('reservationUsers/existing/profile/current').skyclubRanking = true;
  const month = await get('month', 'xp');
  assert.ok(month.passengers.length);
  assert.equal(month.passengers[0].xp, 150);
  assert.equal(candidateReads, 3, 'normal indexed month path does not scan candidate projections');
  const { bookingApi } = await import('../booking-service/worker.js');
  const api = bookingApi({ connect: async () => store, now: () => now });
  const request = () =>
    api(
      new Request('https://booking.example/leaderboard?period=week&metric=hours', {
        headers: { origin: 'https://denis7kom.github.io' },
      }),
      {
        BOOKING_ORIGINS: 'https://denis7kom.github.io',
        SKYCLUB_V2_ACCRUAL: 'true',
        SKYCLUB_V2_UI: 'true',
      },
    );
  const before = candidateReads;
  const responses = await Promise.all([request(), request()]);
  assert.deepEqual(
    responses.map((r) => r.status),
    [200, 200],
  );
  assert.equal(candidateReads - before, 1);
  await refreshPublicEntry(store, 'existing', now);
  const projected = rows.get('publicPassengers/existing');
  assert.equal(projected.values.week.prefix, '2026-12-28');
  assert.equal(projected.values.week.hours, 8 * hour);
  assert.ok(projected.weekhours.startsWith('2026-12-28:'));
  console.log(
    'PASS: UTC week across New Year, projection compatibility, cache, fresh consent and private balances',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
