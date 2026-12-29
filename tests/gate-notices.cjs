const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

// DA-FR-137, DA-FR-138 / TCS-NOT-01, TCS-NOT-07: a gate change reaches only confirmed passengers of the
// current flight, once per channel, with the new and the previous gate; first sight, replay and
// an unchanged gate send nothing.
async function main() {
  const { scanGates, gatesOf } = await import('../telegram-notifier/gate-notices.js');
  const { ensureTelegramTables, noticeText } =
    await import('../telegram-notifier/passenger-telegram.js');
  const { ensureEmailTables } = await import('../telegram-notifier/email.js');
  const { ensureGateTables } = await import('../telegram-notifier/gate-notices.js');
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('telegram-notifier/browser-push.sql', 'utf8'));
  const db = {
    prepare(sql) {
      return this.wrap(sql, []);
    },
    wrap(sql, values) {
      return {
        bind: (...args) => db.wrap(sql, args),
        first: async () => sqlite.prepare(sql).get(...values) ?? null,
        all: async () => ({ results: sqlite.prepare(sql).all(...values) }),
        run: async () => ({ meta: sqlite.prepare(sql).run(...values) }),
      };
    },
    async batch(statements) {
      for (const statement of statements) await statement.run();
    },
  };
  await ensureTelegramTables(db);
  await ensureEmailTables(db);
  await ensureGateTables(db);
  await ensureGateTables(db);
  const flightId = '11111111-2222-3333-4444-555555555555';
  const flight = {
    fields: {
      id: { stringValue: flightId },
      callsign: { stringValue: 'IBE6251' },
      departure: { stringValue: 'LEMD' },
      arrival: { stringValue: 'LEBL' },
    },
  };
  let gates = {
    fields: {
      departureAirport: { stringValue: 'LEMD' },
      arrivalAirport: { stringValue: 'LEBL' },
      departureGate: { stringValue: 'B12' },
      plannedArrivalGate: { stringValue: '' },
      actualArrivalGate: { stringValue: '' },
    },
  };
  const booking = (uid, ref) => ({
    document: { name: `x/reservationBookings/${ref}`, fields: { uid: { stringValue: uid } } },
  });
  const tickets = new Set(['anna/t1', 'ben/t2']); // cancelled passenger has no ticket document
  const fetcher = async (url, options = {}) => {
    if (url.includes('/liveFlightGates/')) return Response.json(gates);
    if (url.endsWith(':runQuery')) {
      assert.equal(
        JSON.parse(options.body).structuredQuery.where.fieldFilter.value.stringValue,
        flightId,
      );
      return Response.json([booking('anna', 't1'), booking('ben', 't2'), booking('cara', 't3')]);
    }
    const match = /reservationUsers\/([^/]+)\/tickets\/([^/]+)$/.exec(url);
    return match && tickets.has(`${match[1]}/${match[2]}`)
      ? Response.json({ name: 'ticket' })
      : new Response('{}', { status: 404 });
  };
  const now = '2026-12-21T10:00:00Z';
  db.prepare('INSERT INTO browser_devices VALUES (?, ?, 0, ?, ?)')
    .bind('tok-anna', 'anna', 'ru', now)
    .run();
  db.prepare('INSERT INTO browser_devices VALUES (?, ?, 0, ?, ?)')
    .bind('tok-cara', 'cara', 'ru', now)
    .run();
  db.prepare('INSERT INTO telegram_links VALUES (?, ?, ?)').bind('anna', '100', now).run();
  db.prepare('INSERT INTO telegram_links VALUES (?, ?, ?)').bind('ben', '200', now).run();
  const rows = (sql) =>
    sqlite
      .prepare(sql)
      .all()
      .map((row) => ({ ...row }));
  const queued = () => ({
    push: rows('SELECT token, kind, detail FROM browser_delivery ORDER BY id'),
    telegram: rows('SELECT uid, kind, detail FROM telegram_delivery ORDER BY id'),
  });

  await scanGates(db, 'token', fetcher, flight);
  assert.deepEqual(queued(), { push: [], telegram: [] }, 'first sight only records the gates');
  await scanGates(db, 'token', fetcher, flight);
  assert.deepEqual(queued(), { push: [], telegram: [] }, 'unchanged gate sends nothing');

  gates = { fields: { ...gates.fields, departureGate: { stringValue: 'B14' } } };
  await scanGates(db, 'token', fetcher, flight);
  assert.deepEqual(queued(), {
    push: [{ token: 'tok-anna', kind: 'gate', detail: 'departure|IBE6251|B14|B12' }],
    telegram: [
      { uid: 'anna', kind: 'gate', detail: 'departure|IBE6251|B14|B12' },
      { uid: 'ben', kind: 'gate', detail: 'departure|IBE6251|B14|B12' },
    ],
  });
  await scanGates(db, 'token', fetcher, flight);
  assert.equal(queued().telegram.length, 2, 'replay of the same change sends nothing');
  assert.match(
    noticeText('gate', 'departure|IBE6251|B14|B12'),
    /<s>B12<\/s> → <b>B14<\/b>\n\nРейс IBE6251: гейт вылета B14 \(был B12\)$/,
  );
  assert.match(
    noticeText('gate', 'arrival|IBE6251|A4|'),
    /<b>A4<\/b>\n\nРейс IBE6251: гейт прилёта A4$/,
  );

  gates = { fields: { ...gates.fields, plannedArrivalGate: { stringValue: 'A4' } } };
  await scanGates(db, 'token', fetcher, flight);
  assert.equal(queued().telegram.at(-1).detail, 'arrival|IBE6251|A4|');
  assert.equal(queued().telegram.length, 3 + 1, 'arrival gate is a separate notice');
  // A gate row for another airport is ignored; the collector value is the fallback.
  assert.deepEqual(
    gatesOf(
      { fields: { ...flight.fields, autoArrivalGate: { stringValue: 'C1' } } },
      { fields: { ...gates.fields, arrivalAirport: { stringValue: 'LEVC' } } },
    ),
    { departure: 'B14', arrival: 'C1' },
  );
  // A new flight is a new baseline, not a change.
  flight.fields.id = { stringValue: '99999999-2222-3333-4444-555555555555' };
  const before = queued().telegram.length;
  await scanGates(db, 'token', fetcher, flight);
  assert.equal(queued().telegram.length, before);
  console.log(
    'PASS: gate change reaches confirmed passengers once per channel; baseline and replay send nothing',
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
