const assert = require('node:assert/strict');

(async () => {
  const { firestore, readTogether } = await import('../booking-service/firestore.js');
  const { createReadMeter } = await import('../booking-service/diagnostics.js');
  const { bookingApi, runBookingMinute } = await import('../booking-service/worker.js');
  const fetchBefore = globalThis.fetch;
  const logBefore = console.log;
  const reports = [];
  const prefix = 'projects/fixture/databases/(default)/documents/';
  const privateValue = 'fixture-private-id';
  const doc = (path) => ({
    name: prefix + path,
    fields: { private: { stringValue: privateValue } },
  });
  let requests = 0;
  let retried = false;
  console.log = (value) => reports.push(value);
  globalThis.fetch = async (url, options) => {
    requests++;
    const body = options.body && JSON.parse(options.body);
    if (url.endsWith(':beginTransaction')) return Response.json({ transaction: privateValue });
    if (url.endsWith(':commit')) {
      if (!retried) {
        retried = true;
        return Response.json({ error: { status: 'ABORTED' } }, { status: 409 });
      }
      return Response.json({});
    }
    if (url.endsWith(':rollback')) return Response.json({});
    if (url.endsWith(':batchGet'))
      return Response.json(
        body.documents.map((name) =>
          name.endsWith('/missing') ? { missing: name } : { found: doc(name.slice(prefix.length)) },
        ),
      );
    if (url.endsWith(':runQuery')) return Response.json([{ readTime: 'fixture' }]);
    if (url.includes('?pageSize='))
      assert.deepEqual(new URL(url).searchParams.getAll('mask.fieldPaths'), ['uid', 'name']);
    if (url.includes('?pageSize='))
      return Response.json(
        url.includes('pageToken=')
          ? { documents: [] }
          : { documents: [doc('items/1'), doc('items/2')], nextPageToken: 'next' },
      );
    if (url.endsWith('/missing')) return new Response(null, { status: 404 });
    if (url.endsWith('/failed'))
      return Response.json({ error: { status: 'RESOURCE_EXHAUSTED' } }, { status: 429 });
    return Response.json(doc(url.split('/documents/')[1]));
  };
  try {
    const meter = createReadMeter('api', '/availability', 'GET');
    const store = firestore({ project: 'fixture', token: privateValue, observeRead: meter.record });
    const expected = { private: privateValue };
    assert.deepEqual(await store.get('items/1'), expected);
    assert.equal(await store.get('items/missing'), null);
    assert.deepEqual(await store.getAll(['items/1', 'items/missing']), [expected, null]);
    assert.equal((await store.listDocuments('items', ['uid', 'name'])).length, 2);
    assert.equal((await store.findDocuments('items', 'flight', [privateValue])).length, 0);
    await assert.rejects(store.get('items/failed'), { code: 'RESOURCE_EXHAUSTED' });
    await store.transaction(async (tx) => {
      const [data] = await tx.get('items/1');
      assert.deepEqual(data, expected);
      return { result: true, writes: [tx.update('items/1', data)] };
    });
    const count = requests;
    meter.report();
    assert.equal(requests, count);
    assert.deepEqual(reports.pop(), {
      event: 'booking-firestore-reads',
      operation: 'GET /availability',
      stages: { api: { requests: 9, documents: 6, estimatedReads: 10, failed: 1 } },
    });

    const second = createReadMeter('minute');
    const metered = firestore({
      project: 'fixture',
      token: privateValue,
      observeRead: second.record,
    });
    const together = readTogether(metered, ['liveFlight/current', 'flightSchedule/current']);
    const noop = async () => {};
    await runBookingMinute(together, 60_000, {
      readMeter: second,
      read: async () => ({}),
      track: async () => 'skipped',
      schedule: async ({ store }) => store.get('flightSchedule/current'),
      credit: async (store) => store.get('liveFlight/current'),
      fleet: noop,
      log: noop,
      settleCabins: (store) => store.findDocuments('items', 'pending', [true]),
    });
    second.report();
    assert.deepEqual(reports.pop().stages, {
      cabin: { requests: 1, documents: 0, estimatedReads: 1, failed: 0 },
      schedule: { requests: 1, documents: 2, estimatedReads: 2, failed: 0 },
    });

    const api = bookingApi({
      connect: async (_env, observeRead) =>
        firestore({ project: 'fixture', token: privateValue, observeRead }),
      now: () => 1000,
    });
    const call = (path) => api(new Request('https://fixture.example' + path), {});
    assert.equal((await call('/fleet?private=' + privateValue)).status, 200);
    const cold = reports.pop();
    assert.equal(cold.operation, 'GET /fleet');
    assert.equal(cold.stages.api.requests, 1);
    assert.ok(!JSON.stringify(cold).includes(privateValue));
    const afterCold = requests;
    assert.equal((await call('/fleet')).status, 200);
    assert.equal((await call('/version')).status, 200);
    assert.equal(requests, afterCold);
    assert.equal(reports.length, 0);
    const masked = createReadMeter('api', '/tickets/12345678-1234-1234-1234-123456789abc', 'GET');
    masked.record({ requests: 1, documents: 1, estimatedReads: 1, failed: 0 });
    masked.report();
    assert.equal(reports.pop().operation, 'GET /tickets/:id');
    const unknown = createReadMeter('api', '/' + privateValue, 'GET');
    unknown.record({ requests: 1, documents: 1, estimatedReads: 1, failed: 0 });
    unknown.report();
    assert.equal(reports.pop().operation, 'other');
    // Even an unexpected observer failure cannot change the real response.
    const failingObserver = firestore({
      project: 'fixture',
      token: privateValue,
      observeRead: () => {
        throw new Error('test');
      },
    });
    assert.deepEqual(await failingObserver.get('items/1'), expected);
  } finally {
    console.log = logBefore;
    globalThis.fetch = fetchBefore;
  }
  console.log(
    'Firestore read meter: actual REST reads, empty queries, retries, per-stage totals, privacy, cache hits',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
