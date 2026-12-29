const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { memoryD1 } = require('./helpers/memory-d1.cjs');

// DA-FR-229, 230 / TCS-NOT-13, 14: tickets for a published flight are on sale.
async function main() {
  const { announceSales, handleSaleTopic } = await import('../telegram-notifier/sale-notices.js');
  const { handleForget } = await import('../telegram-notifier/forget.js');
  const { letter } = await import('../telegram-notifier/email.js');
  const { noticeText } = await import('../telegram-notifier/passenger-telegram.js');
  const { default: worker } = await import('../telegram-notifier/worker.js');
  const { db, sqlite } = await memoryD1();
  const MINUTE = 60_000;
  const start = Date.parse('2027-01-08T10:00:00Z');

  // The switch: only a signed-in account from the site, off by default.
  const people = { a: 'anna', b: 'ben' };
  const lookup = async (_, options) => {
    const uid = people[JSON.parse(options.body).idToken[0]];
    return uid
      ? Response.json({
          users: [{ localId: uid, email: uid + '@example.com', emailVerified: true }],
        })
      : Response.json({}, { status: 400 });
  };
  const ask = (handler, path, who, body, Origin = 'https://denis7kom.github.io') =>
    handler(
      new Request('https://worker.test' + path, {
        method: 'POST',
        headers: { Origin, Authorization: `Bearer ${who.repeat(120)}` },
        body: JSON.stringify(body),
      }),
      { DB: db },
      lookup,
    );
  const topic = async (...args) => {
    const response = await ask(handleSaleTopic, '/topic/sale', ...args);
    return [response.status, (await response.json()).enabled];
  };
  assert.deepEqual(await topic('a', { action: 'status' }), [200, false], 'off by default');
  assert.deepEqual(await topic('a', { action: 'on' }), [200, true]);
  assert.deepEqual(await topic('a', { action: 'on' }), [200, true], 'twice is not an error');
  assert.deepEqual(await topic('b', { action: 'status' }), [200, false], 'the choice is personal');
  assert.equal((await topic('a', { action: 'all' }))[0], 400);
  assert.equal((await topic('z', { action: 'on' }))[0], 401);
  assert.equal((await topic('a', { action: 'on' }, 'https://evil.example'))[0], 403);
  const routed = await worker.fetch(
    new Request('https://worker.test/topic/sale', {
      method: 'OPTIONS',
      headers: { Origin: 'https://denis7kom.github.io' },
    }),
    { DB: db },
  );
  assert.equal(routed.status, 200, 'the Worker knows the address');

  for (const uid of ['anna', 'ben'])
    sqlite.prepare(`INSERT INTO email_links VALUES ('${uid}', 'x@example.com', 'ru', 'x')`).run();
  sqlite.prepare("INSERT INTO telegram_links VALUES ('anna', '200', 'x')").run();
  sqlite.prepare("INSERT INTO browser_devices VALUES ('tok', 'anna', 0, 'ru', 'x')").run();

  // The planner as it lies in Firestore.
  let schedule = null;
  const publish = (updatedAt, flights) => {
    const fields = (data) =>
      Object.fromEntries(
        Object.entries(data).map(([key, value]) => [
          key,
          typeof value === 'number' ? { integerValue: String(value) } : { stringValue: value },
        ]),
      );
    const values = flights.map((flight) => ({ mapValue: { fields: fields(flight) } }));
    schedule = {
      fields: {
        updatedAt: { integerValue: String(updatedAt) },
        flights: { arrayValue: { values } },
      },
    };
  };
  const run = (now) =>
    announceSales(
      db,
      'token',
      async () => (schedule ? Response.json(schedule) : new Response('{}', { status: 404 })),
      now,
    );
  const flight = (id, hours, extra = {}) => ({
    ...{ id, status: 'published', departure: 'LIRF', arrival: 'UUEE', aircraft: 'A320' },
    ...{ departsAt: start + hours * 60 * MINUTE, note: 'private', ...extra },
  });
  const queue = (table) =>
    sqlite.prepare(`SELECT * FROM ${table} WHERE kind = 'sale' ORDER BY id`).all();
  const count = () =>
    ['email_delivery', 'telegram_delivery', 'browser_delivery'].map((name) => queue(name).length);

  await run(start);
  assert.deepEqual(count(), [0, 0, 0], 'no schedule yet');
  const first = [flight('f1', 48), flight('draft', 50, { status: 'draft' }), flight('near', 0.4)];
  publish(start, first);
  await run(start + 9 * MINUTE);
  assert.deepEqual(count(), [0, 0, 0], 'the owner may still be editing');
  await run(start + 10 * MINUTE);
  await run(start + 15 * MINUTE);
  assert.deepEqual(count(), [1, 1, 1], 'once, only to Anna, in each channel that is on');
  const [one] = queue('email_delivery');
  assert.equal(one.uid, 'anna');
  assert.ok(!one.detail.includes('private') && !one.detail.includes('near'));
  const mail = letter('sale', one.detail, 'ru');
  assert.equal(mail.subject, 'Открыта продажа билетов: LIRF → UUEE');
  for (const value of ['10 января 2027', '10:00 UTC', 'Airbus A320', 'tickets/?flight=f1'])
    assert.ok(mail.textContent.includes(value), value);
  assert.match(letter('sale', one.detail, 'en').textContent, /tickets for flight LIRF → UUEE/);
  assert.match(letter('sale', one.detail, 'it').textContent, /biglietti per il volo LIRF → UUEE/);

  // A new time or a flight taken back and published again is no new sale.
  publish(start, [flight('f1', 49, { status: 'draft' })]);
  await run(start + 20 * MINUTE);
  publish(start, [flight('f1', 49)]);
  await run(start + 25 * MINUTE);
  assert.deepEqual(count(), [1, 1, 1]);

  // Seven new flights are one notice with the five nearest.
  const many = [3, 1, 2, 7, 6, 5, 4].map((n) => flight('m' + n, 48 + n));
  publish(start, [flight('f1', 49), ...many]);
  await run(start + 30 * MINUTE);
  assert.deepEqual(count(), [2, 2, 2]);
  const list = queue('telegram_delivery')[1];
  const { flights, more } = JSON.parse(list.detail);
  assert.deepEqual(
    flights.map(({ id }) => id),
    ['m1', 'm2', 'm3', 'm4', 'm5'],
  );
  assert.equal(more, 2);
  const chat = noticeText('sale', list.detail);
  assert.ok(chat.includes('Другие новые рейсы: 2.') && chat.includes('flights/#schedule'));

  // The browser writes the same facts.
  const listeners = {};
  const shown = [];
  const self = {
    addEventListener: (name, listener) => (listeners[name] = listener),
    registration: {
      scope: 'https://denis7kom.github.io/denis-aviation/',
      showNotification: async (title, options) => shown.push([title, options]),
    },
  };
  vm.runInNewContext(readFileSync('sw.js', 'utf8'), { self, URL, caches: {}, fetch });
  for (const [language, detail] of [
    ['ru', one.detail],
    ['en', list.detail],
  ])
    listeners.push({
      data: { json: () => ({ data: { kind: 'sale', requestId: 'x', language, detail } }) },
      waitUntil: () => {},
    });
  assert.equal(shown[0][0], 'Denis Aviation · Открыта продажа билетов');
  assert.match(shown[0][1].body, /^LIRF → UUEE, 10 января.* 10:00 UTC$/);
  assert.equal(shown[0][1].data.target, './flights/?flight=f1#sim-reservations');
  assert.match(shown[1][1].body, /Other new flights: 2$/);
  assert.equal(shown[1][1].data.target, './flights/#schedule');

  // Switched off and removed: nothing more is sent and nothing is kept.
  assert.deepEqual(await topic('a', { action: 'off' }), [200, false]);
  publish(start, [flight('late', 60)]);
  await run(start + 35 * MINUTE);
  assert.deepEqual(count(), [2, 2, 2]);
  await topic('b', { action: 'on' });
  assert.equal((await ask(handleForget, '/account/forget', 'b', {})).status, 200);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM sale_topic').get().n, 0);
  console.log('PASS: the notice of tickets on sale, only for those who asked for it');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
