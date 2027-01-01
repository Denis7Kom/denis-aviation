const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');
const { memoryD1 } = require('./helpers/memory-d1.cjs');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const { walletPath } = await import('../booking-service/skyclub-wallet.js');
  const { adjustWallet, walletNoticePath } =
    await import('../booking-service/wallet-adjustment.js');
  const { scanWalletNotices } = await import('../telegram-notifier/wallet-notices.js');
  const { readPurchasePolicy } = await import('../telegram-notifier/flight-notices.js');
  const { noticeContent } = await import('../telegram-notifier/notice-text.js');
  const uid = 'fixture-a',
    root = 'reservationUsers/' + uid;
  const now = 1798848000000;
  const initial = {
    sm: 300,
    reservedSm: 100,
    xp: 75,
    legacyDurationMs: 1800000,
    lastAward: { id: 'existing', sm: 25, xp: 75 },
    lastDailySpin: { day: '2027-01-02', sm: 10, sector: 0 },
  };
  const store = memoryStore({
    [walletPath(uid)]: initial,
    [root + '/profile/current']: { nickname: 'Fixture A' },
    ['reservationUsers/fixture-b/profile/current']: { nickname: 'Fixture B' },
    ['publicPassengers/' + uid]: { nickname: 'Fixture A', durationMs: 3600000, tier: 'Bronze' },
    ['bookingSettings/current']: { discountPercent: 12, ownerPurchaseNotices: false },
    ['staff/current']: { people: [{ uid: 'staff', rights: ['passengers'] }] },
  });
  const env = { SKYCLUB_V2_ACCRUAL: 'true', SKYCLUB_MANUAL_SM: 'true' };
  let connections = 0;
  const api = bookingApi({
    connect: async () => {
      connections++;
      return store;
    },
    authenticate: async (uid) => ({ uid, owner: uid === 'owner' }),
    now: () => now,
  });
  const call = (path, body, who = 'owner', config = env) =>
    api(
      new Request('https://booking.example' + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          ...(who ? { authorization: 'Bearer ' + who } : {}),
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      config,
    );
  const input = {
    id: uid,
    key: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
    delta: 50,
    reason: 'Fixture reason',
    confirm: true,
  };
  const path = '/admin/skyclub-wallet';
  assert.equal((await call(path, input, '')).status, 401);
  assert.equal((await call(path, input, 'staff')).status, 403);
  assert.equal((await call(path, input, uid)).status, 403);
  assert.equal((await call(path, input, 'owner', {})).status, 409);
  assert.equal(connections, 0);
  const load = await call(path + '?id=' + uid);
  assert.deepEqual(await load.json(), { nickname: 'Fixture A', availableSm: 200, reservedSm: 100 });
  assert.equal((await call(path, { ...input, delta: -201 })).status, 409);
  assert.equal((await call(path, { ...input, reason: ' ' })).status, 400);
  assert.equal((await call(path, { ...input, delta: 1.5 })).status, 400);
  assert.equal((await call(path, { ...input, confirm: false })).status, 400);
  assert.equal((await call(path, { ...input, xp: 500 })).status, 400);
  assert.deepEqual(await store.get(walletPath(uid)), initial);
  assert.equal((await store.get('bookingSettings/current')).walletNoticeVersion, undefined);
  const results = await Promise.all([call(path, input), call(path, input)]);
  const [a, b] = await Promise.all(
    results.map((r) => {
      assert.equal(r.status, 200);
      return r.json();
    }),
  );
  assert.deepEqual(a, b);
  assert.equal(a.availableSm, 250);
  assert.deepEqual(await store.get(walletPath(uid)), { ...initial, sm: 350 });
  assert.equal((await store.get('bookingSettings/current')).walletNoticeVersion, 1);
  assert.equal((await store.get('bookingSettings/current')).discountPercent, 12);
  assert.deepEqual(await store.get(walletNoticePath(1)), { uid, delta: 50, at: now });
  assert.equal(
    (await store.get(root + '/walletEvents/admin-sm-' + input.key)).reason,
    input.reason,
  );
  assert.equal((await store.get('adminLog/admin-sm-' + input.key)).target, uid);
  assert.equal((await call(path, { ...input, delta: 51 })).status, 409);
  assert.equal((await call(path, { ...input, id: 'fixture-b' })).status, 409);
  const debit = { ...input, key: 'bbbbbbbb-bbbb-4ccc-8ddd-eeeeeeeeeeee', delta: -250 };
  assert.equal((await call(path, debit)).status, 200);
  assert.equal((await store.get(walletPath(uid))).sm, 100);
  assert.equal((await store.get(walletPath(uid))).reservedSm, 100);
  const extra = { ...input, key: 'cccccccc-bbbb-4ccc-8ddd-eeeeeeeeeeee', delta: -1 };
  assert.equal((await call(path, extra)).status, 409);
  assert.equal((await store.get('bookingSettings/current')).walletNoticeVersion, 2);
  assert.equal((await store.get('publicPassengers/' + uid)).durationMs, 3600000);
  const init = await adjustWallet(
    store,
    'owner',
    { ...input, id: 'fixture-b', key: 'dddddddd-bbbb-4ccc-8ddd-eeeeeeeeeeee' },
    now,
  );
  assert.equal(init.availableSm, 50);
  assert.equal(
    (await store.get('reservationUsers/fixture-b/walletEvents/opening')).action,
    'opening',
  );
  const remove = memoryStore({
    [root]: { removing: true },
    [root + '/profile/current']: { nickname: 'Fixture' },
  });
  await assert.rejects(adjustWallet(remove, 'owner', input, now), /removing/);
  assert.equal(remove.rows.size, 2);

  const { db, sqlite } = await memoryD1();
  const originalBatch = db.batch.bind(db);
  let lostAcknowledgement = false;
  db.batch = async (rows) => {
    sqlite.exec('BEGIN');
    try {
      await originalBatch(rows);
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
    if (lostAcknowledgement) {
      lostAcknowledgement = false;
      throw Error('lost acknowledgement');
    }
  };
  sqlite.exec(`INSERT INTO browser_devices VALUES ('tok-a', 'fixture-a', 0, 'ru', 'x');
    INSERT INTO browser_devices VALUES ('tok-other', 'other', 0, 'en', 'x');
    INSERT INTO email_links VALUES ('fixture-a', 'fixture@example.com', 'en', 'x');
    INSERT INTO telegram_links VALUES ('fixture-a', '200', 'x')`);
  let reads = 0;
  const wrap = (v) => (typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v });
  const fetcher = async (url) => {
    reads++;
    const match = new URL(url).pathname.match(/walletNotices\/(\d{16})$/);
    if (!match) throw Error('unexpected path');
    const doc = await store.get(walletNoticePath(Number(match[1])));
    return doc
      ? Response.json({
          fields: Object.fromEntries(Object.entries(doc).map(([k, v]) => [k, wrap(v)])),
        })
      : new Response(null, { status: 404 });
  };
  await scanWalletNotices(db, 'token', fetcher, now, undefined);
  assert.equal(reads, 0);
  await scanWalletNotices(db, 'token', fetcher, now, 1);
  assert.equal(reads, 1);
  lostAcknowledgement = true;
  await assert.rejects(scanWalletNotices(db, 'token', fetcher, now, 3), /lost acknowledgement/);
  await scanWalletNotices(db, 'token', fetcher, now, 3);
  assert.equal(reads, 3);
  await scanWalletNotices(db, 'token', fetcher, now, 3);
  assert.equal(reads, 3);
  for (const table of ['browser_delivery', 'email_delivery', 'telegram_delivery']) {
    const rows = sqlite.prepare(`SELECT kind,detail FROM ${table} ORDER BY id`).all();
    assert.deepEqual(
      rows.map(({ kind, detail }) => ({ kind, detail: JSON.parse(detail) })),
      [
        { kind: 'skyclub-gift', detail: { amount: 50 } },
        { kind: 'skyclub-debit', detail: { amount: 250 } },
      ],
    );
  }
  // Missing (erased) and expired events advance but cannot notify, no recipient data in receipt.
  store.rows.set(walletNoticePath(5), { uid, delta: 1, at: now - 86400000 });
  await scanWalletNotices(db, 'token', fetcher, now, 5);
  assert.equal(sqlite.prepare('SELECT version FROM wallet_notice_cursor').get().version, 5);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM browser_delivery').get().n, 2);
  const policy = await readPurchasePolicy('token', async () =>
    Response.json({ fields: { walletNoticeVersion: { integerValue: '5' } } }),
  );
  assert.equal(policy.walletNoticeVersion, 5);
  assert.equal(
    noticeContent('skyclub-gift', '{"amount":50}', 'ru').body,
    'Вам подарили 50 SM! Поздравляем!',
  );
  assert.equal(
    noticeContent('skyclub-debit', '{"amount":50}', 'ru').body,
    'У Вас списалось 50 SM.',
  );
  console.log(
    'PASS: owner-only manual adjustment, validation, concurrent retry, cross-account conflict, holds and XP preserved, targeted notification queue and acknowledged retry',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
