const assert = require('node:assert/strict');

(async () => {
  const { publicEntry, rankTop, refreshPublicEntry } =
    await import('../booking-service/ranking.js');
  const { bookingApi } = await import('../booking-service/worker.js');
  const hour = 3600_000;
  const at = (time) => Date.parse('2026-12-20T' + time + ':00Z');
  const journey = (hours, blockOnAt, status = 'credited') => ({
    status,
    durationMs: hours * hour,
    blockOnAt,
  });

  // Frame A: one entry per passenger.
  assert.equal(publicEntry({ nickname: 'Anna' }, []), null, 'no credited journey');
  assert.equal(publicEntry({ nickname: 'Anna' }, [journey(2, 1, 'reversed')]), null);
  assert.equal(publicEntry({ nickname: '  ' }, [journey(2, 1)]), null, 'blank nickname');
  assert.equal(publicEntry({}, [journey(2, 1)]), null, 'no nickname');
  assert.equal(publicEntry(null, [journey(2, 1)]), null);
  assert.deepEqual(publicEntry({ nickname: ' Anna ' }, [journey(2, 5), journey(10.5, 9)]), {
    nickname: 'Anna',
    tier: 'Gold',
    durationMs: 12.5 * hour,
    reachedAt: 9,
  });
  assert.equal(
    publicEntry({ nickname: 'Anna' }, [journey(3, 12), journey(8, 5), journey(2, 9)]).reachedAt,
    9,
    'the journey that brought the tier, not the latest one',
  );

  // Frame B: order, ties and exposed fields.
  const entry = (id, nickname, hours, reachedAt, tier = 'Gold') => ({
    id,
    uid: 'secret-' + id,
    email: id + '@example.invalid',
    nickname,
    tier,
    durationMs: hours * hour,
    reachedAt,
  });
  const ranked = rankTop([
    entry('a', 'A', 10, at('10:00')),
    entry('b', 'B', 10, at('09:00')),
    entry('c', 'C', 12, at('11:00')),
    entry('e', 'E', 2, at('08:00'), 'Bronze'),
    { id: 'x', nickname: '', tier: 'Gold', durationMs: 99 * hour },
    { id: 'y', nickname: 'Y', tier: 'Gold', durationMs: 0 },
  ]);
  assert.deepEqual(
    ranked.map((item) => item.nickname),
    ['B', 'A', 'C'],
    'the higher tier first; in one tier the earlier achiever first; at most three',
  );
  assert.deepEqual(Object.keys(ranked[0]).sort(), ['durationMs', 'nickname', 'tier']);
  assert.deepEqual(
    rankTop([entry('b', 'B', 5, 1), entry('a', 'A', 5, 1)]).map((item) => item.nickname),
    ['A', 'B'],
    'identical hours and time fall back to the account identifier',
  );
  assert.deepEqual(rankTop([]), []);

  // Frame C: stored entries follow the passenger's data.
  const rows = new Map();
  let queue = Promise.resolve();
  const store = {
    get: async (path) => rows.get(path) ?? null,
    listDocuments: async (path) =>
      [...rows]
        .filter(([key]) => key.startsWith(path + '/') && !key.slice(path.length + 1).includes('/'))
        .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value })),
    transaction(run) {
      const task = queue.then(async () => {
        const tx = {
          get: async (...paths) => paths.map((path) => rows.get(path) ?? null),
          create: (path, data) => ({ action: 'create', path, data }),
          update: (path, data) => ({ action: 'update', path, data }),
          delete: (path) => ({ action: 'delete', path }),
        };
        const { result, writes } = await run(tx);
        for (const write of writes) {
          assert.equal(rows.has(write.path), write.action !== 'create');
          if (write.action === 'delete') rows.delete(write.path);
          else rows.set(write.path, write.data);
        }
        return result;
      });
      queue = task.catch(() => {});
      return task;
    },
  };
  const seed = (uid, nickname, journeys) => {
    if (nickname) rows.set(`reservationUsers/${uid}/profile/current`, { nickname });
    journeys.forEach((item, index) =>
      rows.set(`reservationUsers/${uid}/journeys/f${index}`, { ...item, flight: 'f' + index }),
    );
  };
  seed('a', 'A', [journey(10, at('10:00'))]);
  seed('b', 'B', [journey(10, at('09:00'))]);
  seed('c', 'C', [journey(22, at('11:00'))]);
  seed('d', '', [journey(3, at('08:00'))]);
  seed('e', 'E', [journey(2, at('08:00'))]);
  seed('f', 'F', []);
  for (const uid of 'abcdef') await refreshPublicEntry(store, uid);
  assert.deepEqual([...rows.keys()].filter((key) => key.startsWith('publicPassengers/')).sort(), [
    'publicPassengers/a',
    'publicPassengers/b',
    'publicPassengers/c',
    'publicPassengers/e',
  ]);
  const board = async () => rankTop(await store.listDocuments('publicPassengers'));
  assert.deepEqual(
    (await board()).map((item) => item.nickname),
    ['C', 'B', 'A'],
  );

  rows.set('reservationUsers/c/journeys/f0', journey(22, at('11:00'), 'reversed'));
  await refreshPublicEntry(store, 'c');
  assert.deepEqual(
    (await board()).map((item) => item.nickname),
    ['B', 'A', 'E'],
    'reversal',
  );

  rows.set('reservationUsers/b/profile/current', { nickname: 'Bee' });
  await refreshPublicEntry(store, 'b');
  assert.equal((await board())[0].nickname, 'Bee', 'nickname change');

  rows.set('reservationUsers/e/journeys/f1', journey(9, at('12:00')));
  await refreshPublicEntry(store, 'e');
  assert.deepEqual(
    (await board()).map((item) => item.nickname),
    ['Bee', 'A', 'E'],
    'new credit: Gold too, but reached later',
  );

  rows.set('reservationUsers/a', { removing: true });
  await refreshPublicEntry(store, 'a');
  assert(!rows.has('publicPassengers/a'), 'removal in progress drops the entry');
  const before = [...rows.entries()].filter(([key]) => key.startsWith('publicPassengers/'));
  await refreshPublicEntry(store, 'a');
  assert.deepEqual(
    [...rows.entries()].filter(([key]) => key.startsWith('publicPassengers/')),
    before,
    'refresh is idempotent',
  );

  // Frame D: the public endpoint returns only public fields and caches for a minute.
  let clock = Date.parse('2026-12-21T10:00:00Z');
  let reads = 0;
  const api = bookingApi({
    connect: async () => ({
      listDocuments: async (path) => {
        reads += 1;
        return store.listDocuments(path);
      },
    }),
    authenticate: async () => assert.fail('the ranking needs no sign-in'),
    now: () => clock,
  });
  const read = async () => {
    const response = await api(new Request('https://booking.example/leaderboard'), {});
    return { status: response.status, body: await response.json() };
  };
  const first = await read();
  assert.equal(first.status, 200);
  assert.deepEqual(
    first.body.passengers.map((item) => item.nickname),
    ['Bee', 'E'],
  );
  for (const item of first.body.passengers)
    assert.deepEqual(Object.keys(item).sort(), ['durationMs', 'nickname', 'tier']);
  clock += 59_000;
  await read();
  assert.equal(reads, 2, 'cached for 60 seconds (entries and hidden list read once)');
  clock += 2_000;
  await read();
  assert.equal(reads, 4);
  console.log('PASS: public top passengers, ties, updates, removal and public fields only');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
