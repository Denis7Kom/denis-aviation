const assert = require('node:assert/strict');
const { memoryD1 } = require('./helpers/memory-d1.cjs');

async function main() {
  const { BASE, runBrowserPush } = await import('../telegram-notifier/browser-push.js');
  const { withReadMetrics } = await import('../telegram-notifier/read-metrics.js');
  const { db, sqlite } = await memoryD1();
  const now = Date.now();
  const flight = 'aaaaaaaa-1111-2222-3333-444444444444';
  const base = BASE + '/flightRequests/';
  const originalCursor = base + 'old-page';
  const start = new Date(now - 60_000).toISOString();
  sqlite
    .prepare('UPDATE browser_scan SET after_name = ?, started_at = ?')
    .run(originalCursor, start);
  sqlite
    .prepare('INSERT INTO browser_request_state VALUES (?, ?, ?, ?)')
    .run('request', 'new', start, '');
  const rawPrepare = db.prepare;
  let queueReads = 0;
  db.prepare = (sql) => {
    if (sql.includes('SELECT browser_delivery.*, browser_devices.language')) queueReads++;
    return rawPrepare(sql);
  };

  const fields = (data) =>
    Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        typeof value === 'number'
          ? { integerValue: String(value) }
          : typeof value === 'boolean'
            ? { booleanValue: value }
            : { stringValue: value },
      ]),
    );
  const request = (id, owner) => ({
    document: {
      name: base + id,
      fields: {
        ...fields({ status: 'confirmed', owner }),
        createdAt: { timestampValue: start },
      },
    },
  });
  const doc = request('request', 'passenger');
  const page = [
    doc,
    request('scan-a', 'other'),
    request('scan-b', 'other'),
    request('scan-c', 'other'),
  ];
  let tickets = ['first'];
  const asked = [];
  const firestore = async (url, options) => {
    const { pathname, hostname } = new URL(url);
    assert.equal(hostname, 'firestore.googleapis.com', 'no live sender or unexpected call');
    if (pathname.endsWith(':runQuery')) {
      const q = JSON.parse(options.body).structuredQuery;
      const collection = q.from[0].collectionId;
      asked.push({ collection, query: q });
      if (collection === 'flightRequests')
        return Response.json(q.orderBy[0].field.fieldPath === 'createdAt' ? [doc] : page);
      if (collection === 'messages' || q.where?.compositeFilter) return Response.json([]);
      assert.equal(collection, 'reservationBookings');
      return Response.json(
        tickets.map((reference) => ({
          document: {
            name: BASE + '/reservationBookings/' + reference,
            fields: fields({ uid: 'passenger', flight }),
          },
        })),
      );
    }
    asked.push({ path: pathname });
    if (pathname.endsWith('/bookingSettings/current'))
      return Response.json({ fields: fields({ ownerPurchaseNotices: true }) });
    if (pathname.endsWith('/flightSchedule/current'))
      return Response.json({
        fields: {
          updatedAt: { integerValue: String(now) },
          flights: {
            arrayValue: {
              values: [
                {
                  mapValue: {
                    fields: fields({
                      id: flight,
                      status: 'published',
                      departure: 'LIRF',
                      arrival: 'LIMC',
                      aircraft: 'B739',
                      departsAt: now + 25 * 60_000,
                    }),
                  },
                },
              ],
            },
          },
        },
      });
    if (pathname.endsWith('/liveFlight/current')) return new Response(null, { status: 404 });
    const reference = pathname.split('/tickets/')[1];
    assert(tickets.includes(reference), 'only the existing passenger ticket is requested');
    return Response.json({
      fields: fields({
        reference,
        callsign: 'SIM1',
        departure: 'LIRF',
        arrival: 'LIMC',
        aircraft: 'B739',
        seat: '12A',
        cabin: 'economy',
        passenger: 'Synthetic Passenger',
        confirmedAt: now,
        departsAt: now + 25 * 60_000,
      }),
    });
  };

  const env = {
    DB: db,
    TELEGRAM_BOT_TOKEN: 'synthetic-token',
    TELEGRAM_CHAT_ID: 'owner-chat',
    GOOGLE_SERVICE_ACCOUNT: 'unused',
    FCM_VAPID_PUBLIC_KEY: 'test-key',
  };
  const metrics = [];
  const run = () =>
    withReadMetrics(
      'notification_scan',
      (tracked) => runBrowserPush(env, async () => 'oauth', tracked),
      firestore,
      (log) => metrics.push(JSON.parse(log)),
    );
  const state = () => sqlite.prepare('SELECT * FROM browser_scan WHERE id = 1').get();
  const queue = (kind) =>
    sqlite.prepare('SELECT * FROM telegram_delivery WHERE kind = ? ORDER BY id').all(kind);
  const marker = (id) => sqlite.prepare('SELECT id FROM sent_notices WHERE id = ?').get(id);

  // The owner chat is configured, but no browser, Telegram or email subscriber exists.
  assert.equal(await run(), true);
  assert(!asked.some(({ collection }) => ['flightRequests', 'messages'].includes(collection)));
  assert.equal(metrics[0].byCategory.request_recent, undefined);
  assert.equal(metrics[0].byCategory.request_page, undefined);
  assert.equal(metrics[0].byCategory.request_messages, undefined);
  assert.equal(metrics[0].byCategory.booking_settings.attempts, 1);
  assert.equal(metrics[0].byCategory.bookings.returnedDocuments, 1);
  assert.equal(state().after_name, originalCursor);
  assert.equal(state().started_at, start);
  assert.equal(state().lock_until, 0);
  assert.equal(sqlite.prepare('SELECT status FROM browser_request_state').get().status, 'new');
  assert.equal(queueReads, 1, 'existing queue delivery phase still runs');
  assert.equal(queue('purchase').length, 1);
  assert.equal(JSON.parse(queue('purchase')[0].detail).sold, 1);
  assert.equal(queue('purchase')[0].uid, '@owner');
  assert.equal(queue('ticket').length, 0, 'there is no passenger channel yet');
  assert(marker('ticket:first'), 'the existing receipt marker is still processed');

  // A passenger subscribes later: rotation resumes from exactly the preserved cursor.
  sqlite.prepare('INSERT INTO telegram_links VALUES (?, ?, ?)').run('passenger', '200', start);
  tickets = ['first', 'second'];
  asked.length = 0;
  assert.equal(await run(), true);
  const pageRead = asked.find(
    ({ collection, query }) =>
      collection === 'flightRequests' && query.orderBy[0].field.fieldPath === '__name__',
  );
  assert.equal(pageRead.query.startAt.values[0].referenceValue, originalCursor);
  assert.equal(state().after_name, page.at(-1).document.name);
  assert.equal(state().lock_until, 0);
  assert.equal(metrics[1].byCategory.request_recent.attempts, 1);
  assert.equal(metrics[1].byCategory.request_page.returnedDocuments, 4);
  assert.equal(
    metrics[1].byCategory.request_messages.attempts,
    1,
    'duplicate recent/page request is checked once',
  );
  assert.equal(queue('status').length, 1);
  assert.equal(queue('status')[0].uid, 'passenger');
  assert.equal(queue('ticket').length, 1, 'new receipt still goes immediately to the subscriber');
  assert.equal(queue('ticket')[0].request_id, 'second');
  assert.equal(queue('purchase').length, 1, 'owner summary remains once per flight');
  assert.equal(queueReads, 2);
  assert(marker('ticket:second'));
  console.log(
    'PASS: owner-only request scan skip, preserved rotation, resumed subscriber and flight notices',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
