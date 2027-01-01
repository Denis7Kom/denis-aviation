const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { generateKeyPairSync } = require('node:crypto');
const { readFileSync } = require('node:fs');

(async () => {
  const { default: worker, run } = await import('../telegram-notifier/worker.js');
  const { withReadMetrics } = await import('../telegram-notifier/read-metrics.js');
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('telegram-notifier/schema.sql', 'utf8'));
  sql.exec(readFileSync('telegram-notifier/browser-push.sql', 'utf8'));
  sql
    .prepare('UPDATE notifier_state SET created_at = ?, document_name = NULL WHERE id = 1')
    .run('2026-01-01T00:00:00.000Z');
  const db = {
    prepare(statement) {
      return {
        values: [],
        bind(...values) {
          this.values = values;
          return this;
        },
        async first() {
          return sql.prepare(statement).get(...this.values) || null;
        },
        async all() {
          return { results: sql.prepare(statement).all(...this.values) };
        },
        async run() {
          return { meta: { changes: Number(sql.prepare(statement).run(...this.values).changes) } };
        },
      };
    },
  };
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const env = {
    DB: db,
    GOOGLE_SERVICE_ACCOUNT: JSON.stringify({
      type: 'service_account',
      client_email: 'test@example.invalid',
      private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    }),
    TELEGRAM_BOT_TOKEN: 'TEST_SECRET_TOKEN',
    TELEGRAM_CHAT_ID: '100',
  };
  const scheduledTasks = [];
  const ctx = { waitUntil: (task) => scheduledTasks.push(task) };
  const webPushOnly = {
    DB: db,
    FCM_VAPID_PUBLIC_KEY: 'test-key',
    GOOGLE_SERVICE_ACCOUNT: env.GOOGLE_SERVICE_ACCOUNT,
  };
  await worker.scheduled({}, webPushOnly, ctx);
  assert.equal(scheduledTasks.length, 1, 'Only Web Push runs when Telegram is unconfigured');
  await scheduledTasks.pop();
  await worker.scheduled({}, { ...webPushOnly, TELEGRAM_CHAT_ID: '100' }, ctx);
  assert.equal(scheduledTasks.length, 2, 'Partial Telegram configuration still reports an error');
  await Promise.all([
    assert.rejects(scheduledTasks[0], /Missing Worker configuration: TELEGRAM_BOT_TOKEN/),
    scheduledTasks[1],
  ]);
  for (const name of ['DB', 'GOOGLE_SERVICE_ACCOUNT', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID']) {
    await assert.rejects(
      run({ ...env, [name]: undefined }),
      (error) =>
        error.message === `Missing Worker configuration: ${name}` &&
        !error.message.includes('TEST_SECRET_TOKEN'),
    );
  }
  await assert.rejects(
    run({ ...env, TELEGRAM_CHAT_ID: '  ' }),
    /Missing Worker configuration: TELEGRAM_CHAT_ID/,
  );
  await assert.rejects(
    run({ ...env, GOOGLE_SERVICE_ACCOUNT: 'null' }),
    /Invalid service account configuration/,
  );
  const malformedKey = JSON.stringify({
    type: 'service_account',
    client_email: 'test@example.invalid',
    private_key: 'PRIVATE_KEY_CONTENT',
  });
  await assert.rejects(
    run({ ...env, GOOGLE_SERVICE_ACCOUNT: malformedKey }),
    (error) =>
      error.message === 'Invalid service account private key' &&
      !error.message.includes('PRIVATE_KEY_CONTENT'),
  );
  await assert.rejects(
    run(env, async () => Response.json(null)),
    /Google did not provide an access token/,
  );
  assert.equal(sql.prepare('SELECT lock_until FROM notifier_state WHERE id=1').get().lock_until, 0);
  const documentName = (id) =>
    `projects/denis-komarov---aviation/databases/(default)/documents/flightRequests/${id}`;
  const documents = ['a', 'b'].map((id) => ({
    document: {
      name: documentName(id),
      fields: {
        createdAt: { timestampValue: '2026-02-01T12:00:00.123456Z' },
        type: { stringValue: 'atc' },
        network: { stringValue: 'VATSIM' },
        date: { stringValue: '2026-12-23' },
        time: { stringValue: '20:30' },
        timezone: { stringValue: 'Europe/Madrid' },
        callsign: { stringValue: id === 'a' ? 'LECM_CTR' : 'EGLL_TWR' },
        route: { stringValue: 'LEMD-LEBL' },
        notes: { stringValue: id === 'a' ? 'Training session' : 'x'.repeat(500) },
        ownerEmail: { stringValue: 'anna@example.invalid' },
        status: { stringValue: 'new' },
      },
    },
  }));
  let calls = [],
    telegramAttempts = 0,
    failTelegramAt = 2;
  const fakeFetch = async (url, options) => {
    calls.push({ url, options });
    if (url === 'https://oauth2.googleapis.com/token')
      return Response.json({ access_token: 'mock' });
    if (url.includes('firestore.googleapis.com')) return Response.json(documents);
    if (url.includes('api.telegram.org')) {
      telegramAttempts++;
      if (telegramAttempts === failTelegramAt) return new Response('', { status: 503 });
      return Response.json({ ok: true });
    }
    throw Error('Unexpected endpoint');
  };
  const readLogs = [];
  const measured = (fetcher) =>
    withReadMetrics(
      'owner_requests',
      (tracked) => run(env, tracked),
      fetcher,
      (log) => readLogs.push(JSON.parse(log)),
    );
  await assert.rejects(measured(fakeFetch), /Telegram request failed \(503\)/);
  assert.equal(readLogs[0].status, 'failed');
  assert.equal(readLogs[0].byCategory.owner_requests.returnedDocuments, 2);
  assert.equal(readLogs[0].total.minimumSuccessfulReadEstimate, 2);
  assert.doesNotMatch(
    JSON.stringify(readLogs[0]),
    /anna@|flightRequests\/|TEST_SECRET_TOKEN|Training session/,
  );
  let cursor = sql.prepare('SELECT * FROM notifier_state WHERE id=1').get();
  assert.equal(cursor.document_name, documentName('a'));
  assert.equal(cursor.lock_until, 0);
  const firstMessage = JSON.parse(
    calls.find((call) => new URL(call.url).hostname === 'api.telegram.org').options.body,
  ).caption;
  for (const part of [
    'Новая заявка на сайте',
    'Тип: <b>Диспетчер (ATC)</b>',
    'Сеть: <b>VATSIM</b>',
    'Когда: <b>2026-12-23 20:30 Europe/Madrid</b>',
    'Позывной: <b>LECM_CTR</b>',
    'Маршрут: <b>LEMD-LEBL</b>',
    'Заявитель: <b>anna@example.invalid</b>',
    'Статус: <b>новая</b>',
    'Заметки: <b>Training session</b>',
  ])
    assert.ok(firstMessage.includes(part), `message has: ${part}`);
  assert.ok(!firstMessage.includes('Контакт:'), 'empty optional field is left out');
  const { requestMessage } = await import('../telegram-notifier/worker.js');
  assert.ok(requestMessage({ notes: 'x'.repeat(500) }).includes('x'.repeat(300) + '…'));
  assert.ok(!requestMessage({ notes: 'x'.repeat(500) }).includes('x'.repeat(301)));
  let query = JSON.parse(
    calls.find((call) => call.url.includes('firestore.googleapis.com')).options.body,
  ).structuredQuery;
  assert.equal(query.startAt.before, true);
  assert.ok(query.select.fields.some((field) => field.fieldPath === 'createdAt'));
  assert.ok(query.select.fields.some((field) => field.fieldPath === 'callsign'));
  assert.deepEqual(
    query.orderBy.map((order) => order.field.fieldPath),
    ['createdAt', '__name__'],
  );
  const message = JSON.parse(
    calls.find((call) => new URL(call.url).hostname === 'api.telegram.org').options.body,
  );
  assert.equal(message.chat_id, '100');
  const [[button]] = message.reply_markup.inline_keyboard;
  assert.ok(button.url.endsWith('requests.html#list-panel'));
  assert.ok(message.photo.endsWith('/assets/notices/status.jpg'));
  assert(!JSON.stringify(message).includes('TEST_SECRET_TOKEN'));
  assert(!JSON.stringify(message).includes('flightRequests/a'));
  calls = [];
  telegramAttempts = 0;
  failTelegramAt = -1;
  const retryFetch = async (url, options) => {
    if (url.includes('firestore.googleapis.com')) {
      calls.push({ url, options });
      return Response.json([documents[1]]);
    }
    return fakeFetch(url, options);
  };
  await measured(retryFetch);
  assert.equal(readLogs[1].status, 'completed');
  assert.equal(readLogs[1].total.attempts, 1);
  assert.equal(readLogs[1].total.returnedDocuments, 1);
  cursor = sql.prepare('SELECT * FROM notifier_state WHERE id=1').get();
  assert.equal(cursor.document_name, documentName('b'));
  query = JSON.parse(
    calls.find((call) => call.url.includes('firestore.googleapis.com')).options.body,
  ).structuredQuery;
  assert.equal(query.startAt.before, false);
  assert.equal(query.startAt.values[1].referenceValue, documentName('a'));
  sql
    .prepare('UPDATE notifier_state SET lock_id = ?, lock_until = ? WHERE id=1')
    .run('other', Date.now() + 60000);
  let blockedCalls = 0;
  await run(env, async () => {
    blockedCalls++;
    throw Error('unexpected');
  });
  assert.equal(blockedCalls, 0, 'Concurrent scheduled runs must not both send');
  sql.prepare('UPDATE notifier_state SET lock_until=0 WHERE id=1').run();
  const badFetch = async (url) => {
    if (url === 'https://oauth2.googleapis.com/token')
      return Response.json({ access_token: 'mock' });
    if (url.includes('firestore.googleapis.com')) return Response.json([documents[1]]);
    throw new Error(url);
  };
  await assert.rejects(
    run(env, badFetch),
    (error) =>
      error.message === 'Telegram connection failed' &&
      !error.message.includes('TEST_SECRET_TOKEN'),
  );
  assert.equal(
    sql.prepare('SELECT document_name FROM notifier_state WHERE id=1').get().document_name,
    documentName('b'),
  );
  console.log(
    'PASS: notification cursor, same-timestamp ordering, retries, lock and secret-safe errors',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
