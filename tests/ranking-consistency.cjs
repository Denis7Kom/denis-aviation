const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const { refreshPublicEntry, retryDirtyRankings } = await import('../booking-service/ranking.js');
  const root = 'reservationUsers/test';
  const publicPath = 'publicPassengers/test';
  const seed = () =>
    memoryStore({
      [root]: { rankingDirty: true },
      [root + '/profile/current']: { nickname: 'Old name' },
      [root + '/journeys/f1']: { status: 'credited', durationMs: 3600_000, blockOnAt: 123 },
    });
  const deleting = seed();
  let removed = false;
  deleting.beforeCommit = async () => {
    if (removed) return;
    removed = true;
    for (const key of [...deleting.rows.keys()]) deleting.rows.delete(key);
  };
  await refreshPublicEntry(deleting, 'test');
  assert.equal(
    deleting.rows.size,
    0,
    'a completed account change must not leave a stale derived entry',
  );

  const changing = seed();
  let changed = false;
  changing.beforeCommit = async () => {
    if (changed) return;
    changed = true;
    changing.rows.set(root + '/profile/current', { nickname: 'New name' });
    changing.rows.set(root + '/journeys/f2', {
      status: 'credited',
      durationMs: 3600_000,
      blockOnAt: 456,
    });
  };
  await refreshPublicEntry(changing, 'test');
  assert.equal(changing.rows.get(publicPath).nickname, 'New name');
  assert.equal(changing.rows.get(publicPath).durationMs, 2 * 3600_000);
  assert.equal(changing.rows.get(root).rankingDirty, false);

  const fair = memoryStore({
    'reservationUsers/a': { rankingDirty: true },
    'reservationUsers/a/profile/current': { nickname: 'A' },
    'reservationUsers/a/journeys/f1': { status: 'credited', durationMs: 3600_000, blockOnAt: 123 },
    'reservationUsers/b': { rankingDirty: true },
    'reservationUsers/b/profile/current': { nickname: 'B' },
    'reservationUsers/b/journeys/f1': { status: 'credited', durationMs: 3600_000, blockOnAt: 123 },
  });
  fair.beforeCommit = async (writes) => {
    if (writes.some(({ path }) => path === 'publicPassengers/a'))
      throw new Error('injected failure');
  };
  await assert.rejects(retryDirtyRankings(fair, 1000, 1), /Ranking refresh pending/);
  assert.equal(fair.rows.get('reservationUsers/a').rankingDirty, true);
  assert.equal(await retryDirtyRankings(fair, 2000, 1), 1);
  assert.equal(fair.rows.get('publicPassengers/b').nickname, 'B');
  fair.beforeCommit = null;
  assert.equal(await retryDirtyRankings(fair, 3000, 1), 1);
  assert.equal(fair.rows.get('publicPassengers/a').nickname, 'A');

  const world = await bookingWorld();
  const w = world();
  const flight = await w.publish();
  const bought = await w.buy('anna', flight.id, '12A');
  assert.equal(bought.status, 200);
  assert.equal(
    (await w.call('/account/profile', 'anna', { action: 'rename', nickname: 'Anna' })).status,
    200,
  );
  const user = 'reservationUsers/anna';
  const ranked = 'publicPassengers/anna';
  const failRank = () => {
    w.store.beforeCommit = async (writes) => {
      if (writes.some(({ path }) => path === ranked)) throw new Error('injected ranking failure');
    };
  };
  failRank();
  assert.equal(
    (
      await w.admin('end', {
        id: flight.id,
        status: 'completed',
        blockOnAt: Date.parse('2027-01-10T16:30:00Z'),
      })
    ).status,
    200,
  );
  assert.equal(w.rows.get(user).rankingDirty, true);
  assert.equal(w.rows.has(ranked), false);
  assert.equal((await w.call('/account', 'anna')).data.journeys.length, 1);
  w.store.beforeCommit = null;
  await retryDirtyRankings(w.store, w.now);
  assert.equal(w.rows.get(ranked).durationMs, 150 * 60_000);
  assert.equal(w.rows.get(user).rankingDirty, false);
  failRank();
  assert.equal(
    (await w.call('/account/profile', 'anna', { action: 'rename', nickname: 'New Anna' })).status,
    200,
  );
  assert.equal(w.rows.get(user).rankingDirty, true);
  w.store.beforeCommit = null;
  await retryDirtyRankings(w.store, w.now);
  assert.equal(w.rows.get(ranked).nickname, 'New Anna');
  failRank();
  assert.equal(
    (
      await w.call('/admin/review', 'owner', {
        reference: bought.data.reference,
        action: 'reverse',
        reason: 'Synthetic account correction',
      })
    ).status,
    200,
  );
  assert.equal(w.rows.get(user).rankingDirty, true);
  w.store.beforeCommit = null;
  await retryDirtyRankings(w.store, w.now);
  assert.equal(w.rows.has(ranked), false);
  assert.equal(w.rows.get(user).rankingDirty, false);
  console.log('PASS: consistent ranking snapshots and bounded durable refresh recovery');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
