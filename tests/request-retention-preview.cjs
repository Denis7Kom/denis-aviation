const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const { requestRetentionPreview, retentionEligible, REQUEST_RETENTION_AGE } =
    await import('../booking-service/request-retention.js');
  const { firestore, FirestoreError } = await import('../booking-service/firestore.js');
  const { bookingApi } = await import('../booking-service/worker.js');
  const { createRetentionPreview } = await import('../src/admin/request-retention.js');
  const cutoff = Date.parse('2027-01-02T00:00:00Z');
  const now = cutoff + REQUEST_RETENTION_AGE;
  const old = new Date(cutoff - 1).toISOString();
  const boundary = new Date(cutoff).toISOString();
  const row = { status: 'cancelled', statusChangedAt: old, updateTime: old, claimed: false };
  assert.ok(retentionEligible(row, cutoff));
  for (const invalid of [
    { status: 'review' },
    { statusChangedAt: boundary },
    { statusChangedAt: undefined },
    { statusChangedAt: '2026-01-01' },
    { updateTime: boundary },
    { updateTime: undefined },
    { claimed: true },
    { claimed: undefined },
  ])
    assert.equal(retentionEligible({ ...row, ...invalid }, cutoff), false);
  // Actual REST encoder, raw timestamp type and metadata shape, one read-only snapshot, no write.
  const requests = [],
    measured = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const path = new URL(url).pathname;
    const body = JSON.parse(options.body);
    requests.push({ path, body });
    if (path.endsWith(':beginTransaction')) return Response.json({ transaction: 'snapshot' });
    if (path.endsWith(':runAggregationQuery'))
      return Response.json([
        { result: { aggregateFields: { candidates: { integerValue: '2' } } } },
      ]);
    if (path.endsWith(':runQuery'))
      return Response.json([
        {
          document: {
            name: 'private-id',
            updateTime: old,
            fields: {
              status: { stringValue: 'cancelled' },
              statusChangedAt: { timestampValue: old },
              owner: { stringValue: 'private' },
            },
          },
        },
        {
          document: {
            updateTime: old,
            fields: { status: { stringValue: 'declined' }, statusChangedAt: { stringValue: old } },
          },
        },
      ]);
    if (path.endsWith(':rollback')) return Response.json({});
    throw new Error('unexpected request');
  };
  try {
    const store = firestore({
      project: 'demo',
      token: 'owner',
      observeRead: (entry) => measured.push(entry),
    });
    const data = await requestRetentionPreview(store, now);
    assert.deepEqual([data.candidates, data.sampled, data.verified, data.excluded], [2, 2, 1, 1]);
    assert.ok(!JSON.stringify(data).includes('private'));
    assert.deepEqual(
      requests.map(({ path }) => path.split(':').at(-1)),
      ['beginTransaction', 'runAggregationQuery', 'runQuery', 'rollback'],
    );
    assert.deepEqual(requests[0].body.options, { readOnly: {} });
    const aggregate = requests[1].body.structuredAggregationQuery.structuredQuery;
    const sample = requests[2].body.structuredQuery;
    assert.equal(aggregate.limit, 101);
    assert.equal(sample.limit, 20);
    assert.deepEqual(
      sample.select.fields.map(({ fieldPath }) => fieldPath),
      ['status', 'statusChangedAt', 'retentionClaim'],
    );
    assert.deepEqual(sample.where, aggregate.where);
    assert.deepEqual(
      sample.where.compositeFilter.filters[0].fieldFilter.value.arrayValue.values.map(
        (v) => v.stringValue,
      ),
      ['declined', 'completed', 'cancelled'],
    );
    assert.deepEqual(sample.where.compositeFilter.filters[1].fieldFilter.value, {
      timestampValue: boundary,
    });
    assert.equal(sample.where.compositeFilter.filters[1].fieldFilter.op, 'LESS_THAN');
    assert.ok(requests.slice(1).every(({ body }) => body.transaction === 'snapshot'));
    assert.deepEqual(
      measured.map(({ documents, estimatedReads }) => [documents, estimatedReads]),
      [
        [0, 1],
        [2, 2],
      ],
    );
  } finally {
    globalThis.fetch = realFetch;
  }
  const index = JSON.parse(fs.readFileSync('firestore.indexes.json', 'utf8'));
  assert.ok(
    index.indexes.some(
      (entry) =>
        entry.collectionGroup === 'flightRequests' &&
        entry.fields.map(({ fieldPath, order }) => fieldPath + ':' + order).join(',') ===
          'status:ASCENDING,statusChangedAt:ASCENDING',
    ),
  );
  let connected = 0;
  const api = bookingApi({
    connect: async () => {
      connected++;
      return {
        requestRetentionCandidates: async () => {
          throw new FirestoreError(400, 'FAILED_PRECONDITION');
        },
      };
    },
    authenticate: async (uid) => ({ uid, owner: uid === 'owner' }),
    now: () => now,
  });
  const call = (uid, enabled) =>
    api(
      new Request('https://booking.example/admin/request-retention/preview', {
        headers: uid ? { authorization: 'Bearer ' + uid } : {},
      }),
      { REQUEST_RETENTION_PREVIEW: enabled },
    );
  assert.equal((await call(null, 'true')).status, 401);
  assert.equal((await call('staff', 'true')).status, 403);
  assert.deepEqual(await (await call('owner', 'false')).json(), { configured: false });
  assert.equal(connected, 0);
  const unavailable = await call('owner', 'true');
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { error: 'unavailable' });
  assert.equal(connected, 1);
  await assert.rejects(
    requestRetentionPreview(
      { requestRetentionCandidates: async () => ({ count: 3, rows: [row] }) },
      now,
    ),
  );

  // Manual monitoring card: no reads when opened, one on click, late session result ignored.
  const element = () => ({
    hidden: false,
    disabled: false,
    children: [],
    textContent: '',
    append(...items) {
      this.children.push(...items);
    },
    replaceChildren(...items) {
      this.children = items;
    },
    addEventListener(_key, fn) {
      this.click = fn;
    },
  });
  const button = element(),
    status = element(),
    summary = element();
  globalThis.document = { createElement: element };
  const pending = [];
  const view = createRetentionPreview(
    {
      querySelector: (key) =>
        ({
          '[data-retention-check]': button,
          '[data-retention-status]': status,
          '[data-retention-summary]': summary,
        })[key],
    },
    {
      request: (_path, options) =>
        new Promise((resolve) => pending.push({ resolve, signal: options.signal })),
      language: () => 'en',
    },
  );
  view.show();
  assert.equal(pending.length, 0);
  const first = button.click();
  await button.click();
  assert.equal(pending.length, 1);
  view.hide();
  assert.ok(pending[0].signal.aborted);
  pending[0].resolve({ status: 200, data: { configured: false } });
  await first;
  assert.match(status.textContent, /No preview/);
  view.show();
  const next = button.click();
  pending[1].resolve({
    status: 200,
    data: {
      configured: true,
      checkedAt: now,
      cutoff,
      candidates: 101,
      countCapped: true,
      sampleLimit: 20,
      sampled: 20,
      verified: 5,
      excluded: 15,
      complete: false,
    },
  });
  await next;
  assert.match(status.textContent, /sample/);
  assert.equal(summary.children[0].children[1].textContent, '100+');
  view.reset();
  assert.ok(summary.hidden);
  delete globalThis.document;
  console.log(
    'PASS: bounded read-only retention preview, no PII, strict cutoff, quota shape, owner/disabled/error and manual UI session safety',
  );
})();
