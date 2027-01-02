const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { readFileSync } = require('node:fs');
const { generateKeyPairSync } = require('node:crypto');

(async () => {
  const { beginRetention, requestFilter, retentionHealth } =
    await import('../telegram-notifier/request-retention.js');
  const { runRetentionNotices, default: worker } = await import('../telegram-notifier/worker.js');
  const { ensureEmailTables } = await import('../telegram-notifier/email.js');
  const { ensureTelegramTables } = await import('../telegram-notifier/passenger-telegram.js');
  const { ensureGateTables } = await import('../telegram-notifier/gate-notices.js');
  const { ensureNoticeTable } = await import('../telegram-notifier/notices.js');
  const { BASE } = await import('../telegram-notifier/browser-push.js');
  const { NOTIFIER } = await import('../src/account/notifier.js');
  const token = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const time = '2027-01-02T00:00:00.012345Z';
  const expectedAck = { version: 1, token, claimUpdateTime: time };
  const onlyRead = (url, opts) => {
    assert.ok(
      !url.endsWith(':commit') && (!opts?.method || opts.method === 'GET'),
      'notifier control transport must remain read-only',
    );
  };
  const binding = (acknowledge) => ({ acknowledge });
  const fields = (data) =>
    Object.fromEntries(
      Object.entries(data).map(([k, v]) => [
        k,
        typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v },
      ]),
    );
  const control = (ack = false) => ({
    name: BASE + '/requestRetention/current',
    updateTime: time,
    fields: {
      ...fields({ state: 'active', version: 1, token }),
      entries: { arrayValue: { values: [{ mapValue: { fields: fields({ id: 'claimed' }) } }] } },
      ...(ack
        ? {
            notifierAck: {
              mapValue: {
                fields: {
                  ...fields({ version: 1, token, claimUpdateTime: time }),
                  at: { timestampValue: time },
                },
              },
            },
          }
        : {}),
    },
  });
  const retiredReceipt = (ack = true) => {
    const result = control(ack);
    result.fields.state.stringValue = 'idle';
    result.fields.deletedIds = { arrayValue: { values: [{ stringValue: 'claimed' }] } };
    result.fields.retiredAt = { timestampValue: time };
    return result;
  };
  async function fixture() {
    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(readFileSync('telegram-notifier/browser-push.sql', 'utf8'));
    sqlite.exec(readFileSync('telegram-notifier/schema.sql', 'utf8'));
    const statement = (sql, args = []) => ({
      bind: (...values) => statement(sql, values),
      first: async () => sqlite.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
      sync: () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
      run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
    });
    const db = {
      prepare: statement,
      async batch(statements) {
        sqlite.exec('BEGIN');
        try {
          const result = statements.map((item) => item.sync());
          sqlite.exec('COMMIT');
          return result;
        } catch (error) {
          sqlite.exec('ROLLBACK');
          throw error;
        }
      },
    };
    await ensureEmailTables(db);
    await ensureTelegramTables(db);
    await ensureGateTables(db);
    await ensureNoticeTable(db);
    sqlite.exec(`
      INSERT INTO browser_devices VALUES ('device','passenger',0,'en','start');
      INSERT INTO telegram_links VALUES ('passenger','chat','start');
      INSERT INTO email_links VALUES ('passenger','synthetic@example.invalid','en','start');
      INSERT INTO browser_request_state VALUES ('claimed','new','2026-01-01T00:00:00Z','');
      INSERT INTO browser_request_state VALUES ('other','new','2026-01-01T00:00:00Z','');
    `);
    const tables = ['browser_delivery', 'telegram_delivery', 'email_delivery'];
    for (const table of tables) {
      const id = table === 'browser_delivery' ? 'token' : 'uid';
      const who = id === 'token' ? 'device' : 'passenger';
      const insert = sqlite.prepare(
        `INSERT INTO ${table} (${id},request_id,kind,detail) VALUES (?,?,?,?)`,
      );
      for (const kind of ['request', 'status', 'message'])
        insert.run(who, 'claimed', kind, 'DO NOT SEND');
      insert.run(who, 'claimed', 'skyclub-gift', '{"amount":7}');
      insert.run(who, 'other', 'message', 'Other request');
    }
    const rows = (table) =>
      sqlite
        .prepare(`SELECT request_id,kind FROM ${table} ORDER BY id`)
        .all()
        .map((row) => [row.request_id, row.kind]);
    const retention = () => sqlite.prepare('SELECT * FROM request_retention_state').get();
    return { db, sqlite, tables, rows, retention };
  }
  let f = await fixture();
  const status = () => retentionHealth(f.db);
  // Malformed/absent flags leave legacy scheduled behavior and do not initialize retention.
  for (const flag of [undefined, true, 'false']) {
    const tasks = [];
    await worker.scheduled(
      {},
      {
        DB: f.db,
        REQUEST_RETENTION_NOTIFIER: flag,
        RETENTION_ACK: binding(() => {
          throw Error('disabled RPC');
        }),
      },
      { waitUntil: (p) => tasks.push(p) },
    );
    await Promise.all(tasks);
    assert.equal(
      f.sqlite
        .prepare("SELECT count(*) n FROM sqlite_master WHERE name='request_retention_state'")
        .get().n,
      0,
    );
  }
  assert.deepEqual(await status(), { reason: 'lock-unavailable' });
  let ctx = await beginRetention(f.db, Date.now() - 21 * 60000);
  assert.deepEqual(await status(), { reason: 'lock-stuck' });
  const overlap = await beginRetention(f.db);
  assert.equal(overlap.allowed, false);
  assert.match(requestFilter(overlap).sql, /kind NOT IN/);
  await overlap.finish(true);
  assert.deepEqual(await status(), { reason: 'lock-stuck' });
  // Unknown settings marker fails closed, leaves all rows and no provider calls.
  await ctx.prepare(null, 'oauth', () => {
    throw Error('unexpected');
  });
  await ctx.finish(true);
  assert.deepEqual(await status(), { reason: 'marker-unavailable' });
  for (const table of f.tables) assert.equal(f.rows(table).length, 5);
  // Force a real transaction failure midway through the D1 purge: all prior deletes roll back.
  f.sqlite.exec(
    "CREATE TRIGGER fail_purge BEFORE DELETE ON email_delivery WHEN OLD.request_id='claimed' BEGIN SELECT RAISE(ABORT,'synthetic'); END;",
  );
  ctx = await beginRetention(f.db);
  await ctx.prepare(1, 'oauth', async () => Response.json(control()));
  assert.equal(ctx.allowed, false);
  await ctx.finish(true);
  assert.deepEqual(await status(), { reason: 'queue-unavailable' });
  for (const table of f.tables) assert.equal(f.rows(table).length, 5);
  f.sqlite.exec('DROP TRIGGER fail_purge');
  let reads = 0,
    commits = 0,
    acked = false;
  const fetcher = async (url, options) => {
    onlyRead(url, options);
    reads++;
    assert.match(url, /requestRetention\/current\?/);
    return Response.json(control(acked));
  };
  const lostAck = binding(async (input) => {
    commits++;
    assert.deepEqual(input, expectedAck);
    assert.equal(f.retention().acked, 2, 'D1 drain proof before RPC');
    acked = true;
    throw Error('lost response after commit');
  });
  ctx = await beginRetention(f.db, undefined, lostAck);
  await ctx.prepare(1, 'oauth', fetcher);
  assert.equal(ctx.allowed, true);
  assert.deepEqual(ctx.ids, ['claimed']);
  for (const table of f.tables)
    assert.deepEqual(f.rows(table), [
      ['claimed', 'skyclub-gift'],
      ['other', 'message'],
    ]);
  assert.equal(
    f.sqlite
      .prepare("SELECT count(*) n FROM browser_request_state WHERE request_id='claimed'")
      .get().n,
    0,
  );
  assert.equal(
    f.sqlite.prepare("SELECT count(*) n FROM browser_request_state WHERE request_id='other'").get()
      .n,
    1,
  );
  assert.equal(commits, 0, 'D1 purge is not an acknowledgement');
  await ctx.finish(false);
  assert.equal(commits, 0);
  assert.deepEqual(await status(), { reason: 'lane-failed' });
  ctx = await beginRetention(f.db, undefined, lostAck);
  await ctx.prepare(1, 'oauth', fetcher);
  await ctx.finish(true);
  assert.equal(commits, 1);
  assert.equal(f.retention().acked, 2);
  ctx = await beginRetention(f.db, undefined, lostAck);
  await ctx.prepare(1, 'oauth', fetcher);
  await ctx.finish(true);
  assert.equal(commits, 1, 'confirmed remote ack must not be sent twice');
  assert.equal(f.retention().acked, 1);
  assert.equal(reads, 3);
  assert.deepEqual(await status(), { reason: 'acknowledged' });
  ctx = await beginRetention(f.db, undefined, lostAck);
  await ctx.prepare(1, 'oauth', fetcher);
  await ctx.finish(true);
  assert.equal(reads, 3, 'no idle extra Firestore read after acknowledgement');
  ctx = await beginRetention(f.db);
  await ctx.prepare(3, 'oauth', fetcher);
  await ctx.finish(true);
  assert.equal(reads, 3, 'version gap blocked without query');
  f.sqlite.close();

  // Missing capability, error or ambiguous/malformed response must leave the
  // durable local-drain marker. Only the exact affirmative result may move to 1.
  for (const result of [
    undefined,
    null,
    false,
    true,
    {},
    { confirmed: false },
    { confirmed: 'true' },
    { confirmed: true, extra: true },
    'throw',
    'missing',
  ]) {
    f = await fixture();
    let rpcCalls = 0;
    const ack =
      result === 'missing'
        ? undefined
        : binding(async (input) => {
            rpcCalls++;
            assert.deepEqual(input, expectedAck);
            assert.equal(f.retention().acked, 2);
            if (result === 'throw') throw Error('binding unavailable');
            return result;
          });
    const reader = async (url, opts) => {
      onlyRead(url, opts);
      return Response.json(control());
    };
    ctx = await beginRetention(f.db, undefined, ack);
    await ctx.prepare(1, 'oauth', reader);
    await ctx.finish(true);
    assert.equal(f.retention().acked, 2);
    assert.deepEqual(await status(), { reason: 'ack-pending' });
    assert.equal(rpcCalls, result === 'missing' ? 0 : 1);
    ctx = await beginRetention(
      f.db,
      undefined,
      binding(async (input) => {
        assert.deepEqual(input, expectedAck);
        return { confirmed: true };
      }),
    );
    await ctx.prepare(1, 'oauth', reader);
    await ctx.finish(true);
    assert.equal(f.retention().acked, 1);
    f.sqlite.close();
  }

  // If the remote ACK commits but the final local confirmation fails, durable
  // locally-drained state survives retirement or the next consecutive version.
  for (const advance of [false, true]) {
    f = await fixture();
    let remoteWrites = 0,
      remoteAcked = false;
    const complete = async (url, opts) => {
      onlyRead(url, opts);
      return Response.json(control(remoteAcked));
    };
    const completeAck = binding(async (input) => {
      assert.deepEqual(input, expectedAck);
      assert.equal(f.retention().acked, 2);
      remoteWrites++;
      remoteAcked = true;
      return { confirmed: true };
    });
    ctx = await beginRetention(f.db, undefined, completeAck);
    f.sqlite.exec(
      "CREATE TRIGGER lose_confirmation BEFORE UPDATE OF acked ON request_retention_state WHEN NEW.acked=1 BEGIN SELECT RAISE(ABORT,'lost local confirmation'); END;",
    );
    await ctx.prepare(1, 'oauth', complete);
    await ctx.finish(true);
    assert.equal(remoteWrites, 1);
    assert.equal(f.retention().acked, 2);
    f.sqlite.exec('DROP TRIGGER lose_confirmation');
    const wrong = retiredReceipt();
    wrong.fields.token.stringValue = 'bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee';
    wrong.fields.notifierAck.mapValue.fields.token.stringValue = wrong.fields.token.stringValue;
    ctx = await beginRetention(f.db);
    await ctx.prepare(1, 'oauth', async () => Response.json(wrong), 1);
    assert.equal(ctx.allowed, false);
    await ctx.finish(true);
    assert.equal(f.retention().acked, 2);
    ctx = await beginRetention(f.db);
    await ctx.prepare(3, 'oauth', () => {
      throw Error('version gap must not query');
    });
    assert.equal(ctx.allowed, false);
    await ctx.finish(true);
    if (advance) {
      const next = control(false);
      next.fields.version.integerValue = '2';
      next.fields.token.stringValue = 'cccccccc-bbbb-cccc-dddd-eeeeeeeeeeee';
      next.fields.entries.arrayValue.values[0].mapValue.fields.id.stringValue = 'next';
      const nextAck = binding(async (input) => {
        assert.deepEqual(input, {
          ...expectedAck,
          version: 2,
          token: next.fields.token.stringValue,
        });
        remoteWrites++;
        return { confirmed: true };
      });
      ctx = await beginRetention(f.db, undefined, nextAck);
      await ctx.prepare(
        2,
        'oauth',
        async (url, opts) => {
          onlyRead(url, opts);
          return Response.json(next);
        },
        1,
      );
      assert.equal(ctx.allowed, true);
      assert.deepEqual(ctx.ids, ['next']);
      await ctx.finish(true);
      assert.equal(f.retention().version, 2);
      assert.equal(remoteWrites, 2);
    } else {
      const retired = retiredReceipt();
      const noAck = retiredReceipt(false);
      const incomplete = retiredReceipt();
      incomplete.fields.deletedIds.arrayValue.values = [];
      ctx = await beginRetention(f.db);
      await ctx.prepare(1, 'oauth', async () => Response.json(incomplete), 1);
      assert.equal(ctx.allowed, false);
      await ctx.finish(true);
      assert.equal(f.retention().acked, 2);
      ctx = await beginRetention(f.db);
      await ctx.prepare(1, 'oauth', async () => Response.json(noAck), 1);
      assert.equal(ctx.allowed, false);
      await ctx.finish(true);
      ctx = await beginRetention(f.db);
      await ctx.prepare(
        1,
        'oauth',
        async (url) => {
          assert.ok(!url.endsWith(':commit'), 'never write ack to idle receipt');
          return Response.json(retired);
        },
        1,
      );
      assert.equal(ctx.allowed, true);
      assert.deepEqual(ctx.ids, []);
      await ctx.finish(true);
      assert.equal(remoteWrites, 1);
      assert.equal(f.retention().version, 1);
    }
    assert.equal(f.retention().acked, advance ? 1 : 3);
    f.sqlite.close();
  }

  // Large old queues progress in bounded pages, and cannot be acknowledged while
  // even one matching row remains. A newer non-request row with the same ID survives.
  f = await fixture();
  for (const table of f.tables) {
    const col = table === 'browser_delivery' ? 'token' : 'uid';
    const insert = f.sqlite.prepare(
      `INSERT INTO ${table}(${col},request_id,kind,detail) VALUES (?,?,?,?)`,
    );
    for (let i = 0; i < 101; i++)
      insert.run(col === 'token' ? 'device' : 'passenger', 'claimed', 'message', 'old');
  }
  let pages = 0,
    pageAcks = 0;
  const pagedFetch = async (url, opts) => {
    onlyRead(url, opts);
    pages++;
    return Response.json(control());
  };
  const pagedAck = binding(async (input) => {
    assert.deepEqual(input, expectedAck);
    pageAcks++;
    return { confirmed: true };
  });
  ctx = await beginRetention(f.db, undefined, pagedAck);
  await ctx.prepare(1, 'oauth', pagedFetch);
  await ctx.finish(true);
  assert.equal(pageAcks, 0);
  assert.deepEqual(await status(), { reason: 'queue-pending' });
  for (const table of f.tables)
    assert.equal(
      f
        .rows(table)
        .filter(([id, kind]) => id === 'claimed' && ['request', 'status', 'message'].includes(kind))
        .length,
      4,
    );
  ctx = await beginRetention(f.db, undefined, pagedAck);
  await ctx.prepare(1, 'oauth', pagedFetch);
  await ctx.finish(true);
  assert.equal(pageAcks, 1);
  assert.equal(pages, 2);
  assert.equal(f.retention().acked, 1);
  for (const table of f.tables)
    assert.deepEqual(f.rows(table), [
      ['claimed', 'skyclub-gift'],
      ['other', 'message'],
    ]);
  f.sqlite.close();

  // Actual four-lane scheduled orchestration, real SQL, exhaustive mocked network.
  f = await fixture();
  let asked = [],
    sent = [],
    remoteAck = false,
    releaseEmail,
    enteredEmail;
  let entered = new Promise((resolve) => (enteredEmail = resolve));
  let hold = new Promise((resolve) => (releaseEmail = resolve));
  const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({
    type: 'pkcs8',
    format: 'pem',
  });
  const env = {
    DB: f.db,
    REQUEST_RETENTION_NOTIFIER: 'true',
    GOOGLE_SERVICE_ACCOUNT: JSON.stringify({
      type: 'service_account',
      client_email: 'synthetic@example.invalid',
      private_key: key,
    }),
    FCM_VAPID_PUBLIC_KEY: 'synthetic',
    TELEGRAM_CHAT_ID: 'owner-chat',
    TELEGRAM_BOT_TOKEN: 'test-token',
    BREVO_API_KEY: 'synthetic',
    MAIL_SENDER: 'sender@example.invalid',
    RETENTION_ACK: binding(async (input) => {
      assert.deepEqual(input, expectedAck);
      assert.equal(remoteAck, false);
      assert.equal(
        sent.filter((item) => item === 'email').length,
        3,
        'no early ACK before queued email settles',
      );
      assert.equal(f.retention().acked, 2, 'durable drain proof before RPC');
      remoteAck = true;
      return { confirmed: true };
    }),
  };
  const doc = (id, claimed = false) => ({
    document: {
      name: BASE + '/flightRequests/' + id,
      fields: {
        ...fields({
          owner: 'passenger',
          status: 'completed',
          callsign: id,
          ...(claimed ? { retentionClaim: token } : {}),
        }),
        createdAt: { timestampValue: '2026-01-01T00:00:00Z' },
      },
    },
  });
  let retiredPhase = false,
    recreatedSent = false;
  const remote = async (url, options) => {
    const target = new URL(url);
    const path = target.pathname;
    if (target.hostname === 'oauth2.googleapis.com')
      return Response.json({ access_token: 'synthetic' });
    if (target.hostname === 'firestore.googleapis.com') {
      asked.push(path);
      assert.ok(!path.endsWith(':commit'), 'never write Firestore using notifier identity');
      if (path.endsWith('/bookingSettings/current'))
        return Response.json({
          fields: fields({
            requestRetentionVersion: 1,
            ...(retiredPhase ? { requestRetentionRetiredVersion: 1 } : {}),
          }),
        });
      if (path.endsWith('/requestRetention/current'))
        return Response.json(retiredPhase ? retiredReceipt() : control());
      if (path.endsWith(':runQuery')) {
        const collection = JSON.parse(options.body).structuredQuery.from[0].collectionId;
        if (collection === 'flightRequests') {
          if (retiredPhase) {
            const recreated = doc('claimed');
            recreated.document.fields.status.stringValue = 'new';
            recreated.document.fields.callsign.stringValue = 'RECREATED';
            recreated.document.fields.createdAt.timestampValue = new Date(
              Date.now() + 1000,
            ).toISOString();
            return Response.json([recreated]);
          }
          return Response.json([doc('claimed'), doc('prior-claimed', true), doc('other')]);
        }
        if (collection === 'messages')
          assert.ok(
            path.includes(
              retiredPhase ? '/flightRequests/claimed:runQuery' : '/flightRequests/other:runQuery',
            ),
            'never scan claimed or stale page',
          );
        return Response.json([]);
      }
      return new Response(null, { status: 404 });
    }
    if (target.hostname === 'fcm.googleapis.com') {
      const data = JSON.parse(options.body).message.data;
      assert.ok(
        retiredPhase || data.requestId !== 'claimed' || data.kind === 'skyclub-gift',
        'other kinds sharing ID still sent',
      );
      assert.notEqual(data.requestId, 'prior-claimed');
      sent.push('pwa');
      return Response.json({});
    }
    if (target.hostname === 'api.telegram.org') {
      if (path.endsWith('/getWebhookInfo'))
        return Response.json({ ok: true, result: { url: NOTIFIER + '/telegram/update' } });
      const data = JSON.parse(options.body);
      assert.doesNotMatch(JSON.stringify(data), /DO NOT SEND|prior-claimed|Позывной.*claimed/);
      if (JSON.stringify(data).includes('RECREATED')) recreatedSent = true;
      sent.push('telegram');
      return Response.json({ ok: true });
    }
    if (target.hostname === 'api.brevo.com') {
      assert.doesNotMatch(options.body, /DO NOT SEND/);
      if (!sent.includes('email')) {
        enteredEmail();
        await hold;
      }
      sent.push('email');
      return Response.json({});
    }
    throw Error('Unexpected mocked endpoint');
  };
  const running = runRetentionNotices(env, remote);
  await entered;
  assert.equal(remoteAck, false);
  assert.equal(f.retention().acked, 0);
  assert.ok(f.retention().lock_id);
  const concurrent = await beginRetention(f.db);
  assert.equal(concurrent.allowed, false);
  await concurrent.finish(true);
  assert.equal(remoteAck, false);
  releaseEmail();
  await running;
  assert.equal(remoteAck, true);
  assert.equal(f.retention().acked, 1);
  assert.equal(f.retention().lock_id, null);
  assert.ok(sent.includes('pwa') && sent.includes('telegram') && sent.includes('email'));
  assert.equal(asked.filter((path) => path.endsWith('/bookingSettings/current')).length, 1);
  assert.equal(asked.filter((path) => path.endsWith('/requestRetention/current')).length, 1);
  assert.equal(
    f.sqlite.prepare('SELECT document_name FROM notifier_state').get().document_name,
    null,
    'an active suppression ID without raw claim must not advance the owner cursor',
  );
  for (const table of f.tables)
    assert.ok(f.rows(table).every(([id, kind]) => id !== 'claimed' || kind === 'skyclub-gift'));
  // Complete receipt + atomic retired marker; a strong new query can now see a same-ID
  // recreation and both the owner cursor and browser source become eligible again.
  retiredPhase = true;
  asked.length = 0;
  await runRetentionNotices(env, remote);
  assert.equal(f.retention().acked, 3);
  assert.equal(recreatedSent, true);
  assert.ok(
    f.sqlite
      .prepare('SELECT document_name FROM notifier_state')
      .get()
      .document_name.endsWith('/claimed'),
  );
  assert.equal(asked.filter((path) => path.endsWith('/requestRetention/current')).length, 1);
  ctx = await beginRetention(f.db);
  await ctx.prepare(
    1,
    'oauth',
    () => {
      throw Error('unchanged retired marker must not query');
    },
    1,
  );
  assert.equal(ctx.allowed, true);
  assert.deepEqual(ctx.ids, []);
  await ctx.finish(true);
  retiredPhase = false;
  f.sqlite.close();
  // Another invocation may not acquire the durable lock, even if stale. Actual
  // runner must still dispatch unrelated wallet/flight kinds, not queued requests.
  f = await fixture();
  asked = [];
  sent = [];
  remoteAck = false;
  const stranded = await beginRetention(f.db, Date.now() - 21 * 60000);
  await runRetentionNotices({ ...env, DB: f.db }, remote);
  assert.equal(remoteAck, false);
  assert.deepEqual(await status(), { reason: 'lock-stuck' });
  assert.equal(asked.filter((path) => path.includes('requestRetention/current')).length, 0);
  assert.ok(sent.includes('pwa') && sent.includes('telegram') && sent.includes('email'));
  for (const table of f.tables) {
    assert.ok(f.rows(table).some(([id, kind]) => id === 'claimed' && kind === 'message'));
    assert.ok(!f.rows(table).some(([, kind]) => kind === 'skyclub-gift'));
  }
  await stranded.finish(false);
  f.sqlite.close();
  console.log(
    'PASS: retention notifier durable barrier, actual D1 SQL rollback and scoped purge, named ACK binding/strict positive reply, uncertain replay, unknown and contended state, four-lane drain, stale page and unrelated notices',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
