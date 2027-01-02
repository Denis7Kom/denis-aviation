const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

async function main() {
  const { handleBrowserPush, runBrowserPush } =
    await import('../telegram-notifier/browser-push.js');
  const { withReadMetrics } = await import('../telegram-notifier/read-metrics.js');
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('telegram-notifier/browser-push.sql', 'utf8'));
  const started = '2026-11-19T08:00:00.000Z';
  sqlite.prepare('UPDATE browser_scan SET started_at = ?').run(started);
  const DB = {
    prepare(sql) {
      return this.wrap(sql, []);
    },
    wrap(sql, values) {
      const stmt = sqlite.prepare(sql);
      return {
        bind: (...args) => this.wrap(sql, args),
        first: async () => stmt.get(...values),
        all: async () => ({ results: stmt.all(...values) }),
        run: async () => ({ meta: stmt.run(...values) }),
      };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        for (const statement of statements) await statement.run();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const env = { DB, FCM_VAPID_PUBLIC_KEY: 'v'.repeat(87), GOOGLE_SERVICE_ACCOUNT: 'unused' };
  const origin = 'https://denis7kom.github.io';
  const identities = {
    a: { localId: 'admin', emailVerified: true, email: 'deniska7best@gmail.com' },
    b: { localId: 'owner', emailVerified: true },
    c: { localId: 'unrelated', emailVerified: true },
  };
  const call = (id, token, Origin = origin) =>
    handleBrowserPush(
      new Request('https://worker.test/push/device', {
        method: 'POST',
        headers: { Origin, Authorization: `Bearer ${id.repeat(120)}` },
        body: JSON.stringify({ token, language: 'ru', uid: 'admin', admin: true }),
      }),
      env,
      async (_url, options) => {
        const { idToken } = JSON.parse(options.body);
        return Response.json({ users: [identities[idToken[0]]] });
      },
    );
  const device = (id) => id.repeat(60);
  assert.equal((await call('a', device('a'), 'https://other.test')).status, 403);
  for (const identity of ['a', 'b', 'c'])
    assert.equal((await call(identity, device(identity))).status, 200);
  // TCS-NOT-20: the device goes to the account that signs in on it, without what waits for the other.
  const owners = () =>
    sqlite
      .prepare('SELECT uid FROM browser_devices ORDER BY uid')
      .all()
      .map(({ uid }) => uid);
  sqlite
    .prepare("INSERT INTO browser_delivery (token, request_id, kind) VALUES (?, 'r', 'status')")
    .run(device('b'));
  assert.equal((await call('c', device('b'))).status, 200);
  assert.deepEqual(owners(), ['admin', 'unrelated', 'unrelated']);
  assert.equal(sqlite.prepare('SELECT count(*) n FROM browser_delivery').get().n, 0);
  assert.equal((await call('b', device('b'))).status, 200);
  assert.deepEqual(owners(), ['admin', 'owner', 'unrelated']);
  // TCS-NOT-19: a test notice goes at once, and only to a device of the same account.
  const checked = [];
  const check = (id, token, status = 200) =>
    handleBrowserPush(
      new Request('https://worker.test/push/test', {
        method: 'POST',
        headers: { Origin: origin, Authorization: `Bearer ${id.repeat(120)}` },
        body: JSON.stringify({ token }),
      }),
      env,
      async (url, options) => {
        const body = JSON.parse(options.body);
        if (!url.endsWith('/messages:send'))
          return Response.json({ users: [identities[body.idToken[0]]] });
        checked.push([body.message.token, body.message.data]);
        return Response.json({}, { status });
      },
      async () => 'google',
    );
  assert.equal((await check('b', device('b'))).status, 200);
  assert.deepEqual(checked, [[device('b'), { kind: 'test', requestId: '', language: 'ru' }]]);
  assert.equal((await check('c', device('b'))).status, 404);
  assert.equal(checked.length, 1);
  assert.equal((await check('b', device('b'), 503)).status, 502);
  const name =
    'projects/denis-komarov---aviation/databases/(default)/documents/flightRequests/test';
  const doc = {
    name,
    fields: {
      owner: { stringValue: 'owner' },
      status: { stringValue: 'new' },
      createdAt: { timestampValue: '2026-11-19T08:01:00.000Z' },
    },
  };
  const messages = [];
  const archive = [];
  const scanned = [];
  const stampOf = ({ fields }) => fields.createdAt.timestampValue;
  const sent = [];
  let failAdmin = false;
  let failStatus = 503;
  let failPolicy = false;
  const fetcher = async (url, options) => {
    // Gate notices read the current flight with a plain GET; there is no flight in this fixture.
    if (!options?.body)
      return new Response(null, {
        status: failPolicy && url.endsWith('/bookingSettings/current') ? 503 : 404,
      });
    const body = JSON.parse(options.body);
    if (url.endsWith('/messages:send')) {
      if (failAdmin && body.message.token === device('a'))
        return new Response(null, { status: failStatus });
      sent.push([body.message.data.kind, body.message.token[0]]);
      assert.deepEqual(body.message.webpush.headers, { TTL: '86400', Urgency: 'high' });
      return Response.json({ name: 'sent' });
    }
    if (/\/old-\d+:runQuery$/.test(url)) return Response.json([]);
    if (url.endsWith('/test:runQuery')) {
      const cursor = body.structuredQuery.startAt.values[1]?.referenceValue;
      const eligible = cursor
        ? messages.slice(messages.findIndex((m) => m.name === cursor) + 1)
        : messages;
      return Response.json(eligible.map((document) => ({ document })));
    }
    const { orderBy, startAt, limit } = body.structuredQuery;
    if (!archive.length) return Response.json([{ document: doc }]);
    // Firestore order: the newest first for the recent list, by name for the rotation.
    const all = [...archive, doc];
    const list =
      orderBy[0].field.fieldPath === 'createdAt'
        ? all.sort((a, b) => (stampOf(a) < stampOf(b) ? 1 : -1))
        : all
            .sort((a, b) => (a.name < b.name ? -1 : 1))
            .filter(({ name }) => !startAt || name > startAt.values[0].referenceValue);
    scanned.push(list.slice(0, limit).length);
    return Response.json(list.slice(0, limit).map((document) => ({ document })));
  };
  const readLogs = [];
  const run = () =>
    withReadMetrics(
      'notification_scan',
      (tracked) => runBrowserPush(env, async () => 'oauth', tracked),
      fetcher,
      (log) => readLogs.push(JSON.parse(log)),
    );
  await run();
  const firstReads = readLogs[0].byCategory;
  assert.equal(firstReads.request_recent, undefined, 'complete first page covers recent requests');
  assert.equal(firstReads.request_page.returnedDocuments, 1, 'one request read for both scans');
  assert.equal(firstReads.request_messages.emptyQueries, 1);
  assert.equal(firstReads.request_messages.minimumSuccessfulReadEstimate, 1);
  assert.equal(firstReads.booking_settings.missingDocuments, 1);
  assert.doesNotMatch(JSON.stringify(readLogs[0]), /flightRequests\/|unrelated|deniska7best@/);
  assert.deepEqual(sent.splice(0).sort(), [
    ['request', 'a'],
    ['request', 'b'],
  ]);
  doc.fields.status.stringValue = 'confirmed';
  for (const [index, authorUid] of ['admin', 'owner'].entries()) {
    messages.push({
      name: `${name}/messages/${index}`,
      fields: {
        createdAt: { timestampValue: '2026-11-19T08:02:00.000Z' },
        authorUid: { stringValue: authorUid },
      },
    });
  }
  await run();
  assert.deepEqual(sent.splice(0).sort(), [
    ['message', 'a'],
    ['message', 'b'],
    ['status', 'a'],
    ['status', 'b'],
  ]);
  await run();
  assert.deepEqual(sent, []);
  doc.fields.status.stringValue = 'completed';
  failAdmin = true;
  await assert.rejects(run(), /retained failed deliveries \(503\)/);
  assert.deepEqual(sent.splice(0), [['status', 'b']]);
  assert.deepEqual(
    {
      ...sqlite
        .prepare(
          "SELECT accepted, failed, failure_code FROM notification_stats WHERE channel='pwa'",
        )
        .get(),
    },
    { accepted: 7, failed: 1, failure_code: '503' },
  );
  failAdmin = false;
  await run();
  assert.deepEqual(sent.splice(0), [['status', 'a']]);
  await run();
  assert.deepEqual(sent, []);
  // Owner reopens a completed request: valid new status is noticed once; a
  // permanently invalid device token (400) is dropped, not retried forever.
  doc.fields.status.stringValue = 'new';
  failAdmin = true;
  failStatus = 400;
  await run();
  assert.deepEqual(sent.splice(0), [['status', 'b']]);
  failAdmin = false;
  await run();
  assert.deepEqual(sent, []);
  // Issue 194: with forty older requests, a change in the newest one is sent by the next run,
  // and a change in the oldest one is still found by the rotation.
  assert.equal((await call('a', device('z'))).status, 200);
  for (let index = 0; index < 40; index++)
    archive.push({
      name: name.replace(/test$/, 'old-' + String(index).padStart(2, '0')),
      fields: {
        owner: { stringValue: 'owner' },
        status: { stringValue: 'completed' },
        createdAt: { timestampValue: `2026-10-01T08:${String(index).padStart(2, '0')}:00.000Z` },
      },
    });
  for (let index = 0; index < 11; index++) await run();
  assert.deepEqual(sent, [], 'old requests without changes notify nobody');
  doc.fields.status.stringValue = 'review';
  await run();
  assert.deepEqual(sent.splice(0).sort(), [
    ['status', 'b'],
    ['status', 'z'],
  ]);
  archive[0].fields.status.stringValue = 'declined';
  for (let index = 0; index < 11; index++) await run();
  assert.deepEqual(sent.splice(0).sort(), [
    ['status', 'b'],
    ['status', 'z'],
  ]);
  failPolicy = true;
  await run();
  assert.equal(
    sqlite.prepare("SELECT scan_status FROM notification_stats WHERE channel='scan'").get()
      .scan_status,
    'partial',
    'isolated purchase policy failure is not a successful source scan',
  );
  assert(scanned.every((count) => count <= 8));
  console.log('PASS: browser push identity, private routing, status, reply, replay protection');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
