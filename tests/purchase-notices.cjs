const assert = require('node:assert/strict');
const { readFileSync, readdirSync, statSync } = require('node:fs');
const vm = require('node:vm');
const { memoryD1 } = require('./helpers/memory-d1.cjs');

// DA-FR-310, 311 / TCS-NOT-16, 17: one owner summary before departure; every notice has its picture.
async function main() {
  const { scanFlight } = await import('../telegram-notifier/flight-notices.js');
  const { withReadMetrics } = await import('../telegram-notifier/read-metrics.js');
  const { runBrowserPush } = await import('../telegram-notifier/browser-push.js');
  const { runPassengerTelegram } = await import('../telegram-notifier/passenger-telegram.js');
  const { letter } = await import('../telegram-notifier/email.js');
  const { noticeContent } = await import('../telegram-notifier/notice-text.js');
  const { db, sqlite } = await memoryD1();
  const HOUR = 3600_000;
  const now = Date.now();
  const planned = 'aaaaaaaa-2222-3333-4444-555555555555';

  const wrap = (value) =>
    typeof value === 'number'
      ? { integerValue: String(value) }
      : typeof value === 'boolean'
        ? { booleanValue: value }
        : { stringValue: value };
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
  let live = null;
  const firestore = async (url, options) => {
    const { pathname } = new URL(url);
    if (pathname.endsWith('/flightSchedule/current')) return Response.json({ fields: schedule });
    if (pathname.endsWith('/liveFlight/current') && live)
      return Response.json({ fields: fields(live) });
    if (pathname.endsWith(':runQuery')) {
      const { from, where } = JSON.parse(options.body).structuredQuery;
      const list = where?.fieldFilter?.value.arrayValue?.values;
      if (from[0].collectionId !== 'reservationBookings' || !list) return Response.json([]);
      asked.push(list.map(({ stringValue }) => stringValue));
      return Response.json(
        [...tickets.values()]
          .filter(({ flight }) => list.some(({ stringValue }) => stringValue === flight))
          .map(({ uid, reference, flight, cancelled = false }) => ({
            document: {
              name: 'x/reservationBookings/' + reference,
              fields: fields({ uid, flight, cancelled }),
            },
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
  buy('marco', 'b-cancelled', { cancelled: true, status: 'cancelled' });
  const readLogs = [];
  const measuredScan = (at) =>
    withReadMetrics(
      'notification_scan',
      (tracked) => scanFlight(db, 'token', tracked, at),
      firestore,
      (log) => readLogs.push(JSON.parse(log)),
    );
  await measuredScan(now);
  await measuredScan(now + 300_000);
  assert.equal(
    readLogs[0].byCategory.bookings.returnedDocuments,
    3,
    'cancelled row counts before filtering',
  );
  assert.equal(readLogs[0].byCategory.passenger_ticket.returnedDocuments, 2);
  assert.equal(readLogs[1].byCategory.bookings.returnedDocuments, 3);
  assert.equal(
    readLogs[1].byCategory.passenger_ticket,
    undefined,
    'sent receipt skips repeat ticket read',
  );
  assert.equal(readLogs[0].byCategory.booking_changes.emptyQueries, 1);
  assert.equal(readLogs[0].byCategory.live_flight.missingDocuments, 1);
  assert.doesNotMatch(JSON.stringify(readLogs), /Marco|Rossi|b-cancelled/);
  assert.deepEqual(asked[0], [planned], 'a draft sells nothing');
  const tables = ['browser_delivery', 'telegram_delivery', 'email_delivery'];
  for (const table of tables)
    assert.equal(queue(table, 'purchase').length, 0, 'no per-purchase notices');
  const departure = now + 48 * HOUR;
  const before = departure - 30 * 60_000;
  await scanFlight(db, 'token', firestore, before - 1);
  for (const table of tables)
    assert.equal(queue(table, 'purchase').length, 0, 'not earlier than 30 minutes');
  await scanFlight(db, 'token', firestore, before);
  await scanFlight(db, 'token', firestore, before + 300_000);
  for (const [table, address, owner] of [
    ['browser_delivery', 'token', 'tok-owner'],
    ['telegram_delivery', 'uid', '@owner'],
    ['email_delivery', 'uid', 'den'],
  ])
    assert.deepEqual(
      queue(table, 'purchase').map((row) => [row[address], row.request_id]),
      [[owner, planned]],
      `${table}: once per flight, only the owner`,
    );
  // DA-FR-149: the passenger does not wait until the flight is on.
  assert.deepEqual(
    queue('email_delivery', 'ticket').map(({ uid }) => uid),
    ['marco'],
  );

  const [{ detail }] = queue('email_delivery', 'purchase');
  const [{ detail: ticketDetail }] = queue('email_delivery', 'ticket');
  const summary = JSON.parse(detail);
  assert.deepEqual(summary, {
    summary: true,
    departure: 'LIRF',
    arrival: 'UUEE',
    callsign: '',
    departsAt: departure,
    sold: 2,
    generatedAt: before,
  });
  for (const [language, title, sold] of [
    ['ru', 'Сводка билетов: LIRF → UUEE', 'Куплено билетов: 2'],
    ['en', 'Ticket summary: LIRF → UUEE', 'Tickets bought: 2'],
    ['it', 'Riepilogo biglietti: LIRF → UUEE', 'Biglietti acquistati: 2'],
  ]) {
    const mail = letter('purchase', detail, language);
    assert.equal(mail.subject, title);
    for (const part of [sold, '/admin/', 'UTC']) assert.ok(mail.textContent.includes(part), part);
    assert.doesNotMatch(mail.textContent + mail.htmlContent, /Marco|Rossi|14C/);
  }
  // The owner summary alone is Rome-first, including the UTC day when
  // midnight or New Year differs. IANA Europe/Rome applies DST at the instant.
  const summaryCases = [
    [
      '2027-01-01T18:00:00Z',
      {
        ru: '1 января 2027 г. в 19:00 (18:00 UTC)',
        en: 'January 1, 2027 at 19:00 (18:00 UTC)',
        it: '1 gennaio 2027 alle ore 19:00 (18:00 UTC)',
      },
    ],
    [
      '2027-07-01T18:00:00Z',
      {
        ru: '1 июля 2027 г. в 20:00 (18:00 UTC)',
        en: 'July 1, 2027 at 20:00 (18:00 UTC)',
        it: '1 luglio 2027 alle ore 20:00 (18:00 UTC)',
      },
    ],
    [
      '2027-01-01T23:30:00Z',
      {
        ru: '2 января 2027 г. в 00:30 (1 января 2027 г. в 23:30 UTC)',
        en: 'January 2, 2027 at 00:30 (January 1, 2027 at 23:30 UTC)',
        it: '2 gennaio 2027 alle ore 00:30 (1 gennaio 2027 alle ore 23:30 UTC)',
      },
    ],
    [
      '2027-07-01T22:30:00Z',
      {
        ru: '2 июля 2027 г. в 00:30 (1 июля 2027 г. в 22:30 UTC)',
        en: 'July 2, 2027 at 00:30 (July 1, 2027 at 22:30 UTC)',
        it: '2 luglio 2027 alle ore 00:30 (1 luglio 2027 alle ore 22:30 UTC)',
      },
    ],
    [
      '2026-12-31T23:30:00Z',
      {
        ru: '1 января 2027 г. в 00:30 (31 декабря 2026 г. в 23:30 UTC)',
        en: 'January 1, 2027 at 00:30 (December 31, 2026 at 23:30 UTC)',
        it: '1 gennaio 2027 alle ore 00:30 (31 dicembre 2026 alle ore 23:30 UTC)',
      },
    ],
  ];
  for (const [iso, expected] of summaryCases) {
    const fixed = JSON.stringify({ ...summary, departsAt: Date.parse(iso) });
    for (const [lang, time] of Object.entries(expected)) {
      const content = noticeContent('purchase', fixed, lang);
      assert.ok(content.body.includes(time), content.body);
      assert.ok(letter('purchase', fixed, lang).textContent.includes(time));
      assert.equal(content.url, 'https://denis7kom.github.io/denis-aviation/admin/');
      assert.equal(content.pass, undefined);
    }
  }
  // Fall back repeats the local hour, but the UTC timestamp disambiguates it.
  for (const [iso, utc] of [
    ['2027-10-31T00:30:00Z', '00:30'],
    ['2027-10-31T01:30:00Z', '01:30'],
  ]) {
    const fixed = JSON.stringify({ ...summary, departsAt: Date.parse(iso) });
    assert.ok(
      noticeContent('purchase', fixed, 'ru').body.includes(
        `31 октября 2027 г. в 02:30 (${utc} UTC)`,
      ),
    );
  }
  const ordinary = JSON.stringify({
    ...JSON.parse(ticketDetail),
    summary: false,
    sold: 2,
    departsAt: Date.parse('2027-01-01T18:00:00Z'),
  });
  assert.match(
    noticeContent('purchase', ordinary, 'ru').body,
    /Вылет: 1 января 2027 г. в 18:00 UTC\./,
  );
  assert.doesNotMatch(noticeContent('purchase', ordinary, 'ru').body, /19:00/);
  assert.equal(letter('ticket', ticketDetail, 'ru').subject, 'Ваш билет на рейс LIRF → UUEE');

  // Telegram: owner receives only the aggregate, passenger keeps the receipt.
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
  assert.ok(owner.caption.includes('Куплено билетов: 2') && owner.photo.endsWith('/purchase.jpg'));
  assert.ok(owner.caption.includes(noticeContent('purchase', detail, 'ru').body));
  assert.doesNotMatch(owner.caption, /Marco|Rossi|14C/);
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
  assert.equal(title, 'Denis Aviation · Сводка билетов');
  assert.ok(
    options.body.includes('LIRF → UUEE') &&
      options.body.includes('Куплено билетов: 2') &&
      options.body.includes('UTC'),
  );
  assert.doesNotMatch(options.body, /14C|Marco/);
  show({ ...data, detail: JSON.stringify({ ...JSON.parse(data.detail), sold: 0 }) });
  assert.ok(shown.pop()[1].body.includes('Куплено билетов: 0'));
  assert.equal(options.data.target, './admin/');
  assert.ok(options.image.endsWith('/assets/notices/purchase.jpg'));
  // The actual service-worker push event must use the same local/UTC pair as
  // Telegram/email in all three languages, not a second UTC-only formatter.
  for (const [iso, expected] of summaryCases)
    for (const [language, time] of Object.entries(expected)) {
      show({
        ...data,
        language,
        detail: JSON.stringify({ ...summary, departsAt: Date.parse(iso) }),
      });
      const [, notification] = shown.pop();
      assert.ok(notification.body.includes(time), notification.body);
      assert.equal(notification.data.target, './admin/');
      assert.ok(notification.image.endsWith('/assets/notices/purchase.jpg'));
    }
  for (const [iso, utc] of [
    ['2027-10-31T00:30:00Z', '00:30'],
    ['2027-10-31T01:30:00Z', '01:30'],
  ]) {
    show({
      ...data,
      language: 'ru',
      detail: JSON.stringify({ ...summary, departsAt: Date.parse(iso) }),
    });
    assert.ok(shown.pop()[1].body.includes(`31 октября 2027 г. в 02:30 (${utc} UTC)`));
  }
  show({ ...data, language: 'ru', detail: ordinary });
  const [, individual] = shown.pop();
  assert.ok(individual.body.includes('14C'));
  assert.doesNotMatch(individual.body, /19:00|18:00 UTC/);
  show({ ...data, kind: 'ticket', language: 'ru', detail: ticketDetail });
  const [, receipt] = shown.pop();
  assert.ok(receipt.body.includes('14C'));
  assert.equal(receipt.data.target, './account/#tickets');
  assert.doesNotMatch(receipt.body, /UTC/);

  // TCS-NOT-17: each kind has a picture of its own, and the push shows the same one.
  const common = { departure: 'LIRF', arrival: 'UUEE', callsign: 'KLM71', departsAt: now };
  const seat = { seat: '14C', cabin: 'economy', passenger: 'M', reference: 'b-1' };
  const change = { ...common, ...seat, from: 'A320', to: 'A321', beforeSeat: '1A' };
  const kinds = {
    ticket: ticketDetail,
    purchase: detail,
    registration: JSON.stringify({ ...common, gate: 'B4' }),
    gate: 'departure|KLM71|B14|B12',
    aircraft: JSON.stringify({ ...change, beforeCabin: 'economy' }),
    time: JSON.stringify({ ...common, ...seat, aircraft: 'A320', movedFrom: now - HOUR }),
    cancelled: JSON.stringify({ ...common, ...seat, reason: 'flight' }),
    sale: JSON.stringify({ flights: [{ ...common, id: 'f', aircraft: 'A320' }], more: 0 }),
    'skyclub-gift': JSON.stringify({ amount: 50 }),
    'skyclub-debit': JSON.stringify({ amount: 20 }),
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
  // Clear delivered owner queues, then exercise the preference with a new due flight.
  for (const table of tables) sqlite.prepare(`DELETE FROM ${table} WHERE kind = 'purchase'`).run();
  const second = 'bbbbbbbb-2222-3333-4444-555555555555';
  const empty = 'cccccccc-2222-3333-4444-555555555555';
  const filed = 'dddddddd-2222-3333-4444-555555555555';
  schedule.flights.arrayValue.values.push(scheduled(second, 'published', 0.4));
  buy('marco', 'b-replaced', {
    flight: second,
    confirmedAt: now + 100_000,
    cancelled: true,
    status: 'cancelled',
  });
  buy('marco', 'b-pending', { flight: second, confirmedAt: now + 120_000, replaces: 'b-replaced' });
  await scanFlight(db, 'token', firestore, now + 180_000);
  for (const table of tables) {
    const row = queue(table, 'purchase').find((row) => row.request_id === second);
    assert.equal(
      JSON.parse(row.detail).sold,
      1,
      'a reissued seat counts once, cancelled original is excluded',
    );
    assert.ok(
      !queue(table, 'ticket').some((row) => row.request_id === 'b-pending'),
      'replacement notification is not a new receipt',
    );
  }
  buy('marco', 'b-off', { flight: second, confirmedAt: now + 240_000 });
  await scanFlight(db, 'token', firestore, now + 300_000, policy);
  for (const table of tables) {
    assert.equal(queue(table, 'purchase').length, 0, 'pending owner summary removed');
    assert.ok(
      queue(table, 'ticket').some((row) => row.request_id === 'b-off'),
      'passenger receipt still queued',
    );
  }
  // Old individual purchase queue from a prior deployment: purge even when enabled.
  sqlite
    .prepare(
      "INSERT INTO telegram_delivery(uid,request_id,kind,detail) VALUES ('@owner','legacy','purchase','{}')",
    )
    .run();
  schedule.flights.arrayValue.values.push(scheduled(empty, 'published', 0.45));
  await scanFlight(db, 'token', firestore, now + 420_000, { enabled: true, since: now + 400_000 });
  for (const table of tables) {
    const rows = queue(table, 'purchase');
    assert.deepEqual(
      rows.map((row) => row.request_id),
      [empty],
      'zero-count summary, no replay of second or legacy message',
    );
    assert.equal(JSON.parse(rows[0].detail).sold, 0);
  }
  // A change of departure after a summary never creates a second notice for its ID.
  schedule.flights.arrayValue.values = schedule.flights.arrayValue.values.map((row) =>
    row.mapValue.fields.id.stringValue === empty ? scheduled(empty, 'published', 0.5) : row,
  );
  await scanFlight(db, 'token', firestore, now + 450_000, { enabled: true, since: now + 400_000 });
  assert.equal(queue('telegram_delivery', 'purchase').length, 1);
  live = {
    id: filed,
    status: 'planned',
    phase: 'unknown',
    departure: 'LIRF',
    arrival: 'UUEE',
    callsign: 'SIM1',
    aircraft: 'A320',
    departsAt: now + 1500_000,
    telemetryTime: now + 450_000,
  };
  buy('marco', 'b-filed', { flight: filed, confirmedAt: now + 450_000, departsAt: now + 1500_000 });
  await scanFlight(db, 'token', firestore, now + 450_000, { enabled: null, since: 0 });
  assert.deepEqual(
    queue('telegram_delivery', 'purchase').map((row) => row.request_id),
    [empty],
    'unknown setting neither enqueues nor removes valid pending summary',
  );
  assert.ok(queue('telegram_delivery', 'ticket').some((row) => row.request_id === 'b-filed'));
  await scanFlight(db, 'token', firestore, now + 500_000, { enabled: true, since: now + 400_000 });
  assert.equal(
    JSON.parse(
      queue('telegram_delivery', 'purchase').find((row) => row.request_id === filed).detail,
    ).sold,
    1,
  );
  await scanFlight(db, 'token', firestore, now + 1800_000, { enabled: true, since: now + 400_000 });
  assert.equal(
    queue('telegram_delivery', 'purchase').length,
    0,
    'expired summaries are not sent late',
  );
  console.log(
    'PASS: one pre-departure owner ticket summary; passenger receipts and channel images preserved',
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
