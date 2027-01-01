const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');

(async () => {
  const { dailySectors, dailySectorFor, dailyRotation } =
    await import('../src/data/skyclub-daily-spin.js');
  const { utcDay, dailySpinStatus, drawDailySector, claimDailySpin } =
    await import('../booking-service/daily-spin.js');
  const { bookingApi } = await import('../booking-service/worker.js');
  const { walletPath } = await import('../booking-service/skyclub-wallet.js');
  assert.equal(dailySectors.length, 24);
  const counts = {};
  for (let i = 0; i < 200; i++) {
    const sector = drawDailySector((bytes) => {
      bytes[0] = i;
    });
    assert.equal(sector, dailySectorFor(i));
    const { sm, start, end } = dailySectors[sector];
    counts[sm] = (counts[sm] ?? 0) + 1;
    assert.equal(dailyRotation(sector), 360 - ((start + end) / 400) * 360);
  }
  assert.deepEqual(counts, { 10: 60, 20: 40, 35: 32, 50: 24, 75: 18, 100: 14, 200: 10, 500: 2 });
  const sequence = [255, 200, 199];
  assert.equal(
    drawDailySector((bytes) => {
      bytes[0] = sequence.shift();
    }),
    23,
  );
  const spring = Date.parse('2027-03-28T00:00:00Z');
  const autumn = Date.parse('2027-10-31T00:00:00Z');
  assert.equal(utcDay(spring - 1), '2027-03-27');
  assert.equal(dailySpinStatus({}, spring).nextAt - spring, 24 * 3600000);
  assert.equal(dailySpinStatus({}, autumn).nextAt - autumn, 24 * 3600000);
  const uid = 'fixture-a';
  const base = `reservationUsers/${uid}`;
  const opening = {
    sm: 300,
    reservedSm: 40,
    xp: 75,
    legacyDurationMs: 1800000,
    lastAward: { id: 'existing', sm: 50, xp: 75 },
  };
  const store = memoryStore({ [walletPath(uid)]: opening });
  let now = spring;
  let connections = 0;
  const config = { SKYCLUB_DAILY_SPIN: 'true', SKYCLUB_V2_ACCRUAL: 'true', SKYCLUB_V2_UI: 'true' };
  const api = bookingApi({
    connect: async () => {
      connections++;
      return store;
    },
    authenticate: async (uid) => ({ uid }),
    now: () => now,
  });
  const post = (body, token = uid, env = config) =>
    api(
      new Request('https://booking.example/account/daily-spin', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: 'Bearer ' + token } : {}),
        },
        body: JSON.stringify(body),
      }),
      env,
    );
  const call = async (...args) => {
    const r = await post(...args);
    assert.equal(r.status, 200);
    return r.json();
  };
  const intent = { day: utcDay(now) };
  assert.equal((await post(intent, '')).status, 401);
  assert.equal((await post(intent, uid, {})).status, 409);
  assert.equal(connections, 0);
  assert.equal((await post({ ...intent, sm: 500 })).status, 400);
  assert.equal((await post({ ...intent, uid: 'fixture-b' })).status, 400);
  assert.equal((await post({ day: '2027-02-31' })).status, 400);
  assert.deepEqual(await store.get(walletPath(uid)), opening);
  const [a, b] = await Promise.all([call(intent), call(intent)]);
  assert.deepEqual(a.result, b.result);
  const prize = a.result.sm;
  assert.equal(a.wallet.availableSm, 260 + prize);
  const after = await store.get(walletPath(uid));
  assert.deepEqual(after, { ...opening, sm: 300 + prize, lastDailySpin: a.result });
  assert.equal((await store.get(base + '/walletEvents/daily-spin-' + intent.day)).sm, prize);
  const get = async (env) =>
    (
      await api(
        new Request('https://booking.example/account', {
          headers: { authorization: 'Bearer ' + uid },
        }),
        env,
      )
    ).json();
  assert.deepEqual((await get(config)).dailySpin.result, a.result);
  assert.equal((await get({ ...config, SKYCLUB_DAILY_SPIN: 'false' })).dailySpin, undefined);
  now = dailySpinStatus({}, now).nextAt;
  const retry = await call(intent);
  assert.deepEqual(retry.result, a.result);
  assert.equal(retry.dailySpin.result, null);
  const stale = await call({ day: '2027-03-27' });
  assert.equal(stale.stale, true);
  assert.equal((await store.get(walletPath(uid))).sm, 300 + prize);
  const another = await claimDailySpin(store, 'fixture-b', { day: utcDay(now) }, now, () => 23);
  assert.equal(another.result.sm, 500);
  assert.equal(another.wallet.availableSm, 500);
  assert.equal(
    (await store.get('reservationUsers/fixture-b/walletEvents/opening')).action,
    'opening',
  );
  const remove = memoryStore({ [base]: { removing: true } });
  await assert.rejects(claimDailySpin(remove, uid, { day: utcDay(now) }, now), /removing/);
  assert.equal(remove.rows.size, 1);
  console.log(
    'PASS: actual booking API, feature flag, UTC boundaries (including DST dates), exact sector distribution, identity, atomic wallet, concurrent retry and stale-day replay',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
