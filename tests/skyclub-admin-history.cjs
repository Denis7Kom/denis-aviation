const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const uid = 'fixture-a',
    root = 'reservationUsers/' + uid;
  const now = 1798848000000;
  const rows = {};
  const wallet = { sm: 300, reservedSm: 100, xp: 75, legacyDurationMs: 1800000 };
  rows[root + '/profile/current'] = { nickname: 'Fixture A' };
  rows[root + '/wallet/current'] = wallet;
  rows[root + '/walletEvents/opening'] = { action: 'opening', sm: 300 };
  rows['reservationUsers/fixture-b/profile/current'] = { nickname: 'Fixture B' };
  for (let i = 0; i < 42; i++) {
    rows[root + '/walletEvents/' + String(i).padStart(2, '0')] = {
      at: now - Math.floor(i / 2),
      action: i < 21 ? 'captured' : 'admin-adjustment',
      sm: i < 21 ? -1 : i + 1,
      ...(i < 21 ? { reservedSm: -1 } : {}),
      reason: 'internal fixture secret',
    };
  }
  const store = memoryStore(rows);
  let queries = 0,
    connections = 0,
    broken = false;
  const transaction = store.transaction.bind(store);
  store.transaction = (run) =>
    transaction((tx) => {
      const page = tx.walletMovementPage;
      tx.walletMovementPage = async (...args) => {
        queries++;
        if (broken) throw Error('unavailable');
        const result = await page(...args);
        assert(result.length <= 21);
        return result;
      };
      return run(tx);
    });
  const api = bookingApi({
    connect: async () => {
      connections++;
      return store;
    },
    authenticate: async (uid) => ({ uid, owner: uid === 'owner' }),
    now: () => now,
  });
  const env = { SKYCLUB_MANUAL_SM: 'true', SKYCLUB_V2_ACCRUAL: 'true' };
  const path = '/admin/skyclub-wallet?id=' + uid;
  const request = (url, who = 'owner') =>
    api(
      new Request('https://booking.example' + url, { headers: { authorization: 'Bearer ' + who } }),
      env,
    );
  assert.deepEqual(await (await request(path)).json(), {
    nickname: 'Fixture A',
    availableSm: 200,
    reservedSm: 100,
  });
  assert.equal(queries, 0);
  assert.equal((await request(path + '&history=1', 'staff')).status, 403);
  assert.equal((await request(path + '&history=1', uid)).status, 403);
  const initial = await (await request(path + '&history=1')).json();
  assert.equal(initial.availableSm, 200);
  assert.equal(initial.history.entries.length, 0);
  assert(initial.history.nextCursor);
  const before = connections;
  for (const cursor of ['bad', 'a'.repeat(561), initial.history.nextCursor + '=']) {
    assert.equal((await request(path + '&history=1&cursor=' + cursor)).status, 400);
  }
  assert.equal(
    (
      await request(
        '/admin/skyclub-wallet?id=fixture-b&history=1&cursor=' + initial.history.nextCursor,
      )
    ).status,
    400,
  );
  assert.equal(connections, before);
  let page = initial.history,
    all = [];
  while (page.nextCursor) {
    page = (await (await request(path + '&history=1&cursor=' + page.nextCursor)).json()).history;
    assert(page.entries.length <= 10);
    all.push(...page.entries);
  }
  assert.equal(all.length, 21);
  assert.equal(new Set(all.map(({ delta }) => delta)).size, 21);
  assert(
    all.every(
      (row) =>
        Object.keys(row).sort().join(',') === 'at,category,delta' &&
        row.category === 'recalculation',
    ),
  );
  assert.equal(JSON.stringify(all).includes('secret'), false);
  assert.deepEqual(await store.get(root + '/wallet/current'), wallet);
  broken = true;
  const unavailable = await (await request(path + '&history=1')).json();
  assert.equal(unavailable.history, null);
  assert.equal(unavailable.availableSm, 200);
  store.rows.set(root, { removing: true });
  assert.notEqual(
    (await request(path + '&history=1&cursor=' + initial.history.nextCursor)).status,
    200,
  );
  console.log(
    'PASS: bounded admin wallet history, zero movements and cursor ties, UID-bound invalid cursors, authorization, privacy, no writes, legacy GET and failure isolation',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
