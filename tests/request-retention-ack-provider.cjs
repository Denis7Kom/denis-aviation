const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

(async () => {
  const { acknowledgeRetention, retentionAckDecision, validRetentionAck } =
    await import('../booking-service/retention-ack.js');
  const { firestore } = await import('../booking-service/firestore.js');
  const { bookingApi } = await import('../booking-service/worker.js');
  const enabled = { REQUEST_RETENTION_ACK: 'true' };
  const name = 'projects/demo-retention/databases/(default)/documents/requestRetention/current';
  const claimUpdateTime = '2027-01-02T03:12:34.123456789Z';
  const ackTime = '2027-01-02T03:12:35.987654321Z';
  const input = { version: 7, token: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', claimUpdateTime };
  const active = () => ({
    name,
    updateTime: claimUpdateTime,
    fields: {
      state: { stringValue: 'active' },
      version: { integerValue: '7' },
      token: { stringValue: input.token },
      claimedAt: { timestampValue: '2027-01-02T03:12:34.123Z' },
      entries: {
        arrayValue: {
          values: [{ mapValue: { fields: { id: { stringValue: 'synthetic-request' } } } }],
        },
      },
    },
  });
  const confirmed = () => {
    const doc = active();
    doc.updateTime = ackTime;
    doc.fields.notifierAck = {
      mapValue: {
        fields: {
          version: { integerValue: '7' },
          token: { stringValue: input.token },
          claimUpdateTime: { stringValue: claimUpdateTime },
          at: { timestampValue: ackTime },
        },
      },
    };
    return doc;
  };
  const retired = () => {
    const doc = confirmed();
    doc.updateTime = '2027-01-03T03:12:36.123456Z';
    doc.fields.state.stringValue = 'idle';
    doc.fields.deletedIds = { arrayValue: { values: [{ stringValue: 'synthetic-request' }] } };
    doc.fields.retiredAt = { timestampValue: doc.updateTime };
    return doc;
  };
  let connections = 0;
  const forbiddenConnect = async () => {
    connections++;
    throw Error('private data');
  };
  for (const flag of [undefined, false, true, 'false', 'TRUE', ' true']) {
    assert.deepEqual(
      await acknowledgeRetention({ REQUEST_RETENTION_ACK: flag }, input, forbiddenConnect),
      { confirmed: false },
    );
  }
  for (const invalid of [
    null,
    [],
    {},
    { ...input, path: 'other' },
    { ...input, token: 'not-a-token' },
    { ...input, version: 0 },
    { ...input, version: '7' },
    { ...input, version: Number.MAX_SAFE_INTEGER + 1 },
    { ...input, claimUpdateTime: 'not-time' },
  ]) {
    assert.equal(validRetentionAck(invalid), false);
    assert.deepEqual(await acknowledgeRetention(enabled, invalid, forbiddenConnect), {
      confirmed: false,
    });
  }
  assert.equal(connections, 0, 'disabled/malformed RPC must not connect or read');
  assert.deepEqual(
    await acknowledgeRetention(enabled, input, forbiddenConnect),
    { confirmed: false },
    'sanitize connection failure',
  );
  assert.equal(connections, 1);
  assert.equal(retentionAckDecision(active(), name, input), 'commit');
  assert.equal(retentionAckDecision(confirmed(), name, input), 'confirmed');
  assert.equal(retentionAckDecision(retired(), name, input), 'confirmed');
  const cases = [
    (d) => {
      d.name += '/other';
    },
    (d) => {
      d.fields.state.stringValue = 'idle';
    },
    (d) => {
      d.fields.version.integerValue = '8';
    },
    (d) => {
      d.fields.token.stringValue = 'ffffffff-bbbb-cccc-dddd-eeeeeeeeeeee';
    },
    (d) => {
      d.updateTime = '2027-01-02T03:12:34.123456788Z';
    },
    (d) => {
      d.fields.entries.arrayValue.values = [];
    },
    (d) => {
      d.fields.entries.arrayValue.values = 'malformed';
    },
    (d) => {
      delete d.fields.claimedAt;
    },
    (d) => {
      d.fields.claimedAt.timestampValue = ackTime;
    },
    (d) => {
      d.fields.notifierAck = { nullValue: null };
    },
    (d) => {
      d.fields.retiredAt = { timestampValue: ackTime };
    },
    (d) => {
      d.fields.deletedIds = { arrayValue: { values: [{ stringValue: 'synthetic-request' }] } };
    },
  ];
  for (const alter of cases) {
    const doc = active();
    alter(doc);
    assert.equal(retentionAckDecision(doc, name, input), 'deny');
  }
  const emptyDeleted = active();
  emptyDeleted.fields.deletedIds = { arrayValue: {} };
  assert.equal(retentionAckDecision(emptyDeleted, name, input), 'commit');
  for (const key of ['version', 'token', 'claimUpdateTime', 'at']) {
    const doc = confirmed();
    delete doc.fields.notifierAck.mapValue.fields[key];
    assert.equal(retentionAckDecision(doc, name, input), 'deny');
  }
  const badReceipt = confirmed();
  badReceipt.fields.notifierAck.mapValue.fields.claimUpdateTime.stringValue =
    '2027-01-02T03:12:34.123456788Z';
  assert.equal(retentionAckDecision(badReceipt, name, input), 'deny');
  const incompleteRetired = retired();
  incompleteRetired.fields.deletedIds.arrayValue.values = [];
  assert.equal(retentionAckDecision(incompleteRetired, name, input), 'deny');

  const original = global.fetch;
  let current = active(),
    reads = 0,
    writes = 0,
    mode = 'ok';
  global.fetch = async (url, opts) => {
    const target = new URL(url);
    assert.equal(target.origin, 'http://127.0.0.1:8088');
    assert.equal(opts.headers.authorization, 'Bearer synthetic-owner');
    if (opts.method === 'GET') {
      reads++;
      assert.equal(target.pathname, '/v1/' + name);
      assert.deepEqual(target.searchParams.getAll('mask.fieldPaths'), [
        'state',
        'version',
        'token',
        'entries',
        'claimedAt',
        'notifierAck',
        'deletedIds',
        'retiredAt',
      ]);
      return current ? Response.json(current) : new Response('', { status: 404 });
    }
    assert.equal(
      target.pathname,
      '/v1/projects/demo-retention/databases/(default)/documents:commit',
    );
    writes++;
    const body = JSON.parse(opts.body);
    assert.deepEqual(body, {
      writes: [
        {
          update: {
            name,
            fields: {
              notifierAck: {
                mapValue: {
                  fields: {
                    version: { integerValue: '7' },
                    token: { stringValue: input.token },
                    claimUpdateTime: { stringValue: claimUpdateTime },
                  },
                },
              },
            },
          },
          updateMask: { fieldPaths: ['notifierAck'] },
          updateTransforms: [{ fieldPath: 'notifierAck.at', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { updateTime: claimUpdateTime },
        },
      ],
    });
    if (mode === 'stale')
      return Response.json({ error: { status: 'FAILED_PRECONDITION' } }, { status: 400 });
    if (mode === 'ambiguous') return Response.json({ writeResults: [] });
    current = confirmed();
    if (mode === 'lost') throw Error('lost response');
    return Response.json({ writeResults: [{}], commitTime: ackTime });
  };
  try {
    const connect = async () =>
      firestore({
        project: 'demo-retention',
        token: 'synthetic-owner',
        endpoint: 'http://127.0.0.1:8088',
      });
    const invoke = (value = input) => acknowledgeRetention(enabled, value, connect);
    assert.deepEqual(await invoke(), { confirmed: true });
    assert.deepEqual([reads, writes], [1, 1]);
    assert.deepEqual(await invoke(), { confirmed: true });
    assert.deepEqual([reads, writes], [2, 1], 'exact replay does not write');
    current = retired();
    assert.deepEqual(await invoke(), { confirmed: true });
    assert.deepEqual([reads, writes], [3, 1]);
    current = active();
    assert.deepEqual(await invoke({ ...input, version: 8 }), { confirmed: false });
    current = null;
    assert.deepEqual(await invoke(), { confirmed: false });
    assert.deepEqual([reads, writes], [5, 1]);
    current = active();
    mode = 'stale';
    assert.deepEqual(await invoke(), { confirmed: false });
    mode = 'ambiguous';
    assert.deepEqual(await invoke(), { confirmed: false });
    mode = 'lost';
    assert.deepEqual(await invoke(), { confirmed: false });
    assert.deepEqual([reads, writes], [8, 4], 'no blind CAS retry');
    assert.deepEqual(await invoke(), { confirmed: true });
    assert.deepEqual([reads, writes], [9, 4], 'lost response confirms immutable exact receipt');
  } finally {
    global.fetch = original;
  }
  const api = bookingApi({ connect: forbiddenConnect, authenticate: async () => null });
  const publicResponse = await api(
    new Request('https://example.test/internal/retention-ack', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
    enabled,
  );
  assert.ok([401, 404, 405].includes(publicResponse.status));
  assert.equal(connections, 1, 'no public route reaches the provider');
  const config = readFileSync('booking-service/wrangler.jsonc', 'utf8');
  const entrypoint = readFileSync('booking-service/entrypoint.js', 'utf8');
  assert.match(config, /"name": "denis-aviation-booking"/);
  assert.match(config, /"main": "entrypoint.js"/);
  assert.doesNotMatch(config, /REQUEST_RETENTION_ACK/);
  assert.match(entrypoint, /export default worker/);
  assert.match(entrypoint, /export class RequestRetentionAck extends WorkerEntrypoint/);
  for (const file of ['wrangler.jsonc', 'telegram-notifier/wrangler.jsonc'])
    assert.doesNotMatch(
      readFileSync(file, 'utf8'),
      /RETENTION_ACK|RequestRetentionAck/,
      'provider-only stage adds no caller binding',
    );
  console.log(
    'PASS: private default-off retention ACK capability, one masked read and exact atomic CAS, immutable replay, stale/ambiguous fail closed, no public API or caller binding',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
