const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

// DA-FR-147 to DA-FR-151 / TCS-NOT-08 to TCS-NOT-12.
async function main() {
  const { handleEmailChannel, letter, sendPendingEmail, ensureEmailTables } =
    await import('../telegram-notifier/email.js');
  const { ensureTelegramTables, noticeText } =
    await import('../telegram-notifier/passenger-telegram.js');
  const { ensureGateTables } = await import('../telegram-notifier/gate-notices.js');
  const { scanFlight } = await import('../telegram-notifier/flight-notices.js');
  const { handleForget } = await import('../telegram-notifier/forget.js');
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('telegram-notifier/browser-push.sql', 'utf8'));
  const statement = (sql, values) => ({
    bind: (...args) => statement(sql, args),
    first: async () => sqlite.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...values) }),
    run: async () => ({ meta: sqlite.prepare(sql).run(...values) }),
  });
  const db = {
    prepare: (sql) => statement(sql, []),
    async batch(statements) {
      for (const item of statements) await item.run();
    },
  };
  await ensureTelegramTables(db);
  await ensureEmailTables(db);
  await ensureGateTables(db);
  const count = (table) => sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
  const people = {
    a: { localId: 'anna', email: 'anna@example.com', emailVerified: true },
    b: { localId: 'ben', email: 'ben@example.com', emailVerified: true },
    c: { localId: 'cara', email: 'cara@example.com', emailVerified: false },
  };
  const lookup = async (url, options) => {
    assert.ok(new URL(url).hostname === 'identitytoolkit.googleapis.com');
    return Response.json({ users: [people[JSON.parse(options.body).idToken[0]]] });
  };
  const call = (handler, path, who, body, env, Origin = 'https://denis7kom.github.io') =>
    handler(
      new Request('https://worker.test' + path, {
        method: 'POST',
        headers: { Origin, Authorization: `Bearer ${who.repeat(120)}` },
        body: JSON.stringify(body),
      }),
      env,
      lookup,
    );
  const off = { DB: db };
  const env = { DB: db, BREVO_API_KEY: 'key', MAIL_SENDER: 'pilot@example.com' };
  const channel = (who, body, using = env, origin) =>
    call(handleEmailChannel, '/email/channel', who, body, using, origin);

  // TCS-NOT-08: without the secrets the channel is not offered; only a verified address is used.
  assert.equal((await channel('a', { action: 'on' }, off)).status, 503);
  assert.deepEqual(await (await channel('a', { action: 'status' }, off)).json(), {
    available: false,
    enabled: false,
    email: 'anna@example.com',
  });
  assert.equal((await channel('a', { action: 'on' }, env, 'https://other.test')).status, 403);
  assert.equal((await channel('c', { action: 'on' })).status, 401, 'unverified address');
  const on = await channel('a', { action: 'on', language: 'it', email: 'victim@example.com' });
  assert.deepEqual(await on.json(), {
    available: true,
    enabled: true,
    email: 'anna@example.com',
  });
  await channel('b', { action: 'on', language: 'ru' });

  // TCS-NOT-09 and TCS-NOT-10: registration once per flight, every ticket once.
  const now = Date.parse('2026-12-21T18:05:00Z');
  const string = (values) =>
    Object.fromEntries(
      Object.entries(values).map(([key, value]) => [
        key,
        typeof value === 'number'
          ? { integerValue: String(value) }
          : typeof value === 'boolean'
            ? { booleanValue: value }
            : { stringValue: value },
      ]),
    );
  const flight = {
    id: '11111111-2222-3333-4444-555555555555',
    status: 'active',
    phase: 'gate',
    boardingClosed: false,
    telemetryTime: now - 20_000,
    callsign: 'BAW21B',
    departure: 'EGLL',
    arrival: 'KLAX',
    aircraft: 'B77W',
    autoDepartureGate: 'B42',
  };
  const reference = '2a9f04cd-2222-4222-8222-222222222222';
  const ticket = {
    reference,
    callsign: 'BAW21B',
    departure: 'EGLL',
    arrival: 'KLAX',
    aircraft: 'B77W',
    seat: '12A',
    cabin: 'business',
    passenger: 'Anna <b>R</b>',
    confirmedAt: now,
  };
  let bookings = [];
  const firestore = async (url, options) => {
    if (url.endsWith('/liveFlight/current')) return Response.json({ fields: string(flight) });
    // No aircraft was changed: tests/change-notices.cjs.
    if (url.endsWith(':runQuery'))
      return Response.json(options.body.includes('changedAt') ? [] : bookings);
    if (url.endsWith(`/reservationUsers/anna/tickets/${reference}`))
      return Response.json({ fields: string(ticket) });
    return new Response('{}', { status: 404 });
  };
  sqlite.prepare("INSERT INTO telegram_links VALUES ('ben', '200', 'x')").run();
  sqlite.prepare("INSERT INTO browser_devices VALUES ('tok', 'anna', 0, 'ru', 'x')").run();
  const kinds = (table) =>
    sqlite
      .prepare(`SELECT kind FROM ${table} ORDER BY id`)
      .all()
      .map((row) => row.kind);
  flight.phase = 'taxiOut';
  await scanFlight(db, 'token', firestore, now);
  assert.equal(count('email_delivery'), 0, 'closed registration is not announced');
  // Registration opens with the filed plan, before the pilot connects (#224).
  Object.assign(flight, { status: 'planned', phase: 'unknown', departsAt: now + 3_600_000 });
  await scanFlight(db, 'token', firestore, now);
  Object.assign(flight, { status: 'active', phase: 'gate' });
  await scanFlight(db, 'token', firestore, now + 300_000);
  assert.deepEqual(kinds('email_delivery'), ['registration', 'registration']);
  assert.deepEqual(kinds('telegram_delivery'), ['registration']);
  assert.deepEqual(kinds('browser_delivery'), ['registration']);
  // A corrected plan makes a new flight record, but not a second announcement.
  flight.id = '99999999-2222-3333-4444-555555555555';
  flight.telemetryTime = now + 60_000;
  await scanFlight(db, 'token', firestore, now + 60_000);
  assert.equal(count('email_delivery'), 2);
  bookings = [
    {
      document: {
        name: `x/reservationBookings/${reference}`,
        fields: string({ uid: 'anna', flight: flight.id }),
      },
    },
    { document: { name: 'x/reservationBookings/removed', fields: string({ uid: 'ben' }) } },
  ];
  flight.phase = 'taxiOut';
  await scanFlight(db, 'token', firestore, now + 90_000);
  await scanFlight(db, 'token', firestore, now + 120_000);
  assert.deepEqual(kinds('browser_delivery'), ['registration', 'ticket']);
  assert.deepEqual(kinds('email_delivery'), ['registration', 'registration', 'ticket']);
  assert.deepEqual(
    kinds('telegram_delivery'),
    ['registration'],
    'another passenger gets nothing, the owner gets no individual purchase message',
  );

  // Letters: language of the passenger, escaped name, the refused key keeps the queue.
  const sent = [];
  let status = 401;
  const brevo = async (url, options) => {
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.headers['api-key'], 'key');
    if (status === 201) sent.push(JSON.parse(options.body));
    return new Response('{}', { status });
  };
  await sendPendingEmail(off, brevo);
  await assert.rejects(sendPendingEmail(env, brevo), /Email sending failed \(401\)/);
  assert.equal(count('email_delivery'), 3);
  assert.ok(
    sqlite.prepare("SELECT at FROM sent_notices WHERE id = 'email-failure:401'").get()?.at > 0,
  );
  status = 201;
  await sendPendingEmail(env, brevo);
  await sendPendingEmail(env, brevo);
  assert.deepEqual(
    sent.map((mail) => [mail.to[0].email, mail.subject]),
    [
      ['anna@example.com', 'Registrazione aperta per il volo BAW21B'],
      ['ben@example.com', 'Регистрация на рейс BAW21B открыта'],
      ['anna@example.com', 'Il tuo biglietto per il volo BAW21B'],
    ],
  );
  const mail = sent[2];
  assert.deepEqual(mail.sender, { name: 'Denis Aviation', email: 'pilot@example.com' });
  assert.ok(mail.htmlContent.includes('Anna &lt;b&gt;R&lt;/b&gt;'));
  for (const value of ['EGLL', 'KLAX', '12A', 'B42', 'Business', '2A9F04CD'])
    assert.ok(mail.htmlContent.includes(value) && mail.textContent.includes(value), value);
  assert.equal(count('email_delivery'), 0);

  // TCS-NOT-12: one service letter to the owner after 60 days without letters.
  const day = 24 * 60 * 60 * 1000;
  const previousFailure = sqlite
    .prepare("SELECT at FROM sent_notices WHERE id = 'email-failure:401'")
    .get().at;
  await sendPendingEmail(env, brevo, Date.now() + 59 * day);
  assert.equal(
    sqlite.prepare("SELECT at FROM sent_notices WHERE id = 'email-failure:401'").get().at,
    previousFailure,
  );
  assert.equal(sent.length, 3, 'recent letters are enough');
  status = 401;
  await assert.rejects(sendPendingEmail(env, brevo, Date.now() + 61 * day), /Service letter.*401/);
  assert.ok(
    sqlite.prepare("SELECT at FROM sent_notices WHERE id = 'email-failure:401'").get().at >
      previousFailure,
  );
  status = 201;
  await sendPendingEmail(env, brevo, Date.now() + 61 * day);
  await sendPendingEmail(env, brevo, Date.now() + 62 * day);
  assert.equal(sent.length, 4);
  assert.deepEqual(
    {
      ...sqlite
        .prepare(
          "SELECT accepted, failed, failure_code FROM notification_stats WHERE channel='email'",
        )
        .get(),
    },
    { accepted: 3, failed: 1, failure_code: '401' },
    'service letter excluded from queued stats',
  );
  assert.deepEqual(sent[3].to, [{ email: 'pilot@example.com' }]);
  assert.match(letter('message', 'ж'.repeat(400), 'ru').textContent, /ж{150}…/);
  assert.ok(!noticeText('ticket', JSON.stringify(ticket)).includes('Anna'), 'no name in Telegram');

  // TCS-NOT-11: switching off and removing the account clear the queues and the addresses.
  await db.batch([
    db.prepare("INSERT INTO email_delivery (uid, request_id, kind) VALUES ('ben', 'r', 'status')"),
  ]);
  assert.equal((await (await channel('b', { action: 'off' })).json()).enabled, false);
  assert.equal(count('email_delivery'), 0);
  const forget = await call(handleForget, '/account/forget', 'a', {}, env);
  assert.deepEqual(await forget.json(), { removed: true });
  for (const table of ['email_links', 'browser_devices', 'browser_delivery'])
    assert.equal(count(table), 0, table);
  assert.equal(count('telegram_links'), 1, 'another account keeps its channel');
  console.log('PASS: channels, ticket and registration notices, letters and channel removal');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
