const assert = require('node:assert/strict');
const { readFileSync, readdirSync, statSync } = require('node:fs');
const vm = require('node:vm');
const { memoryD1 } = require('./helpers/memory-d1.cjs');

// DA-FR-310, 311 / TCS-NOT-16, 17: the owner hears of every ticket; every notice has its picture.
async function main() {
  const { scanFlight } = await import('../telegram-notifier/flight-notices.js');
  const { runBrowserPush } = await import('../telegram-notifier/browser-push.js');
  const { runPassengerTelegram } = await import('../telegram-notifier/passenger-telegram.js');
  const { letter } = await import('../telegram-notifier/email.js');
  const { noticeContent } = await import('../telegram-notifier/notice-text.js');
  const { db, sqlite } = await memoryD1();
  const HOUR = 3600_000;
  const now = Date.now();
  const planned = 'aaaaaaaa-2222-3333-4444-555555555555';

  const wrap = (value) =>
    typeof value === 'number' ? { integerValue: String(value) } : { stringValue: value };
  const fields = (data) =>
    Object.fromEntries(Object.entries(data).map(([key, value]) => [key, wrap(value)]));
  const scheduled = (id, status, hours) => ({
    mapValue: {
      fields: fields({
        ...{ id, status, departure: 'LIRF', arrival: 'UUEE', aircraft: 'A320' },
        departsAt: now + hours * HOUR,
      }),
    },
  });
  const schedule = {
    updatedAt: wrap(now - 1000),
    flights: {
      arrayValue: {
        values: [scheduled(planned, 'published', 48), scheduled('secret', 'draft', 50)],
      },
    },
  };
  const tickets = new Map();
  const buy = (uid, reference, more = {}) =>
    tickets.set(reference, {
      ...{ uid, reference, flight: planned, callsign: '', departure: 'LIRF', arrival: 'UUEE' },
      ...{ aircraft: 'A320', seat: '14C', cabin: 'economy', passenger: 'Marco <Rossi>' },
      ...{ confirmedAt: now, departsAt: now + 48 * HOUR, ...more },
    });
  const asked = [];
  const firestore = async (url, options) => {
    const { pathname } = new URL(url);
    if (pathname.endsWith('/flightSchedule/current')) return Response.json({ fields: schedule });
    if (pathname.endsWith(':runQuery')) {
      const { from, where } = JSON.parse(options.body).structuredQuery;
      const list = where?.fieldFilter?.value.arrayValue?.values;
      if (from[0].collectionId !== 'reservationBookings' || !list) return Response.json([]);
      asked.push(list.map(({ stringValue }) => stringValue));
      return Response.json(
        [...tickets.values()].map(({ uid, reference, flight }) => ({
          document: { name: 'x/reservationBookings/' + reference, fields: fields({ uid, flight }) },
        })),
      );
    }
    const ticket = tickets.get(pathname.split('/tickets/')[1]);
    return ticket ? Response.json({ fields: fields(ticket) }) : new Response('{}', { status: 404 });
  };
  const queue = (table, kind) =>
    sqlite.prepare(`SELECT * FROM ${table} WHERE kind = ? ORDER BY id`).all(kind);

  sqlite.exec(`INSERT INTO browser_devices VALUES ('tok-owner', 'den', 1, 'ru', 'x');
    INSERT INTO browser_devices VALUES ('tok-marco', 'marco', 0, 'it', 'x');
    INSERT INTO email_links VALUES ('den', 'deniska7best@gmail.com', 'ru', 'x');
    INSERT INTO email_links VALUES ('marco', 'marco@example.com', 'it', 'x');
    INSERT INTO telegram_links VALUES ('marco', '200', 'x')`);

  // A flight of the schedule, two days before departure, with no flight on now.
  buy('marco', 'b-1');
  buy('lena', 'b-old', { confirmedAt: now - 30 * HOUR, seat: '15C' });
  await scanFlight(db, 'token', firestore, now);
  await scanFlight(db, 'token', firestore, now + 300_000);
  assert.deepEqual(asked[0], [planned], 'a draft sells nothing');
  for (const [table, address, owner] of [
    ['browser_delivery', 'token', 'tok-owner'],
    ['telegram_delivery', 'uid', '@owner'],
    ['email_delivery', 'uid', 'den'],
  ])
    assert.deepEqual(
      queue(table, 'purchase').map((row) => [row[address], row.request_id]),
      [[owner, 'b-1']],
      `${table}: once, only the owner, no old ticket`,
    );
  // DA-FR-149: the passenger does not wait until the flight is on.
  assert.deepEqual(
    queue('email_delivery', 'ticket').map(({ uid }) => uid),
    ['marco'],
  );

  const [{ detail }] = queue('email_delivery', 'purchase');
  for (const [language, title, sold] of [
    ['ru', 'Куплен билет: LIRF → UUEE', 'Продано билетов на рейс: 2.'],
    ['en', 'Ticket bought: LIRF → UUEE', 'Tickets sold for the flight: 2.'],
    ['it', 'Biglietto acquistato: LIRF → UUEE', 'Biglietti venduti per il volo: 2.'],
  ]) {
    const mail = letter('purchase', detail, language);
    assert.equal(mail.subject, title);
    for (const part of ['Marco <Rossi>', '14C', sold, '/admin/'])
      assert.ok(mail.textContent.includes(part), part);
    assert.ok(
      mail.htmlContent.includes('Marco &lt;Rossi&gt;') && !/<Rossi>/.test(mail.htmlContent),
    );
  }
  assert.equal(
    letter('ticket', detail, 'ru').subject,
    'Ваш билет на рейс LIRF → UUEE',
    'no callsign yet',
  );

  // Telegram: the owner's chat gets the name, the passenger's chat does not.
  const sent = [];
  const telegram = async (url, options) => {
    if (/Webhook(Info)?$/.test(url)) return Response.json({ ok: true, result: { url: '' } });
    sent.push(JSON.parse(options.body));
    return Response.json({ ok: true });
  };
  await runPassengerTelegram(
    { DB: db, TELEGRAM_BOT_TOKEN: 'x', TELEGRAM_CHAT_ID: '100' },
    telegram,
  );
  const [passenger, owner] = ['200', '100'].map((chat) =>
    sent.find(({ chat_id }) => chat_id === chat),
  );
  assert.equal(sent.length, 2);
  assert.ok(owner.caption.includes('Marco &lt;Rossi&gt;') && owner.photo.endsWith('/purchase.jpg'));
  assert.ok(!passenger.caption.includes('Marco') && passenger.photo.endsWith('/ticket.jpg'));

  // Push: no name leaves for the push service; the browser shows the picture and the seat.
  const pushed = [];
  await runBrowserPush(
    { DB: db, FCM_VAPID_PUBLIC_KEY: 'key', GOOGLE_SERVICE_ACCOUNT: '{}' },
    async () => 'token',
    async (url, options) => {
      if (new URL(url).hostname !== 'fcm.googleapis.com') return firestore(url, options);
      pushed.push(JSON.parse(options.body).message);
      return Response.json({});
    },
  );
  const { data } = pushed.find(({ token }) => token === 'tok-owner');
  assert.ok(!data.detail.includes('Rossi'));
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
  const show = (message) =>
    listeners.push({ data: { json: () => ({ data: message }) }, waitUntil: () => {} });
  show(data);
  const [[title, options]] = shown.splice(0);
  assert.equal(title, 'Denis Aviation · Куплен билет');
  assert.equal(options.body, 'LIRF → UUEE, место 14C, продано билетов: 2');
  assert.equal(options.data.target, './admin/');
  assert.ok(options.image.endsWith('/assets/notices/purchase.jpg'));

  // TCS-NOT-17: each kind has a picture of its own, and the push shows the same one.
  const common = { departure: 'LIRF', arrival: 'UUEE', callsign: 'KLM71', departsAt: now };
  const seat = { seat: '14C', cabin: 'economy', passenger: 'M', reference: 'b-1' };
  const change = { ...common, ...seat, from: 'A320', to: 'A321', beforeSeat: '1A' };
  const kinds = {
    ticket: detail,
    purchase: detail,
    registration: JSON.stringify({ ...common, gate: 'B4' }),
    gate: 'departure|KLM71|B14|B12',
    aircraft: JSON.stringify({ ...change, beforeCabin: 'economy' }),
    time: JSON.stringify({ ...common, ...seat, aircraft: 'A320', movedFrom: now - HOUR }),
    cancelled: JSON.stringify({ ...common, ...seat, reason: 'flight' }),
    sale: JSON.stringify({ flights: [{ ...common, id: 'f', aircraft: 'A320' }], more: 0 }),
    status: 'confirmed',
    message: 'text',
  };
  for (const [kind, value] of Object.entries(kinds)) {
    const { picture } = noticeContent(kind, value, 'ru');
    assert.ok(picture.endsWith(`/assets/notices/${kind}.jpg`), picture);
    show({ kind, detail: value, language: 'ru' });
    assert.equal(shown.pop()[1].image, picture, kind);
    for (const language of ['ru', 'en', 'it']) {
      const mail = letter(kind, value, language);
      assert.ok(mail.htmlContent.includes(picture));
      assert.doesNotMatch(mail.htmlContent + mail.textContent, /undefined|null|NaN/, kind);
    }
  }
  // A passenger left without a seat sees the picture of a cancellation in every channel.
  const lost = JSON.stringify({ ...common, from: 'A320' });
  show({ kind: 'aircraft', detail: lost, language: 'ru' });
  assert.equal(shown.pop()[1].image, noticeContent('aircraft', lost).picture);
  assert.ok(noticeContent('aircraft', lost).picture.endsWith('/cancelled.jpg'));
  assert.deepEqual(
    readdirSync('assets/notices').sort(),
    Object.keys(kinds)
      .map((kind) => kind + '.jpg')
      .sort(),
  );
  for (const file of readdirSync('assets/notices'))
    assert.ok(statSync('assets/notices/' + file).size < 300_000, file + ' is light for a phone');
  // DA-FR-310: suppress only owner purchase messages, including queued messages
  // and a sale confirmed between disable and re-enable.
  const { readPurchasePolicy } = await import('../telegram-notifier/flight-notices.js');
  const policy = await readPurchasePolicy('token', async () =>
    Response.json({
      fields: {
        ownerPurchaseNotices: { booleanValue: false },
        ownerPurchaseNoticesSince: { integerValue: '0' },
      },
    }),
  );
  assert.deepEqual(policy, { enabled: false, since: 0 });
  assert.deepEqual(
    await readPurchasePolicy('token', async () => new Response(null, { status: 404 })),
    { enabled: true, since: 0 },
  );
  assert.deepEqual(
    await readPurchasePolicy('token', async () => new Response(null, { status: 503 })),
    { enabled: null, since: 0 },
  );
  const tables = ['browser_delivery', 'telegram_delivery', 'email_delivery'];
  // Queue a purchase before disabling; it has not yet been delivered by any channel.
  buy('marco', 'b-pending', { confirmedAt: now + 120_000 });
  await scanFlight(db, 'token', firestore, now + 180_000);
  for (const table of tables)
    assert.ok(queue(table, 'purchase').some((row) => row.request_id === 'b-pending'));
  buy('marco', 'b-off', { confirmedAt: now + 240_000 });
  await scanFlight(db, 'token', firestore, now + 300_000, policy);
  for (const table of tables) {
    assert.equal(queue(table, 'purchase').length, 0, 'pending owner purchase removed');
    assert.ok(
      queue(table, 'ticket').some((row) => row.request_id === 'b-off'),
      'passenger receipt still queued',
    );
  }
  buy('marco', 'b-between', { confirmedAt: now + 310_000 });
  buy('marco', 'b-on', { confirmedAt: now + 410_000 });
  await scanFlight(db, 'token', firestore, now + 420_000, { enabled: true, since: now + 400_000 });
  for (const table of tables) {
    assert.deepEqual(
      queue(table, 'purchase').map((row) => row.request_id),
      ['b-on'],
    );
    assert.ok(queue(table, 'ticket').some((row) => row.request_id === 'b-between'));
  }
  buy('marco', 'b-unknown', { confirmedAt: now + 390_000 });
  await scanFlight(db, 'token', firestore, now + 450_000, { enabled: null, since: 0 });
  assert.deepEqual(
    queue('telegram_delivery', 'purchase').map((row) => row.request_id),
    ['b-on'],
    'unknown setting does not enqueue a purchase or delete a previously pending one',
  );
  assert.ok(queue('telegram_delivery', 'ticket').some((row) => row.request_id === 'b-unknown'));
  console.log('PASS: the owner hears of every ticket; every notice has its picture');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
