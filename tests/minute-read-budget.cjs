const assert = require('node:assert/strict');

(async () => {
  const { readTogether } = await import('../booking-service/firestore.js');
  const { runBookingMinute } = await import('../booking-service/worker.js');
  const current = 'liveFlight/current';
  const schedule = 'flightSchedule/current';
  const credits = 'flightTracker/credits';
  const fleet = 'fleet/current';
  const log = 'flightLog/state';
  const paths = [current, schedule, credits, fleet, log];
  const now = Date.parse('2027-01-08T10:01:00Z');

  const fixture = () => {
    const batches = [];
    const direct = [];
    const rows = new Map(paths.map((path) => [path, { revision: 1 }]));
    let broken = false;
    const store = readTogether(
      {
        async get(path) {
          direct.push(path);
          return rows.get(path);
        },
        async getAll(paths) {
          batches.push([...paths]);
          if (broken) throw new Error('injected read failure');
          return paths.map((path) => rows.get(path));
        },
        async transaction(run) {
          return (await run({ get: async (...paths) => paths.map((path) => rows.get(path)) }))
            .result;
        },
      },
      paths,
      { retainReadOnly: true },
    );
    return {
      store,
      rows,
      batches,
      direct,
      fail: (value) => (broken = value),
      commit: (path) =>
        store.transaction(async () => {
          rows.set(path, { revision: 2 });
          return { result: true, writes: [{}] };
        }),
    };
  };

  const external = fixture();
  await external.store.get(schedule);
  external.rows.set(schedule, { revision: 2 });
  await external.store.transaction(async (tx) => ({ result: await tx.get(schedule), writes: [] }));
  assert.deepEqual(await external.store.get(schedule), { revision: 2 });
  assert.equal(external.batches.length, 2);
  // Shrinking a live batch does not shift indices, duplicate requests or return invalid values.
  const hot = fixture();
  await hot.store.get(schedule);
  await hot.store.transaction(async () => ({ result: false, writes: [] }));
  await hot.store.get(schedule);
  assert.equal(hot.batches.length, 1, 'no second batch after a no-op');
  hot.store.remainingReads([credits, log]);
  assert.deepEqual(await hot.store.get(log), { revision: 1 });
  assert.deepEqual(hot.batches, [paths]);
  await hot.commit(log);
  assert.deepEqual(await hot.store.get(log), { revision: 2 });
  assert.deepEqual(hot.batches.at(-1), [credits, log]);
  // An unexpected retired path is fetched directly, never reported as missing or stale.
  assert.deepEqual(await hot.store.get(current), { revision: 1 });
  assert.deepEqual(hot.direct, [current]);
  hot.store.remainingReads([log]);
  await hot.commit(log);
  hot.fail(true);
  await assert.rejects(hot.store.get(log), /injected/);
  hot.fail(false);
  assert.deepEqual(await hot.store.get(log), { revision: 2 });
  assert.deepEqual(hot.batches.slice(-2), [[log], [log]]);
  await assert.rejects(
    hot.store.transaction(async () => {
      throw new Error('transaction failed');
    }),
  );
  const before = hot.batches.length;
  assert.deepEqual(await hot.store.get(log), { revision: 2 });
  assert.equal(hot.batches.length, before + 1);

  // A pre-transaction batch that fails late cannot invalidate a newer successful batch.
  let rejectOld;
  let requests = 0;
  const race = readTogether(
    {
      getAll: async () =>
        ++requests === 1
          ? new Promise((_, reject) => {
              rejectOld = reject;
            })
          : [{ revision: 2 }],
      transaction: async (run) => (await run({})).result,
    },
    [current],
  );
  const old = assert.rejects(race.get(current), /old failure/);
  await race.transaction(async () => ({ result: true, writes: [{}] }));
  assert.deepEqual(await race.get(current), { revision: 2 });
  rejectOld(new Error('old failure'));
  await old;
  assert.deepEqual(await race.get(current), { revision: 2 });
  assert.equal(requests, 2);

  // Simulate each stage's real dependencies and a write at the end of the log.
  const active = fixture();
  await runBookingMinute(active.store, now, {
    read: async () => ({ pilots: [], prefiles: [] }),
    track: async () => 'changed',
    schedule: async ({ store }) => store.get(schedule),
    credit: async (store) => store.get(credits),
    fleet: async ({ store }) => store.get(fleet),
    log: async ({ store }) => {
      await store.get(log);
      await active.commit(current);
    },
    record: async ({ store }) => {
      assert.deepEqual(await store.get(current), { revision: 2 });
    },
  });
  assert.deepEqual(
    active.batches,
    [paths, [current]],
    'six documents, still two batches instead of ten documents',
  );
  assert.deepEqual(active.direct, []);

  // When the feed is down, a fleet commit still permits the log, not the recording.
  const offline = fixture();
  await assert.rejects(
    runBookingMinute(offline.store, now, {
      read: async () => {
        throw new Error('feed down');
      },
      schedule: async ({ store }) => store.get(schedule),
      credit: async (store) => store.get(credits),
      fleet: async ({ store }) => {
        await store.get(fleet);
        await offline.commit(fleet);
      },
      log: async ({ store }) => {
        await store.get(log);
        assert.deepEqual(await store.get(fleet), { revision: 2 });
      },
      record: async () => assert.fail('recording cannot run without observation'),
    }),
    /Booking minute failed: feed/,
  );
  assert.deepEqual(offline.batches, [paths, [schedule, credits, fleet, log]]);
  assert.deepEqual(offline.direct, []);

  // After failed planning, neither credits nor log are read on the independent fleet/record path.
  const failed = fixture();
  await assert.rejects(
    runBookingMinute(failed.store, now, {
      read: async () => ({ pilots: [], prefiles: [] }),
      track: async () => 'changed',
      schedule: async () => {
        throw new Error('planner down');
      },
      credit: async () => assert.fail('credit requires planning'),
      fleet: async ({ store }) => {
        await store.get(fleet);
        await store.get(schedule);
        await failed.commit(current);
      },
      log: async () => assert.fail('log requires planning'),
      record: async ({ store }) => {
        assert.deepEqual(await store.get(current), { revision: 2 });
      },
    }),
    /Booking minute failed: schedule/,
  );
  assert.deepEqual(failed.batches, [[current, schedule, fleet], [current]]);
  assert.deepEqual(failed.direct, []);
  console.log(
    'PASS: minute-task tail reads preserve cache indices, freshness, retry, dependencies and batch count',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
