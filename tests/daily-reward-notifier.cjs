const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { readFileSync } = require('node:fs');

(async () => {
  const { runDailyRewardNotices } = await import('../telegram-notifier/daily-reward-notices.js');
  const { BASE } = await import('../telegram-notifier/browser-push.js');
  const { withReadMetrics } = await import('../telegram-notifier/read-metrics.js');
  const { ensureTelegramTables } = await import('../telegram-notifier/passenger-telegram.js');
  const { ensureGateTables } = await import('../telegram-notifier/gate-notices.js');
  const day = '2027-01-02',
    yesterday = '2027-01-01';
  const wallet = (uid, spin = yesterday) => ({
    name: BASE + '/reservationUsers/' + uid + '/wallet/current',
    fields: { lastDailySpin: { mapValue: { fields: { day: { stringValue: spin } } } } },
  });
  async function fixture() {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(readFileSync('telegram-notifier/browser-push.sql', 'utf8'));
    const statement = (sql, args = []) => ({
      bind: (...v) => statement(sql, v),
      first: async () => sqlite.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
      sync: () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
      run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
    });
    const db = {
      prepare: statement,
      async batch(items) {
        sqlite.exec('BEGIN');
        try {
          const results = items.map((x) => x.sync());
          sqlite.exec('COMMIT');
          return results;
        } catch (error) {
          sqlite.exec('ROLLBACK');
          throw error;
        }
      },
    };
    await ensureTelegramTables(db);
    await ensureGateTables(db);
    const env = {
      DB: db,
      SKYCLUB_DAILY_REWARD_REMINDER: 'true',
      FCM_VAPID_PUBLIC_KEY: 'synthetic',
      TELEGRAM_BOT_TOKEN: 'test',
      TELEGRAM_CHAT_ID: 'owner-chat',
    };
    const context = { token: 'synthetic', purchaseAllowed: true };
    const calls = [],
      metrics = [];
    let now = Date.parse(day + 'T01:00:00Z');
    const state = {
      docs: [wallet('a')],
      spin: yesterday,
      removing: false,
      provider: 200,
      missing: false,
    };
    sqlite.exec(
      "INSERT INTO browser_devices VALUES ('device','a',0,'en','start'),('owner','a',1,'en','start'); INSERT INTO telegram_links VALUES ('a','chat','start'); INSERT INTO telegram_languages VALUES ('a','it')",
    );
    async function fetcher(url, opts) {
      const body = JSON.parse(opts.body);
      calls.push({ url, body });
      if (url.endsWith(':runQuery')) {
        const q = body.structuredQuery;
        assert.deepEqual(q.from, [{ collectionId: 'wallet', allDescendants: true }]);
        assert.equal(q.where.fieldFilter.value.stringValue, yesterday);
        assert.equal(q.limit, 20);
        assert.deepEqual(q.select.fields, [{ fieldPath: 'lastDailySpin.day' }]);
        const docs = state.docs
          .filter((d) => !q.startAt || d.name > q.startAt.values[0].referenceValue)
          .slice(0, 20);
        return Response.json(docs.map((document) => ({ document })));
      }
      if (url.endsWith(':batchGet')) {
        state.beforeCheck?.();
        assert.equal(body.documents.length, 2);
        assert.deepEqual(body.mask.fieldPaths, ['lastDailySpin.day', 'removing']);
        const [root, name] = body.documents;
        const uid = root.split('/').at(-1);
        return Response.json([
          { found: { name: root, fields: { removing: { booleanValue: state.removing } } } },
          state.missing ? { missing: name } : { found: wallet(uid, state.spin) },
        ]);
      }
      if (url.includes('fcm.googleapis.com')) {
        assert.equal(body.message.token, 'device');
        assert.equal(body.message.webpush.headers.Urgency, 'low');
        assert.equal(body.message.webpush.headers.TTL, '82800');
        assert.deepEqual(JSON.parse(body.message.data.detail), { day });
      } else if (url.includes('api.telegram.org')) {
        assert.ok(url.endsWith('/sendMessage'));
        assert.equal(body.chat_id, 'chat');
        assert.equal(body.disable_notification, true);
        assert.match(body.text, /Premio giornaliero/);
        assert.match(body.reply_markup.inline_keyboard[0][0].url, /account\/#overview$/);
        assert.equal(body.photo, undefined);
      } else throw Error('unexpected network call');
      if (state.provider === 0) throw Error('synthetic network loss');
      return new Response(null, { status: state.provider });
    }
    const run = () =>
      withReadMetrics(
        'daily_reward_reminder',
        (measured) => runDailyRewardNotices(env, context, measured, () => now),
        fetcher,
        (line) => metrics.push(JSON.parse(line)),
      );
    const counts = () => [
      calls.filter((x) => x.url.endsWith(':runQuery')).length,
      calls.filter((x) => x.url.endsWith(':batchGet')).length,
      calls.filter((x) => !x.url.includes('firestore.googleapis.com')).length,
    ];
    return {
      sqlite,
      env,
      context,
      calls,
      state,
      metrics,
      run,
      counts,
      advance: (ms) => (now += ms),
    };
  }
  let f = await fixture();
  for (const flag of [undefined, true, 'false']) {
    f.env.SKYCLUB_DAILY_REWARD_REMINDER = flag;
    await f.run();
  }
  assert.deepEqual(f.counts(), [0, 0, 0]);
  assert.equal(
    f.sqlite.prepare("SELECT name FROM sqlite_master WHERE name='daily_reward_scan'").get(),
    undefined,
  );
  f.env.SKYCLUB_DAILY_REWARD_REMINDER = 'true';
  await f.run();
  assert.deepEqual(f.counts(), [1, 1, 2]);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS n FROM sent_notices').get().n, 1);
  assert.equal(f.metrics.at(-1).lane, 'daily_reward_reminder');
  assert.equal(f.metrics.at(-1).total.minimumSuccessfulReadEstimate, 3);
  assert.equal(f.metrics.at(-1).byCategory.daily_reward_check.returnedDocuments, 2);
  assert.ok(!JSON.stringify(f.metrics).includes('reservationUsers'));
  await f.run();
  assert.deepEqual(f.counts(), [1, 1, 2]);
  assert.deepEqual(f.metrics.at(-1).byCategory, {});
  f = await fixture();
  f.sqlite.exec('DELETE FROM telegram_links; DELETE FROM browser_devices WHERE is_admin=0');
  await f.run();
  assert.deepEqual(f.counts(), [0, 0, 0]);
  for (const [key, value] of [
    ['spin', day],
    ['removing', true],
    ['missing', true],
  ]) {
    f = await fixture();
    f.state[key] = value;
    await f.run();
    assert.deepEqual(f.counts(), [1, 1, 0]);
    await f.run();
    assert.deepEqual(f.counts(), [1, 1, 0]);
  }
  f = await fixture();
  f.state.provider = 429;
  await f.run();
  assert.deepEqual(f.counts(), [1, 1, 2]);
  assert.equal(f.sqlite.prepare('SELECT count(*) n FROM browser_delivery').get().n, 1);
  await f.run();
  assert.deepEqual(f.counts(), [1, 2, 4]);
  await f.run();
  assert.deepEqual(f.counts(), [1, 2, 4]);
  f = await fixture();
  f.state.provider = 0;
  await f.run();
  await f.run();
  assert.deepEqual(f.counts(), [1, 1, 2]);
  f = await fixture();
  f.sqlite.exec(
    "INSERT INTO browser_delivery(token,request_id,kind,detail) VALUES('device','normal','ticket','')",
  );
  await f.run();
  assert.deepEqual(f.counts(), [1, 1, 1]);
  f.sqlite.exec("DELETE FROM browser_delivery WHERE kind='ticket'");
  await f.run();
  assert.deepEqual(f.counts(), [1, 2, 2]);
  f = await fixture();
  f.state.docs = [
    wallet('a'),
    ...Array.from({ length: 20 }, (_, i) => wallet('b' + String(i).padStart(2, '0'))),
  ];
  await f.run();
  await f.run();
  await f.run();
  assert.deepEqual(f.counts(), [2, 1, 2]);
  assert.equal(
    f.calls.filter((x) => x.url.endsWith(':runQuery'))[1].body.structuredQuery.startAt.before,
    false,
  );
  f = await fixture();
  f.sqlite.exec(
    "CREATE TRIGGER fail_queue BEFORE INSERT ON browser_delivery BEGIN SELECT RAISE(FAIL,'synthetic'); END",
  );
  await f.run();
  assert.deepEqual(f.counts(), [1, 0, 0]);
  assert.equal(f.sqlite.prepare('SELECT count(*) n FROM sent_notices').get().n, 0);
  assert.equal(f.sqlite.prepare('SELECT complete FROM daily_reward_scan').get().complete, 0);
  f.sqlite.exec('DROP TRIGGER fail_queue');
  await f.run();
  assert.deepEqual(f.counts(), [2, 1, 2]);
  f = await fixture();
  await Promise.all([f.run(), f.run()]);
  assert.deepEqual(f.counts(), [1, 1, 2], 'overlapping invocation only dispatches once');
  f = await fixture();
  f.state.beforeCheck = () =>
    f.sqlite.exec("UPDATE daily_reward_scan SET lock_id='other',lock_until=9999999999999");
  await f.run();
  assert.deepEqual(f.counts(), [1, 1, 0], 'lost lease cannot dispatch');
  f = await fixture();
  f.state.beforeCheck = () => f.advance(23 * 3600000);
  await f.run();
  assert.deepEqual(f.counts(), [1, 1, 0], 'midnight during check cannot dispatch');
  f = await fixture();
  f.state.beforeCheck = () =>
    f.sqlite.exec("DELETE FROM telegram_links; UPDATE browser_devices SET uid='changed'");
  await f.run();
  assert.deepEqual(f.counts(), [1, 1, 0], 'unlink/reassigned device cannot dispatch');
  f = await fixture();
  f.state.docs = [{ ...wallet('a'), name: BASE + '/other/path/wallet/current' }];
  await f.run();
  await f.run();
  assert.deepEqual(f.counts(), [1, 0, 0], 'unrelated group document does not dispatch');
  f = await fixture();
  f.state.docs = [wallet('a'), wallet('b', day)];
  await f.run();
  assert.deepEqual(f.counts(), [1, 0, 0]);
  assert.equal(f.sqlite.prepare('SELECT complete FROM daily_reward_scan').get().complete, 0);
  console.log(
    'PASS: daily reward bounds, exact channel opt-in, atomic receipt, day guards, ordinary priority, page cursor, retry and ambiguous drop',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
