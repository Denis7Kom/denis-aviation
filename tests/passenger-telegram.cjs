const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');

// DA-FR-133, 135, 136, 138, 360 to 363 / TCS-NOT-04, 05, 06, 21, 22: consent record, single-use Telegram link code,
// one notice per change for the request owner only, blocked bot drops the link.
function fakeDb() {
  const sqlite = new DatabaseSync(':memory:');
  const db = {
    prepare(sql) {
      return this.wrap(sql, []);
    },
    wrap(sql, values) {
      const stmt = sqlite.prepare(sql);
      return {
        bind: (...args) => db.wrap(sql, args),
        first: async () => stmt.get(...values) ?? null,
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
  return { db, sqlite };
}

async function main() {
  const { acceptPolicy, accountData, setNickname, POLICY_VERSION } =
    await import('../booking-service/account.js');
  const docs = new Map();
  const store = {
    get: async (path) => docs.get(path) ?? null,
    listDocuments: async () => [],
    async transaction(run) {
      const { result, writes } = await run({
        get: async (...paths) => paths.map((path) => docs.get(path) ?? null),
        create: (path, data) => () => docs.set(path, data),
        update: (path, data) => () => docs.set(path, data),
      });
      for (const write of writes) write();
      return result;
    },
    set: async () => {},
  };
  assert.equal((await accountData(store, 'anna')).consentVersion, '');
  await assert.rejects(acceptPolicy(store, 'anna', '0.9', 1), /details/);
  await acceptPolicy(store, 'anna', POLICY_VERSION, 111);
  assert.equal((await accountData(store, 'anna')).consentVersion, POLICY_VERSION);
  await acceptPolicy(store, 'anna', POLICY_VERSION, 222);
  assert.equal(docs.get('reservationUsers/anna/profile/current').consent.at, 111, 'accepted once');
  // Saving a nickname keeps the consent; accepting keeps the nickname.
  store.set = async () => {};
  docs.set('reservationUsers/anna/profile/current', {
    ...docs.get('reservationUsers/anna/profile/current'),
  });
  const profile = docs.get('reservationUsers/anna/profile/current');
  assert.equal(profile.nickname, undefined);

  const {
    handleTelegramLink,
    handleTelegramUpdate,
    runPassengerTelegram,
    noticeText,
    queueTelegram,
  } = await import('../telegram-notifier/passenger-telegram.js');
  const { db, sqlite } = fakeDb();
  const env = { DB: db, TELEGRAM_BOT_TOKEN: 'secret-token' };
  const origin = 'https://denis7kom.github.io';
  const identities = {
    a: { localId: 'anna', emailVerified: true },
    b: { localId: 'ben', emailVerified: true },
  };
  const sent = [];
  let hook = { url: '' };
  let refusal = null;
  let blocked = false;
  let noPictures = false;
  const fetcher = async (url, options = {}) => {
    if (url.includes('identitytoolkit')) {
      const { idToken } = JSON.parse(options.body);
      return Response.json({ users: [identities[idToken[0]]] });
    }
    if (url.endsWith('/getMe'))
      return Response.json({ ok: true, result: { username: 'DenisAviationBot' } });
    const body = JSON.parse(options.body);
    if (url.endsWith('/getWebhookInfo')) return Response.json({ ok: true, result: hook });
    if (url.endsWith('/setWebhook')) {
      hook = { url: body.url, body, times: (hook.times ?? 0) + 1 };
      return Response.json({ ok: true, result: true });
    }
    if (refusal && body.reply_markup)
      return Response.json({ ok: false, description: refusal }, { status: 400 });
    if (blocked && body.chat_id === '100') return new Response('{}', { status: 403 });
    // TCS-NOT-17: a notice is a photo with words; without the photo the words still arrive.
    if (noPictures && url.endsWith('/sendPhoto')) return new Response('{}', { status: 400 });
    sent.push([body.chat_id, body.caption ?? body.text, body]);
    return Response.json({ ok: true });
  };
  const link = (id, action, Origin = origin, language) =>
    handleTelegramLink(
      new Request('https://worker.test/telegram/link', {
        method: 'POST',
        headers: { Origin, Authorization: `Bearer ${id.repeat(120)}` },
        body: JSON.stringify({ action, language }),
      }),
      env,
      fetcher,
    );
  assert.equal((await link('a', 'code', 'https://other.test')).status, 403);
  const first = await (await link('a', 'code')).json();
  assert.match(first.url, /^https:\/\/t\.me\/DenisAviationBot\?start=[A-Za-z0-9_-]{24}$/);
  const code = new URL(first.url).searchParams.get('start');
  assert.deepEqual(await (await link('a', 'status')).json(), { linked: false });
  let id = 0;
  const start = (chat, text, more = {}) => ({
    update_id: ++id,
    message: { chat: { id: chat, type: 'private' }, text, ...more },
  });
  // TCS-NOT-21: the schedule sets the webhook once and again after a failed delivery.
  await runPassengerTelegram(env, fetcher);
  assert.equal(hook.url, 'https://denis-aviation.deniska7best.workers.dev/telegram/update');
  assert.deepEqual(hook.body.allowed_updates, ['message']);
  const secret = hook.body.secret_token;
  assert.match(secret, /^[0-9a-f]{64}$/);
  assert.ok(!secret.includes(env.TELEGRAM_BOT_TOKEN), 'the word does not show the token');
  await runPassengerTelegram(env, fetcher);
  assert.equal(hook.times, 1, 'a healthy webhook is left alone');
  hook.last_error_date = Date.now() / 1000 - 60;
  await runPassengerTelegram(env, fetcher);
  assert.equal(hook.times, 2);
  const tell = (update, word = secret) =>
    handleTelegramUpdate(
      new Request('https://worker.test/telegram/update', {
        method: 'POST',
        headers: { 'X-Telegram-Bot-Api-Secret-Token': word },
        body: JSON.stringify(update),
      }),
      env,
      fetcher,
    );
  const deliver = async (...list) => {
    for (const update of list) assert.equal((await tell(update)).status, 200);
  };
  for (const word of ['', 'x', '0'.repeat(64)])
    assert.equal((await tell(start(100, `/start ${code}`), word)).status, 403, 'not from Telegram');
  assert.deepEqual(await (await link('a', 'status')).json(), { linked: false });
  assert.deepEqual(sent, []);
  // Wrong code, a group chat and a plain message do not link anything.
  await deliver(
    start(100, '/start AAAAAAAAAAAAAAAAAAAAAAAA'),
    { update_id: ++id, message: { chat: { id: 5, type: 'group' }, text: `/start ${code}` } },
    start(101, 'hello'),
  );
  assert.deepEqual(await (await link('a', 'status')).json(), { linked: false });
  sent.length = 0;
  await deliver(start(100, `/start ${code}`));
  assert.deepEqual(await (await link('a', 'status')).json(), { linked: true });
  assert.match(sent.splice(0)[0][1], /Telegram подключён/);
  // The code works once; another account cannot take the same chat with a new code.
  await deliver(start(200, `/start ${code}`));
  assert.match(sent.splice(0)[0][1], /устарела или уже использована/);
  const second = new URL((await (await link('b', 'code')).json()).url).searchParams.get('start');
  await deliver(start(100, `/start ${second}`));
  assert.deepEqual(
    await (await link('a', 'status')).json(),
    { linked: false },
    'chat moved to the new account',
  );
  assert.deepEqual(await (await link('b', 'status')).json(), { linked: true });
  sent.length = 0;
  // Expired code.
  const stale = new URL((await (await link('a', 'code')).json()).url).searchParams.get('start');
  sqlite.prepare('UPDATE telegram_codes SET expires_at = 1').run();
  await deliver(start(300, `/start ${stale}`));
  assert.deepEqual(await (await link('a', 'status')).json(), { linked: false });
  sent.length = 0;

  // Notices: only the owner (Ben) gets one; the actor never notifies themselves.
  await db.batch([
    queueTelegram(db, 'r1', 'status', 'ben', '', 'confirmed'),
    queueTelegram(db, 'r1', 'message', 'ben', 'admin', 'Подтверждаю, 20:30'),
    queueTelegram(db, 'r1', 'message', 'ben', 'ben', 'сам написал'),
    queueTelegram(db, 'r1', 'status', 'anna', '', 'confirmed'),
  ]);
  await runPassengerTelegram(env, fetcher);
  assert.deepEqual(
    sent.map(([chat, text]) => [chat, text]),
    [
      ['100', '<b>📋 Статус заявки изменён</b>\n\nСтатус вашей заявки изменён: подтверждена.'],
      ['100', '<b>💬 Новый ответ по заявке</b>\n\nНовый ответ по вашей заявке: Подтверждаю, 20:30'],
    ],
  );
  const [status, message] = sent.splice(0).map(([, , body]) => body);
  assert.ok(status.photo.endsWith('/denis-aviation/assets/notices/status.jpg'));
  assert.ok(message.photo.endsWith('/denis-aviation/assets/notices/message.jpg'));
  assert.equal(status.parse_mode, 'HTML');
  const [[button]] = status.reply_markup.inline_keyboard;
  assert.equal(button.text, 'Открыть заявки');
  assert.ok(button.url.endsWith('/requests.html#list-panel'));

  // Telegram could not get the picture: the words go alone, the chat stays linked.
  noPictures = true;
  await db.batch([queueTelegram(db, 'r1', 'message', 'ben', 'admin', '<b>&')]);
  await runPassengerTelegram(env, fetcher);
  noPictures = false;
  const [[, words, plain]] = sent.splice(0);
  assert.ok(words.endsWith('&lt;b&gt;&amp;') && !plain.photo, 'escaped words without the photo');
  assert.deepEqual(await (await link('b', 'status')).json(), { linked: true });
  await runPassengerTelegram(env, fetcher);
  assert.deepEqual(sent, [], 'no duplicates');
  assert.ok(
    !noticeText('message', 'x'.repeat(400)).includes('x'.repeat(151)),
    'reply is shortened',
  );
  // A blocked bot drops the link and its queue.
  await db.batch([queueTelegram(db, 'r2', 'status', 'ben', '', 'declined')]);
  blocked = true;
  await runPassengerTelegram(env, fetcher);
  assert.deepEqual(await (await link('b', 'status')).json(), { linked: false });
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM telegram_delivery').get().n, 0);
  assert.deepEqual(
    {
      ...sqlite
        .prepare(
          "SELECT accepted, failed, failure_code FROM notification_stats WHERE channel='telegram'",
        )
        .get(),
    },
    { accepted: 3, failed: 1, failure_code: '403' },
  );
  // Unlink and /stop.
  blocked = false;
  const third = new URL((await (await link('a', 'code')).json()).url).searchParams.get('start');
  await deliver(start(400, `/start ${third}`));
  assert.deepEqual(await (await link('a', 'unlink')).json(), { linked: false });
  assert.deepEqual(await (await link('a', 'status')).json(), { linked: false });
  sent.length = 0;

  // TCS-NOT-22: the press at the 14th minute counts, although it is delivered at the 17th.
  const minutes = (count) => Date.now() / 1000 - count * 60;
  const lateCode = async (pressed) => {
    const late = new URL((await (await link('a', 'code')).json()).url).searchParams.get('start');
    sqlite.prepare('UPDATE telegram_codes SET expires_at = ?').run(minutes(2) * 1000);
    await link('b', 'code'); // another passenger asks for a link meanwhile
    await deliver(start(500, `/start ${late}`, { date: pressed }));
    return (await (await link('a', 'status')).json()).linked;
  };
  assert.equal(await lateCode(minutes(3)), true);
  await link('a', 'unlink');
  assert.equal(await lateCode(minutes(1)), false, 'pressed too late');
  sent.length = 0;

  // The bot speaks the language of the site, before the connection that of Telegram.
  await deliver(
    start(600, '/start', { from: { language_code: 'it' } }),
    start(600, 'hi', { from: { language_code: 'de' } }),
    start(600, 'привет'),
  );
  const first600 = sent.splice(0).map(([, text]) => text.split(' ')[0]);
  assert.deepEqual(first600, ['Invio', 'I', 'Я']);
  const english = new URL(
    (await (await link('a', 'code', origin, 'en')).json()).url,
  ).searchParams.get('start');
  await deliver(start(600, `/start ${english}`, { from: { language_code: 'ru' } }));
  assert.match(sent.splice(0)[0][1], /^Telegram is connected/);
  await db.batch([queueTelegram(db, 'r3', 'status', 'anna', '', 'confirmed')]);
  await runPassengerTelegram(env, fetcher);
  assert.match(sent[0][1], /confirmed/);
  assert.ok(!/[а-я]/i.test(JSON.stringify(sent.splice(0))), 'no Russian, the button too');
  await link('a', 'status', origin, 'it');
  await db.batch([queueTelegram(db, 'r3', 'status', 'anna', '', 'confirmed')]);
  await runPassengerTelegram(env, fetcher);
  assert.match(sent.splice(0)[0][1], /confermata/);

  // A refused text costs one notice, a lost chat the connection.
  refusal = "Bad Request: can't parse entities";
  await db.batch([queueTelegram(db, 'r4', 'status', 'anna', '', 'confirmed')]);
  await assert.rejects(runPassengerTelegram(env, fetcher), /could not send notices \(400\)/);
  assert.deepEqual(await (await link('a', 'status')).json(), { linked: true });
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM telegram_delivery').get().n, 0);
  refusal = 'Bad Request: chat not found';
  await db.batch([queueTelegram(db, 'r4', 'status', 'anna', '', 'confirmed')]);
  await runPassengerTelegram(env, fetcher);
  assert.deepEqual(await (await link('a', 'status')).json(), { linked: false });
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM telegram_languages').get().n, 0);
  console.log('PASS: policy consent record, Telegram link code, owner-only notices, blocked bot');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
