const assert = require('node:assert/strict');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

// D1's batch has real SQLite transactional semantics. Failure rolls back every statement.
function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync('telegram-notifier/browser-push.sql', 'utf8'));
  sqlite.exec(fs.readFileSync('telegram-notifier/schema.sql', 'utf8'));
  let calls = 0;
  const statement = (sql, args) => ({
    bind: (...values) => statement(sql, values),
    execute: () => ({ meta: sqlite.prepare(sql).run(...args) }),
    run: async () => ({ meta: sqlite.prepare(sql).run(...args) }),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  });
  const db = {
    prepare(sql) {
      calls++;
      return statement(sql, []);
    },
    async batch(statements) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map((item) => item.execute());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db, sqlite, calls: () => calls };
}
const epoch = '2030-01-01T00:00:00.001000001Z';
const ts = '2030-01-01T00:00:00.001000002Z';
const nextTs = '2030-01-01T00:00:00.001000003Z';
const stamp = (value) => ({ timestampValue: value });
const str = (value) => ({ stringValue: value });
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const normalized = (value) =>
  value.replace(/(?:\.(\d{1,9}))?Z$/, (_, f) => '.' + (f || '').padEnd(9, '0') + 'Z');

async function main() {
  const { runRequestEventShadow } = await import('../telegram-notifier/request-events.js');
  const { BASE } = await import('../telegram-notifier/browser-push.js');
  const { withReadMetrics } = await import('../telegram-notifier/read-metrics.js');
  const worker = (await import('../telegram-notifier/worker.js')).default;
  const prefix = BASE + '/requestEvents/';
  const event = (id, when = ts, kind = 'create', detail = 'm1') => ({
    document: {
      name: prefix + kind + ':' + id + (kind === 'create' ? '' : ':' + detail),
      fields: {
        version: { integerValue: '1' },
        kind: str(kind),
        requestId: str(id),
        occurredAt: stamp(when),
        ...(kind === 'message' ? { messageId: str(detail) } : {}),
        ...(kind === 'status' ? { before: str('new'), after: str('review') } : {}),
      },
    },
  });
  const flag = (db, from = epoch) => ({
    DB: db,
    REQUEST_EVENT_SCAN_SHADOW: 'true',
    REQUEST_EVENT_SCAN_FROM: from,
  });
  const state = (d) => d.sqlite.prepare('SELECT * FROM request_event_shadow_scan').get();
  const outbox = (d) =>
    d.sqlite.prepare('SELECT * FROM request_event_shadow_outbox ORDER BY event_name').all();
  const tables = (d) =>
    d.sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all()
      .map(({ name }) => name);
  const old = (d) =>
    ['browser_scan', 'notifier_state', 'browser_delivery', 'browser_request_state'].map((name) =>
      d.sqlite.prepare('SELECT * FROM ' + name).all(),
    );
  const authorize = async () => 'synthetic-token';
  let fetchCalls = 0;
  let now = 100000;
  const clock = () => now;
  const diagnostics = [];
  const observed = (
    env,
    auth,
    network,
    time = clock,
    emit = (line) => diagnostics.push(JSON.parse(line)),
  ) =>
    withReadMetrics(
      'request_event_shadow',
      (tracked) => runRequestEventShadow(env, auth, tracked, time),
      network,
      emit,
    );
  const lastDiagnostic = () => diagnostics.at(-1).shadow;
  function expectDiagnostic(expected) {
    for (const [field, value] of Object.entries(expected))
      assert.deepEqual(lastDiagnostic()[field], value, field);
  }
  const never = async () => {
    throw new Error('unexpected network or authorization');
  };
  const makeFetch =
    (events, queries = []) =>
    async (url, options) => {
      fetchCalls++;
      assert.equal(url, 'https://firestore.googleapis.com/v1/' + BASE + ':runQuery');
      assert.equal(options.method, 'POST');
      assert.equal(options.headers.Authorization, 'Bearer synthetic-token');
      const q = JSON.parse(options.body).structuredQuery;
      queries.push(q);
      assert.deepEqual(q.from, [{ collectionId: 'requestEvents' }]);
      assert.deepEqual(q.orderBy, [
        { field: { fieldPath: 'occurredAt' }, direction: 'ASCENDING' },
        { field: { fieldPath: '__name__' }, direction: 'ASCENDING' },
      ]);
      assert.equal(q.limit, 20);
      const [time, name] = q.startAt.values;
      assert.equal(q.startAt.before, !name);
      const result = events
        .filter(({ document }) => {
          const t = cmp(
            normalized(document.fields.occurredAt.timestampValue),
            normalized(time.timestampValue),
          );
          return t > 0 || (t === 0 && (!name || document.name > name.referenceValue));
        })
        .slice(0, q.limit);
      return Response.json(result.length ? result : [{ readTime: nextTs }]);
    };
  const d = database();
  const previous = old(d);
  await runRequestEventShadow({}, never, never);
  assert.equal(d.calls(), 0);
  assert.ok(!tables(d).includes('request_event_shadow_scan'));
  await assert.rejects(
    runRequestEventShadow(
      {
        REQUEST_EVENT_SCAN_SHADOW: 'true',
        get DB() {
          throw new Error('D1 touched');
        },
      },
      never,
      never,
    ),
    /epoch required/,
  );
  await assert.rejects(
    runRequestEventShadow(flag(d.db, '2030-02-31T00:00:00Z'), never, never),
    /epoch required/,
  );
  assert.equal(d.calls(), 0);
  const events = [
    event('first-epoch', epoch),
    ...Array.from({ length: 22 }, (_, i) => event('r' + String(i).padStart(2, '0'))),
    event('r00', nextTs, 'message'),
    event('r00', nextTs, 'status', 's1'),
  ];
  const queries = [];
  const fetcher = makeFetch(events, queries);
  await observed(flag(d.db), authorize, fetcher);
  expectDiagnostic({
    outcome: 'committed',
    queried: 20,
    validated: 20,
    committed: 20,
    inserted: 20,
    replayed: 0,
    receiptMetadataUnknown: 0,
    cursorAdvanced: true,
    batchOutcome: 'acknowledged',
  });
  assert.equal(
    d.calls(),
    26,
    'the first 20-row page uses only the existing 26 prepared statements',
  );
  assert.equal(outbox(d).length, 20);
  assert.equal(state(d).occurred_at, ts);
  assert.equal(state(d).document_name, prefix + 'create:r18');
  assert.deepEqual(queries[0].startAt, { values: [stamp(epoch)], before: true });
  await observed(flag(d.db), authorize, fetcher);
  expectDiagnostic({
    outcome: 'committed',
    queried: 5,
    validated: 5,
    committed: 5,
    inserted: 5,
    replayed: 0,
    cursorAdvanced: true,
  });
  assert.equal(d.calls(), 35);
  assert.equal(outbox(d).length, 25);
  assert.equal(state(d).occurred_at, nextTs);
  assert.equal(state(d).document_name, prefix + 'status:r00:s1');
  assert.deepEqual(queries[1].startAt, {
    values: [stamp(ts), { referenceValue: prefix + 'create:r18' }],
    before: false,
  });
  await observed(flag(d.db), authorize, fetcher);
  expectDiagnostic({
    outcome: 'empty',
    queried: 0,
    validated: 0,
    committed: 0,
    inserted: 0,
    replayed: 0,
    receiptMetadataUnknown: 0,
    cursorAdvanced: false,
    batchOutcome: 'not_attempted',
  });
  assert.equal(d.calls(), 38, 'an empty scan does not issue extra diagnostic SQL');
  assert.equal(outbox(d).length, 25);
  assert.equal(state(d).document_name, prefix + 'status:r00:s1');
  assert.deepEqual(old(d), previous);
  await assert.rejects(observed(flag(d.db, ts), never, never), /epoch cannot change/);
  expectDiagnostic({
    outcome: 'epoch_mismatch',
    queried: null,
    queryAttempted: false,
    committed: 0,
  });
  assert.equal(state(d).epoch, epoch);
  // A replay of already observed names never makes a second receipt, even across a page boundary.
  d.sqlite
    .prepare("UPDATE request_event_shadow_scan SET occurred_at = ?, document_name = ''")
    .run(epoch);
  await observed(flag(d.db), authorize, fetcher);
  expectDiagnostic({
    outcome: 'committed',
    committed: 20,
    inserted: 0,
    replayed: 20,
    cursorAdvanced: true,
  });
  await observed(flag(d.db), authorize, fetcher);
  expectDiagnostic({
    outcome: 'committed',
    committed: 5,
    inserted: 0,
    replayed: 5,
    cursorAdvanced: true,
  });
  assert.equal(outbox(d).length, 25);
  assert.equal(state(d).document_name, prefix + 'status:r00:s1');
  // Schema reference must match the runtime table definition (compare SQLite parsed table metadata).
  const schema = new DatabaseSync(':memory:');
  schema.exec(fs.readFileSync('telegram-notifier/request-events.sql', 'utf8'));
  for (const name of ['request_event_shadow_scan', 'request_event_shadow_outbox']) {
    assert.deepEqual(
      schema.prepare('PRAGMA table_info(' + name + ')').all(),
      d.sqlite.prepare('PRAGMA table_info(' + name + ')').all(),
    );
    assert.equal(
      schema
        .prepare('SELECT sql FROM sqlite_master WHERE name=?')
        .get(name)
        .sql.replace(/\s+/g, ' '),
      d.sqlite
        .prepare('SELECT sql FROM sqlite_master WHERE name=?')
        .get(name)
        .sql.replace(/\s+/g, ' '),
    );
  }
  schema.close();

  // Trigger an actual SQLite failure in the middle of a batch. Both the first receipt and
  // cursor rollback, and a later retry can recover exactly once.
  const fail = database();
  await runRequestEventShadow(flag(fail.db), authorize, makeFetch([]), clock);
  fail.sqlite.exec(
    "CREATE TRIGGER fail_second BEFORE INSERT ON request_event_shadow_outbox WHEN NEW.event_name LIKE '%:second' BEGIN SELECT RAISE(ABORT, 'fixture failure'); END",
  );
  const pair = makeFetch([event('first'), event('second')]);
  await assert.rejects(observed(flag(fail.db), authorize, pair), /fixture failure/);
  expectDiagnostic({
    outcome: 'batch_failed',
    queried: 2,
    validated: 2,
    committed: null,
    inserted: null,
    replayed: null,
    receiptMetadataUnknown: null,
    cursorAdvanced: null,
    batchOutcome: 'failed_or_unacknowledged',
  });
  assert.equal(outbox(fail).length, 0);
  assert.equal(state(fail).occurred_at, epoch);
  assert.equal(state(fail).document_name, '');
  assert.equal(state(fail).lock_id, null);
  fail.sqlite.exec('DROP TRIGGER fail_second');
  await runRequestEventShadow(flag(fail.db), authorize, pair, clock);
  assert.equal(outbox(fail).length, 2);
  assert.equal(state(fail).document_name, prefix + 'create:second');

  // A conflicting immutable receipt must not quietly advance the cursor.
  fail.sqlite
    .prepare("UPDATE request_event_shadow_scan SET occurred_at=?, document_name=''")
    .run(epoch);
  await assert.rejects(
    runRequestEventShadow(
      flag(fail.db),
      authorize,
      makeFetch([event('added'), event('first', nextTs)]),
      clock,
    ),
  );
  assert.equal(outbox(fail).length, 2);
  assert.equal(state(fail).document_name, '');
  await runRequestEventShadow(flag(fail.db), authorize, pair, clock);
  const ownerCorrection = database();
  const correction = event('owner-correction', ts, 'status', 'reopen');
  correction.document.fields.before = str('completed');
  correction.document.fields.after = str('new');
  await runRequestEventShadow(flag(ownerCorrection.db), authorize, makeFetch([correction]), clock);
  assert.equal(outbox(ownerCorrection).length, 1);
  for (const [before, after] of [
    ['cancelled', 'review'],
    ['review', 'review'],
    ['unknown', 'new'],
    ['completed', 'cancelled'],
    ['declined', 'cancelled'],
  ]) {
    const invalid = database();
    const wrong = event('bad-status', ts, 'status', 'forbidden');
    wrong.document.fields.before = str(before);
    wrong.document.fields.after = str(after);
    await assert.rejects(
      runRequestEventShadow(flag(invalid.db), authorize, makeFetch([wrong]), clock),
      /Malformed request event/,
    );
    assert.equal(outbox(invalid).length, 0);
    invalid.sqlite.close();
  }
  ownerCorrection.sqlite.close();
  // Refuse to skip a malformed record; valid prefix is durable, following records untouched.
  const malformed = database();
  const broken = event('bad');
  broken.document.fields.body = str('private body never persisted');
  const first = event('aaa');
  const last = event('zzz');
  const logs = [];
  await assert.rejects(
    withReadMetrics(
      'request_event_shadow',
      (tracked) => runRequestEventShadow(flag(malformed.db), authorize, tracked, clock),
      makeFetch([first, broken, last]),
      (line) => logs.push(JSON.parse(line)),
    ),
    /Malformed request event/,
  );
  assert.equal(outbox(malformed).length, 1);
  assert.equal(state(malformed).document_name, first.document.name);
  assert.equal(logs[0].lane, 'request_event_shadow');
  assert.equal(logs[0].status, 'failed');
  assert.equal(logs[0].byCategory.request_events.returnedDocuments, 3);
  assert.deepEqual(logs[0].shadow, {
    outcome: 'malformed_prefix',
    queryAttempted: true,
    queried: 3,
    validated: 1,
    committed: 1,
    inserted: 1,
    replayed: 0,
    receiptMetadataUnknown: 0,
    cursorAdvanced: true,
    batchOutcome: 'acknowledged',
    malformed: true,
    releaseFailed: false,
  });
  assert.doesNotMatch(JSON.stringify(logs), /requestEvents\/|private body|aaa|zzz/);
  assert.doesNotMatch(JSON.stringify(outbox(malformed)), /private body|owner|body|uid/);
  await runRequestEventShadow(
    flag(malformed.db),
    authorize,
    makeFetch([first, event('bad'), last]),
    clock,
  );
  assert.equal(outbox(malformed).length, 3);
  assert.equal(state(malformed).document_name, last.document.name);
  for (const mutate of [
    (e) => {
      e.document.fields.version = { integerValue: '2' };
    },
    (e) => {
      e.document.fields.requestId = str('different');
    },
    (e) => {
      e.document.fields.occurredAt = stamp('invalid');
    },
    (e) => {
      e.document.name = BASE + '/flightRequests/not-event';
    },
    (e) => {
      e.document.fields.kind = str('message');
    },
    (e) => {
      e.document.fields.owner = str('private owner');
    },
  ]) {
    const caseDb = database();
    const wrong = event('wrong');
    mutate(wrong);
    await assert.rejects(
      observed(flag(caseDb.db), authorize, async () => Response.json([wrong, last]), clock),
      /Malformed request event/,
    );
    expectDiagnostic({
      outcome: 'malformed_first',
      queried: 2,
      validated: 0,
      committed: 0,
      cursorAdvanced: false,
      malformed: true,
      batchOutcome: 'not_attempted',
    });
    assert.equal(outbox(caseDb).length, 0);
    assert.equal(state(caseDb).document_name, '');
    caseDb.sqlite.close();
  }
  // Firestore transport failure does not alter cursor or receipts.
  await assert.rejects(
    observed(
      flag(fail.db),
      authorize,
      async () => new Response('private response', { status: 503 }),
      clock,
    ),
    /shadow query failed/,
  );
  assert.equal(state(fail).document_name, prefix + 'create:second');
  assert.equal(outbox(fail).length, 2);

  expectDiagnostic({
    outcome: 'query_failed',
    queried: null,
    queryAttempted: true,
    committed: 0,
    cursorAdvanced: false,
  });

  await assert.rejects(
    observed(
      flag(fail.db),
      async () => {
        throw new Error('private auth failure');
      },
      never,
    ),
    /auth failure/,
  );
  expectDiagnostic({
    outcome: 'authorize_failed',
    queried: null,
    queryAttempted: false,
    committed: 0,
    cursorAdvanced: false,
  });
  assert.equal(state(fail).lock_id, null);
  const schemaFailure = database();
  schemaFailure.db.batch = async () => {
    throw new Error('private schema failure');
  };
  await assert.rejects(observed(flag(schemaFailure.db), never, never), /schema failure/);
  expectDiagnostic({
    outcome: 'schema_failed',
    queried: null,
    queryAttempted: false,
    committed: 0,
    cursorAdvanced: false,
  });
  schemaFailure.sqlite.close();

  // Concurrent cron: second invocation while first holds the lease cannot issue a query.
  // When lease expires, the successor wins, and stale previous batch changes neither table.
  const race = database();
  let unblock, entered;
  const barrier = new Promise((resolve) => {
    unblock = resolve;
  });
  const waiting = new Promise((resolve) => {
    entered = resolve;
  });
  const slow = observed(
    flag(race.db),
    authorize,
    async () => {
      entered();
      await barrier;
      return Response.json([event('old-stale')]);
    },
    clock,
  );
  await waiting;
  await observed(flag(race.db), never, never);
  expectDiagnostic({
    outcome: 'lease_contended',
    queried: null,
    queryAttempted: false,
    committed: 0,
    cursorAdvanced: false,
  });
  now += 121000;
  await runRequestEventShadow(
    flag(race.db),
    authorize,
    makeFetch([event('winner', nextTs)]),
    clock,
  );
  unblock();
  await assert.rejects(slow, /lease lost/);
  expectDiagnostic({
    outcome: 'lease_lost',
    queried: 1,
    validated: 1,
    committed: 0,
    inserted: 0,
    replayed: 0,
    cursorAdvanced: false,
    batchOutcome: 'guard_rejected',
  });
  assert.equal(outbox(race).length, 1);
  assert.equal(state(race).document_name, prefix + 'create:winner');
  assert.equal(state(race).lock_id, null);
  // Same lease, cursor changed after query: compare-and-swap must reject both writes.
  const cas = database();
  const changed = prefix + 'create:changed';
  await assert.rejects(
    observed(
      flag(cas.db),
      authorize,
      async () => {
        cas.sqlite
          .prepare('UPDATE request_event_shadow_scan SET occurred_at=?, document_name=?')
          .run(nextTs, changed);
        return Response.json([event('stale')]);
      },
      clock,
    ),
    /lease lost/,
  );
  assert.equal(outbox(cas).length, 0);
  assert.equal(state(cas).document_name, changed);
  expectDiagnostic({ outcome: 'lease_lost', committed: 0, cursorAdvanced: false });
  // Missing per-receipt metadata cannot be labelled replay. Missing cursor acknowledgement
  // is ambiguous even if SQLite in fact committed; the metric must not assert rollback.
  const unknown = database();
  await observed(flag(unknown.db), authorize, makeFetch([]));
  const realBatch = unknown.db.batch.bind(unknown.db);
  unknown.db.batch = async (statements) => {
    const result = await realBatch(statements);
    return result.map((row, i) => (i === 0 ? {} : row));
  };
  await observed(flag(unknown.db), authorize, makeFetch([event('unknown')]));
  expectDiagnostic({
    outcome: 'committed',
    committed: 1,
    inserted: 0,
    replayed: 0,
    receiptMetadataUnknown: 1,
    cursorAdvanced: true,
  });
  assert.equal(outbox(unknown).length, 1);
  unknown.db.batch = async (statements) => {
    const result = await realBatch(statements);
    return result.map((row, i) => (i === result.length - 1 ? {} : row));
  };
  await assert.rejects(
    observed(flag(unknown.db), authorize, makeFetch([event('unknown-next', nextTs)])),
    /lease lost/,
  );
  expectDiagnostic({
    outcome: 'batch_unacknowledged',
    validated: 1,
    committed: null,
    inserted: null,
    replayed: null,
    receiptMetadataUnknown: null,
    cursorAdvanced: null,
    batchOutcome: 'metadata_unavailable',
  });
  assert.equal(outbox(unknown).length, 2, 'missing acknowledgement does not imply rollback');
  unknown.db.batch = realBatch;
  // A logger failure never changes actual scan progress.
  await observed(flag(unknown.db), authorize, makeFetch([event('zz', nextTs)]), clock, () => {
    throw new Error('private log failure');
  });
  assert.equal(outbox(unknown).length, 3);
  // A failure releasing the lock is reported separately from the already committed receipt.
  const prepare = unknown.db.prepare.bind(unknown.db);
  unknown.db.prepare = (sql) => {
    if (sql.includes('SET lock_id = NULL'))
      return {
        bind: () => ({
          run: async () => {
            throw new Error('private release failure');
          },
        }),
      };
    return prepare(sql);
  };
  await assert.rejects(
    observed(flag(unknown.db), authorize, makeFetch([event('zzz', nextTs)])),
    /release failure/,
  );
  expectDiagnostic({
    outcome: 'committed',
    committed: 1,
    inserted: 1,
    cursorAdvanced: true,
    releaseFailed: true,
  });
  assert.equal(outbox(unknown).length, 4);
  assert.doesNotMatch(
    JSON.stringify(diagnostics),
    /requestEvents\/|private|2030-|old-stale|winner|unknown-next|synthetic-token/,
  );

  // Worker scheduled entry: disabled means exactly the original notification_scan lane.
  // Enabled but misconfigured fails independently; old lane still resolves, no extra DB.
  const initialFetch = global.fetch;
  const initialInfo = console.info;
  const telemetry = [];
  try {
    global.fetch = never;
    console.info = (line) => telemetry.push(JSON.parse(line));
    const tasks = [];
    const ctx = { waitUntil: (promise) => tasks.push(promise) };
    await worker.scheduled(
      {},
      {
        get DB() {
          throw new Error('DB touched while off');
        },
      },
      ctx,
    );
    assert.equal(tasks.length, 1);
    await Promise.all(tasks);
    assert.deepEqual(
      telemetry.map(({ lane }) => lane),
      ['notification_scan'],
    );
    assert.equal(telemetry[0].shadow, undefined);
    tasks.length = 0;
    telemetry.length = 0;
    await worker.scheduled(
      {},
      {
        REQUEST_EVENT_SCAN_SHADOW: 'true',
        get DB() {
          throw new Error('DB touched without epoch');
        },
      },
      ctx,
    );
    assert.equal(tasks.length, 2);
    await Promise.all(tasks);
    assert.equal(telemetry.find(({ lane }) => lane === 'request_event_shadow').status, 'failed');
    assert.equal(
      telemetry.find(({ lane }) => lane === 'request_event_shadow').shadow.outcome,
      'epoch_invalid',
    );
    assert.equal(
      telemetry.find(({ lane }) => lane === 'request_event_shadow').shadow.queried,
      null,
    );
    assert.equal(telemetry.find(({ lane }) => lane === 'notification_scan').status, 'completed');
    // Valid shadow flag through the real scheduled OAuth and Firestore entry point,
    // with an ephemeral synthetic key and a fake network; no live service contacted.
    const scheduledDb = database();
    const key = await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify'],
    );
    const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', key.privateKey)).toString(
      'base64',
    );
    let oauth = 0;
    global.fetch = async (url, options) => {
      if (url === 'https://oauth2.googleapis.com/token') {
        oauth++;
        return Response.json({ access_token: 'synthetic-token' });
      }
      return makeFetch([event('scheduled')])(url, options);
    };
    tasks.length = 0;
    telemetry.length = 0;
    await worker.scheduled(
      {},
      {
        ...flag(scheduledDb.db),
        GOOGLE_SERVICE_ACCOUNT: JSON.stringify({
          type: 'service_account',
          client_email: 'fixture@example.invalid',
          private_key: pkcs8,
        }),
      },
      ctx,
    );
    assert.equal(tasks.length, 2);
    await Promise.all(tasks);
    assert.equal(oauth, 1);
    assert.equal(outbox(scheduledDb).length, 1);
    assert.equal(
      telemetry.find(({ lane }) => lane === 'request_event_shadow').byCategory.request_events
        .returnedDocuments,
      1,
    );
    assert.equal(telemetry.find(({ lane }) => lane === 'notification_scan').total.attempts, 0);
    assert.deepEqual(telemetry.find(({ lane }) => lane === 'request_event_shadow').shadow, {
      outcome: 'committed',
      queryAttempted: true,
      queried: 1,
      validated: 1,
      committed: 1,
      inserted: 1,
      replayed: 0,
      receiptMetadataUnknown: 0,
      cursorAdvanced: true,
      batchOutcome: 'acknowledged',
      malformed: false,
      releaseFailed: false,
    });
    assert.equal(telemetry.find(({ lane }) => lane === 'notification_scan').shadow, undefined);
    assert.doesNotMatch(
      JSON.stringify(telemetry),
      /requestEvents\/|fixture@example|2030-|synthetic-token/,
    );
    scheduledDb.sqlite.close();
  } finally {
    global.fetch = initialFetch;
    console.info = initialInfo;
  }
  for (const fixture of [d, fail, malformed, race, cas, unknown]) fixture.sqlite.close();
  assert.ok(fetchCalls > 0);
  console.log(
    'PASS: independent shadow event scan, exact cursor, real SQLite atomicity, replay, lease/CAS, malformed prefix, off mode and aggregate commit diagnostics',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
