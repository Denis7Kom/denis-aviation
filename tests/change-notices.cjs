const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { memoryD1 } = require('./helpers/memory-d1.cjs');

// DA-FR-197 to 199 / TCS-PRE-08, 09, 10: official notices of a changed flight in every channel.
async function main() {
  const { scanFlight } = await import('../telegram-notifier/flight-notices.js');
  const { letter } = await import('../telegram-notifier/email.js');
  const { noticeText } = await import('../telegram-notifier/passenger-telegram.js');
  const { runBrowserPush } = await import('../telegram-notifier/browser-push.js');
  const { db, sqlite } = await memoryD1();
  const now = Date.parse('2027-01-08T10:00:00Z');
  const departsAt = Date.parse('2027-01-10T14:00:00Z');
  const documents = new Map();
  const fields = (data) =>
    Object.fromEntries(
      Object.entries(data).map(([key, item]) => [
        key,
        typeof item === 'number'
          ? { integerValue: String(item) }
          : typeof item === 'boolean'
            ? { booleanValue: item }
            : { stringValue: item },
      ]),
    );
  const root = 'projects/denis-komarov---aviation/databases/(default)/documents/';
  // The part of Firestore that the notifier reads.
  const firestore = async (url, options) => {
    const { pathname } = new URL(url);
    if (!pathname.endsWith(':runQuery')) {
      const found = documents.get(decodeURIComponent(pathname).split('/documents/')[1]);
      return found ? Response.json({ fields: fields(found) }) : new Response('{}', { status: 404 });
    }
    const { from, where, startAt, limit } = JSON.parse(options.body).structuredQuery;
    const rows = [...documents]
      .filter(([path]) => path.split('/')[0] === from[0].collectionId)
      .map(([path, data]) => ({ name: root + path, data }));
    const order = (a, b) =>
      a.data.changedAt - b.data.changedAt || (a.name > b.name) - (a.name < b.name);
    const [low, high] = (where.compositeFilter?.filters ?? []).map(({ fieldFilter }) =>
      Number(fieldFilter.value.integerValue),
    );
    const after = startAt && {
      name: startAt.values[1].referenceValue,
      data: { changedAt: Number(startAt.values[0].integerValue) },
    };
    const found = where.compositeFilter
      ? rows
          .filter(({ data }) => data.changedAt >= low && data.changedAt <= high)
          .filter((row) => !after || order(row, after) > 0)
          .sort(order)
          .slice(0, limit)
      : rows.filter(({ data }) =>
          (where.fieldFilter.value.arrayValue?.values ?? [where.fieldFilter.value]).some(
            ({ stringValue }) => stringValue === data.flight,
          ),
        );
    return Response.json(
      found.map(({ name, data }) => ({ document: { name, fields: fields(data) } })),
    );
  };
  const common = { departure: 'LIRN', arrival: 'EGLL', departsAt, callsign: '', id: 'flight' };
  const ticket = (uid, reference, data) =>
    documents.set(`reservationUsers/${uid}/tickets/${reference}`, {
      ...common,
      ...{ reference, passenger: uid + ' Rossi', status: 'confirmed', confirmedAt: 1 },
      ...data,
    });
  const cancel = (uid, reference, changedAt, data) => {
    ticket(uid, reference, { ...data, status: 'cancelled' });
    documents.set('reservationBookings/' + reference, {
      ...{ uid, flight: 'flight', cancelled: true, changedAt },
    });
  };
  const queue = (table) =>
    sqlite
      .prepare(`SELECT * FROM ${table} WHERE kind = 'aircraft' ORDER BY id`)
      .all()
      .map(({ detail }) => JSON.parse(detail));
  sqlite.prepare("INSERT INTO email_links VALUES ('marco', 'm@example.com', 'ru', 'x')").run();
  sqlite.prepare("INSERT INTO email_links VALUES ('lena', 'l@example.com', 'en', 'x')").run();
  sqlite.prepare("INSERT INTO telegram_links VALUES ('marco', '200', 'x')").run();
  sqlite.prepare("INSERT INTO browser_devices VALUES ('tok', 'marco', 0, 'ru', 'x')").run();

  // Marco: 2A Business on the A321, then 2A Economy on the A320.
  cancel('marco', 'b-old', now, {
    ...{ aircraft: 'A321', seat: '2A', cabin: 'business', replacedBy: 'b-new' },
  });
  ticket('marco', 'b-new', {
    ...{ aircraft: 'A320', seat: '2A', cabin: 'economy', replaces: 'b-old' },
  });
  await scanFlight(db, 'token', firestore, now + 30_000);
  assert.equal(queue('email_delivery').length, 0, 'the write may still be going on');
  await scanFlight(db, 'token', firestore, now + 60_000);
  await scanFlight(db, 'token', firestore, now + 360_000);
  for (const table of ['email_delivery', 'telegram_delivery', 'browser_delivery'])
    assert.equal(queue(table).length, 1, table);
  const [change] = queue('email_delivery');
  const mail = letter('aircraft', JSON.stringify(change), 'ru');
  assert.equal(mail.subject, 'Замена воздушного судна на рейсе LIRN → EGLL');
  for (const value of [
    ...['10 января 2027', '14:00 UTC', 'Airbus A321 на Airbus A320', 'без доплаты'],
    ...['Новое место: 2A (Эконом), ранее 2A (Бизнес)', 'Приносим извинения', 'marco Rossi'],
  ])
    assert.ok(mail.textContent.includes(value), value);
  const chat = noticeText('aircraft', JSON.stringify(change));
  assert.ok(chat.includes('2A (Эконом)') && !chat.includes('Rossi'), 'no name in Telegram');

  // No seat, a removed account, a cancelled replacement and two changes before one run.
  const later = now + 3_600_000;
  const old = { aircraft: 'A321', seat: '30F', cabin: 'economy' };
  cancel('lena', 'a-lena', later, { ...old, cancelReason: 'seats' });
  documents.set('reservationBookings/b-gone', {
    ...{ uid: 'gone', flight: 'flight', cancelled: true, changedAt: later },
  });
  cancel('marco', 'c-first', later, { ...old, replacedBy: 'd-second' });
  cancel('marco', 'd-second', later + 1000, {
    ...{ aircraft: 'A320', seat: '25A', cabin: 'economy', replacedBy: 'e-third' },
  });
  ticket('marco', 'e-third', { aircraft: 'E190', seat: '24A', cabin: 'economy' });
  for (const minutes of [2, 7, 12, 17])
    await scanFlight(db, 'token', firestore, later + minutes * 60_000);
  const [, first, second, ...more] = queue('email_delivery');
  assert.deepEqual(more, []);
  assert.match(
    letter('aircraft', JSON.stringify(first), 'en').textContent,
    /no seat was left for you, and your ticket has been cancelled/,
  );
  assert.deepEqual([second.from, second.to, second.beforeSeat], ['A320', 'E190', '25A']);
  for (const language of ['ru', 'en', 'it'])
    for (const detail of [change, first])
      assert.doesNotMatch(
        letter('aircraft', JSON.stringify(detail), language).textContent,
        /\b(undefined|null|NaN)\b/,
      );

  // TCS-PRE-09, 10: a new time, then the cancelled flight; a ticket cancelled by the administrator.
  const HOUR = 3_600_000;
  const noticesOf = (kind) =>
    sqlite
      .prepare('SELECT detail FROM email_delivery WHERE kind = ? ORDER BY id')
      .all(kind)
      .map(({ detail }) => detail);
  const run = (time) => scanFlight(db, 'token', firestore, time);
  const place = { aircraft: 'A321', seat: '12A', cabin: 'economy' };
  let time = later + HOUR;
  const before = departsAt - 2 * HOUR;
  ticket('marco', 'g-marco', place);
  const booking = { uid: 'marco', flight: 'flight' };
  documents.set('reservationBookings/g-marco', { ...booking, changedAt: time, movedFrom: before });
  await run(time + 60_000);
  await run(time + 120_000);
  time += HOUR;
  documents.set('reservationBookings/g-marco', {
    ...{ ...booking, changedAt: time, movedFrom: departsAt - HOUR },
  });
  await run(time + 60_000);
  assert.equal(noticesOf('time').length, 2, 'each new time once');
  time += HOUR;
  cancel('marco', 'g-marco', time, { ...place, cancelReason: 'flight' });
  cancel('lena', 'h-lena', time, {
    ...place,
    seat: '2A',
    cabin: 'business',
    cancelReason: 'admin',
  });
  // Cancelled between the change and the run: only the cancellation is told.
  ticket('lena', 'i-lena', { ...place, status: 'cancelled', cancelReason: 'flight' });
  documents.set('reservationBookings/i-lena', {
    ...{ uid: 'lena', flight: 'flight', changedAt: time, movedFrom: before },
  });
  await run(time + 60_000);
  await run(time + 120_000);
  const [moved] = noticesOf('time');
  const [gone, own, ...rest] = noticesOf('cancelled');
  assert.deepEqual(rest, []);
  const texts = {
    moved: letter('time', moved, 'ru'),
    gone: letter('cancelled', gone, 'ru'),
    own: letter('cancelled', own, 'ru'),
  };
  assert.equal(texts.moved.subject, 'Изменение времени вылета рейса LIRN → EGLL');
  assert.match(texts.moved.textContent, /14:00 UTC, ранее 10 января 2027[^,]* 12:00 UTC/);
  assert.match(texts.moved.textContent, /место сохранено: 12A \(Эконом\)[^]*marco Rossi/);
  assert.equal(texts.gone.subject, 'Отмена рейса LIRN → EGLL');
  assert.match(texts.gone.textContent, /отменён\. Ваш билет, место 12A[^]*flights\/#schedule/);
  assert.equal(texts.own.subject, 'Отмена билета на рейс LIRN → EGLL');
  assert.match(texts.own.textContent, /место 2A \(Бизнес\), отменён администрацией/);
  const both = JSON.stringify({ ...change, movedFrom: before });
  for (const language of ['ru', 'en', 'it']) {
    assert.match(letter('aircraft', both, language).textContent, /12:00 UTC/);
    for (const [kind, detail] of [
      ['time', moved],
      ['cancelled', gone],
      ['cancelled', own],
    ])
      assert.doesNotMatch(letter(kind, detail, language).textContent, /\b(undefined|null|NaN)\b/);
  }
  assert.ok(!noticeText('time', moved).includes('Rossi'), 'no name in Telegram');

  // The live flight announces new tickets, but a reissued one was announced already.
  documents.set('liveFlight/current', {
    ...common,
    ...{ id: '11111111-2222-3333-4444-555555555555', status: 'planned', aircraft: 'A320' },
  });
  for (const [uid, reference] of [
    ['marco', 'b-new'],
    ['lena', 'f-lena'],
  ])
    documents.set('reservationBookings/' + reference, {
      ...{ uid, flight: '11111111-2222-3333-4444-555555555555' },
    });
  ticket('lena', 'f-lena', { aircraft: 'A320', seat: '14C', cabin: 'economy' });
  await run(time + HOUR);
  const tickets = sqlite
    .prepare("SELECT uid, detail FROM email_delivery WHERE kind = 'ticket'")
    .all();
  assert.deepEqual(
    tickets.map(({ uid }) => uid),
    ['lena'],
  );
  assert.match(letter('ticket', tickets[0].detail, 'en').textContent, /DATE: Jan 10, 2027/);

  // The push message holds no name, and the page of notices of the browser writes the sentence.
  const pushed = [];
  documents.clear();
  await runBrowserPush(
    { DB: db, FCM_VAPID_PUBLIC_KEY: 'key', GOOGLE_SERVICE_ACCOUNT: '{}' },
    async () => 'token',
    async (url, options) => {
      if (new URL(url).hostname !== 'fcm.googleapis.com')
        return url.endsWith(':runQuery') ? Response.json([]) : firestore(url, options);
      pushed.push(JSON.parse(options.body).message.data);
      return Response.json({});
    },
  );
  const data = pushed.find(({ kind }) => kind === 'aircraft');
  assert.ok(data && !data.detail.includes('Rossi'));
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
  const push = (language, detail, kind = data.kind) =>
    listeners.push({
      data: { json: () => ({ data: { ...data, language, detail, kind } }) },
      waitUntil: () => {},
    });
  push('ru', data.detail);
  push('en', JSON.stringify({ departure: 'LIRN', arrival: 'EGLL' }));
  assert.equal(shown[0][0], 'Denis Aviation · Замена воздушного судна');
  assert.equal(
    shown[0][1].body,
    'LIRN → EGLL: рейс выполнит Airbus A320. Билет переоформлен, место 2A (Эконом), ранее 2A (Бизнес).',
  );
  assert.equal(shown[0][1].data.target, './account/#tickets');
  assert.match(shown[1][1].body, /your ticket has been cancelled/);
  for (const [language, kind, detail, title, body, target] of [
    [
      ...['ru', 'time', moved, 'Изменение времени вылета'],
      ...[/новое время вылета 10 января.* 14:00 UTC, ранее .*12:00 UTC.*12A \(Эконом\)/, 'account'],
    ],
    ['ru', 'cancelled', gone, 'Отмена рейса', /рейс отменён/, 'flights'],
    ['en', 'cancelled', own, 'Ticket cancelled', /by the administration/, 'account'],
    [
      'it',
      'aircraft',
      both,
      'Cambio di aeromobile',
      /Nuovo orario di partenza: .*14:00/,
      'account',
    ],
  ]) {
    push(language, detail, kind);
    const [heading, options] = shown.at(-1);
    assert.equal(heading, 'Denis Aviation · ' + title);
    assert.match(options.body, body);
    assert.ok(options.data.target.startsWith(`./${target}/#`));
  }
  console.log('PASS: official notices of a changed or cancelled flight in every channel, once');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
