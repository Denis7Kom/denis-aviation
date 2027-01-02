const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
(async () => {
  const { deliveryBatch, readNotificationStats, recordScan } =
    await import('../telegram-notifier/notification-stats.js');
  const sqlite = new DatabaseSync(':memory:');
  let writes = 0;
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values),
    run: async () => {
      writes++;
      return { meta: sqlite.prepare(sql).run(...args) };
    },
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  });
  const db = { prepare: statement };
  const day = Date.parse('2027-01-02T00:00:00Z');
  let now = day + 300000;
  const clock = () => now;
  const batch = (channel) => deliveryBatch(db, channel, clock);
  assert.deepEqual(await readNotificationStats(db, now), { channels: {}, scan: null });
  await batch('pwa').flush();
  await recordScan(db, 'success', now);
  assert.equal(
    writes,
    0,
    'idle delivery and ordinary unsampled scan add no write or schema initialization',
  );
  const first = batch('pwa');
  first.accepted({ meta: { changes: 1 } });
  first.accepted({ meta: { changes: 0 } });
  first.failed(429);
  await first.flush();
  const initialized = writes;
  assert.deepEqual((await readNotificationStats(db, now)).channels.pwa, {
    acceptedToday: 1,
    failedToday: 1,
    observedSince: now,
    lastFailure: { code: '429', at: now },
  });
  const second = batch('pwa');
  now += 1;
  second.accepted({ meta: { changes: 1 } });
  second.failed(undefined);
  await second.flush();
  assert.equal(writes, initialized + 1, 'one aggregate write for a nonempty mixed batch');
  await second.flush();
  assert.equal(writes, initialized + 1, 'empty flush does not replay metrics');
  assert.equal((await readNotificationStats(db, now)).channels.pwa.acceptedToday, 2);
  const old = batch('telegram');
  old.failed(401);
  now = day + 86400000;
  const rollover = batch('pwa');
  rollover.accepted({ meta: { changes: 1 } });
  await rollover.flush();
  await old.flush();
  const next = await readNotificationStats(db, now);
  assert.deepEqual(next.channels.pwa, {
    acceptedToday: 1,
    failedToday: 0,
    observedSince: now,
    lastFailure: { code: 'network', at: day + 300001 },
  });
  assert.equal(
    next.channels.telegram.acceptedToday,
    null,
    'no retrospective zero after UTC rollover',
  );
  assert.equal(next.channels.telegram.lastFailure.code, '401');
  await recordScan(db, 'success', now);
  assert.deepEqual((await readNotificationStats(db, now)).scan, { status: 'success', at: now });
  const previous = writes;
  await recordScan(db, 'success', now + 300000);
  await recordScan(db, 'skipped', now + 600000);
  assert.equal(writes, previous);
  now += 600000;
  await recordScan(db, 'failed', now);
  assert.deepEqual((await readNotificationStats(db, now)).scan, { status: 'failed', at: now });
  await recordScan(db, 'success', now + 300000);
  assert.equal((await readNotificationStats(db, now + 300000)).scan.status, 'success');
  const broken = {
    prepare() {
      throw new Error('D1 unavailable');
    },
  };
  const failOpen = deliveryBatch(broken, 'email', clock);
  failOpen.failed(503);
  await failOpen.flush();
  await recordScan(broken, 'failed', now);
  assert.deepEqual(await readNotificationStats(broken, now), { channels: {}, scan: null });
  assert.ok(sqlite.prepare('SELECT count(*) n FROM notification_stats').get().n <= 4);
  sqlite.close();
  console.log(
    'PASS: bounded observed UTC statistics, no idle batch writes, sampled scan, partial batch, confirmed queue removal, sanitized errors and fail-open diagnostics',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
