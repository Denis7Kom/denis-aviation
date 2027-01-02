const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

(async () => {
  const { claimTerminalRequests, REQUEST_RETENTION_AGE } =
    await import('../booking-service/request-retention.js');
  const now = Date.parse('2027-01-02T00:00:00Z');
  const old = '2026-11-01T00:00:00.123456789Z';
  const state = new Map();
  let transactions = 0,
    writes = [],
    rows = [];
  const store = {
    async transaction(run) {
      transactions++;
      const tx = {
        get: (...paths) => paths.map((path) => state.get(path) ?? null),
        retentionClaimPage: async (cutoff, cursor) => {
          assert.equal(cutoff.getTime(), now - REQUEST_RETENTION_AGE);
          assert.equal(cursor, null);
          return rows;
        },
        patch: (path, data) => ({ path, data }),
        create: (path, data) => ({ path, data }),
        update: (path, data) => ({ path, data }),
        withServerTime: (write, field) => ({ ...write, transform: field }),
      };
      const result = await run(tx);
      writes = result.writes;
      for (const write of writes)
        state.set(write.path, { ...state.get(write.path), ...write.data });
      return result.result;
    },
  };
  assert.deepEqual(await claimTerminalRequests(store, now, false), {
    state: 'disabled',
    claimed: 0,
  });
  assert.equal(transactions, 0);
  assert.deepEqual(await claimTerminalRequests(store, now, true), { state: 'idle', claimed: 0 });
  assert.equal(writes.length, 0);
  rows = [
    { id: 'old', status: 'completed', statusChangedAt: old, updateTime: old, claimed: false },
    {
      id: 'recent',
      status: 'declined',
      statusChangedAt: old,
      updateTime: new Date(now).toISOString(),
      claimed: false,
    },
    { id: 'legacy', status: 'declined', statusChangedAt: old, updateTime: old, claimed: true },
    { id: 'reopened', status: 'review', statusChangedAt: old, updateTime: old, claimed: false },
    {
      id: 'forged',
      status: 'cancelled',
      statusChangedAt: old,
      updateTime: 'forged',
      claimed: false,
    },
  ];
  assert.deepEqual(await claimTerminalRequests(store, now, true), { state: 'claimed', claimed: 1 });
  assert.equal(writes.length, 3);
  assert.deepEqual(writes[0].currentDocument, { updateTime: old });
  assert.equal(Object.keys(writes[0].data).join(','), 'retentionClaim');
  assert.equal(writes[1].transform, 'claimedAt');
  assert.equal(writes[1].data.entries.length, 1);
  assert.equal(writes[2].data.requestRetentionVersion, 1);
  assert.equal(writes[1].data.token, writes[0].data.retentionClaim);
  assert.deepEqual(await claimTerminalRequests(store, now, true), { state: 'pending', claimed: 0 });
  assert.equal(writes.length, 0);
  const control = state.get('requestRetention/current');
  control.state = 'idle';
  await assert.rejects(claimTerminalRequests(store, now, true), /Retention retirement unavailable/);
  control.notifierAck = { version: 1, token: control.token, at: old, claimUpdateTime: old };
  control.retiredAt = old;
  control.deletedIds = [];
  await assert.rejects(claimTerminalRequests(store, now, true), /Retention retirement unavailable/);
  control.deletedIds = ['old'];
  control.notifierAck.token = 'wrong';
  await assert.rejects(claimTerminalRequests(store, now, true), /Retention retirement unavailable/);
  control.notifierAck.token = control.token;
  await assert.rejects(claimTerminalRequests(store, now, true), /Retention retirement unavailable/);
  state.get('bookingSettings/current').requestRetentionRetiredVersion = 1;
  // A full ineligible page advances only its cursor and retains the original ack receipt.
  rows = Array.from({ length: 20 }, (_, i) => ({
    id: 'recent-' + i,
    status: 'declined',
    statusChangedAt: old,
    updateTime: new Date(now).toISOString(),
    claimed: false,
  }));
  assert.deepEqual(await claimTerminalRequests(store, now, true), { state: 'idle', claimed: 0 });
  assert.equal(state.get('requestRetention/current').notifierAck.token, control.token);
  assert.deepEqual(state.get('requestRetention/current').deletedIds, ['old']);
  assert.equal(state.get('requestRetention/current').cursor.id, 'recent-19');
  // Simulate the following complete page after the exact cursor.
  state.get('requestRetention/current').cursor = null;
  rows = [
    { id: 'next', status: 'completed', statusChangedAt: old, updateTime: old, claimed: false },
  ];
  assert.deepEqual(await claimTerminalRequests(store, now, true), { state: 'claimed', claimed: 1 });
  assert.equal(state.get('bookingSettings/current').requestRetentionVersion, 2);

  // Actual daily scheduled handler, with an ephemeral synthetic service key and an
  // exhaustive local transport stub. Disabled/malformed flags do only the existing purge.
  const { default: worker, PURGE_CRON } = await import('../booking-service/worker.js');
  const { generateKeyPairSync } = require('node:crypto');
  const key = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({
    type: 'pkcs8',
    format: 'pem',
  });
  const calls = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    const target = new URL(url);
    if (target.hostname === 'oauth2.googleapis.com')
      return Response.json({ access_token: 'synthetic', expires_in: 3600 });
    assert.equal(target.hostname, 'firestore.googleapis.com');
    const operation = target.pathname.split(':').at(-1);
    const body = JSON.parse(options.body);
    const collection = body.structuredQuery?.from?.[0]?.collectionId;
    calls.push(collection || operation);
    if (operation === 'runQuery') return Response.json([]);
    if (operation === 'beginTransaction') return Response.json({ transaction: 'synthetic' });
    if (operation === 'batchGet')
      return Response.json(body.documents.map((missing) => ({ missing })));
    if (operation === 'rollback') return Response.json({});
    throw new Error('Unexpected local transport operation');
  };
  try {
    const env = {
      FIREBASE_PROJECT: 'synthetic-retention',
      BOOKING_SERVICE_EMAIL: 'synthetic@example.invalid',
      BOOKING_SERVICE_PRIVATE_KEY: key,
    };
    for (const flag of [undefined, 'false', true]) {
      calls.length = 0;
      await worker.scheduled({ cron: PURGE_CRON }, { ...env, REQUEST_RETENTION_CLAIM: flag });
      assert.deepEqual(calls, ['reservationContacts']);
    }
    calls.length = 0;
    await worker.scheduled({ cron: PURGE_CRON }, { ...env, REQUEST_RETENTION_CLAIM: 'true' });
    assert.deepEqual(calls, [
      'reservationContacts',
      'beginTransaction',
      'batchGet',
      'flightRequests',
      'rollback',
    ]);
    for (const [deletion, quiesced] of [
      [undefined, undefined],
      ['true', undefined],
      ['true', true],
      [true, 'true'],
      ['false', 'true'],
    ]) {
      calls.length = 0;
      await worker.scheduled(
        { cron: PURGE_CRON },
        { ...env, REQUEST_RETENTION_DELETE: deletion, REQUEST_RETENTION_FCM_QUIESCED: quiesced },
      );
      assert.deepEqual(calls, ['reservationContacts']);
    }
    calls.length = 0;
    await worker.scheduled(
      { cron: PURGE_CRON },
      { ...env, REQUEST_RETENTION_DELETE: 'true', REQUEST_RETENTION_FCM_QUIESCED: 'true' },
    );
    assert.deepEqual(calls, ['reservationContacts', 'beginTransaction', 'batchGet', 'rollback']);
  } finally {
    global.fetch = originalFetch;
  }

  // Execute actual optional Functions trigger handlers with no provider calls.
  const source = fs.readFileSync('functions/index.mjs', 'utf8');
  let parentReads = 0,
    deliveries = 0,
    parent = { exists: true, data: () => ({ owner: 'synthetic' }) };
  const context = vm.createContext({
    db: {
      doc: () => ({
        get: async () => {
          parentReads++;
          return parent;
        },
      }),
    },
    Date: { now: () => now },
    options: {},
    Number,
    Object,
    onDocumentCreated: (_options, handler) => handler,
    onDocumentUpdated: (_options, handler) => handler,
    deliver: async () => {
      deliveries++;
    },
  });
  vm.runInContext(
    source
      .slice(source.indexOf('async function requestEventStillAvailable'))
      .replaceAll('export const ', 'var '),
    context,
  );
  const event = (age) => ({
    params: { requestId: 'synthetic' },
    data: { data: () => ({ owner: 'synthetic' }), updateTime: { toMillis: () => now - age } },
  });
  await context.notifyRequestCreated(event(1000));
  assert.deepEqual([parentReads, deliveries], [0, 1]);
  parent = { exists: true, data: () => ({ owner: 'synthetic', retentionClaim: 'opaque' }) };
  await context.notifyRequestCreated(event(REQUEST_RETENTION_AGE));
  assert.deepEqual([parentReads, deliveries], [1, 1]);
  await context.notifyRequestMessage(event(1000));
  assert.deepEqual([parentReads, deliveries], [2, 1]);
  const statusEvent = (age) => ({
    params: { requestId: 'synthetic' },
    data: {
      before: { data: () => ({ status: 'review' }) },
      after: {
        data: () => ({ status: 'completed', owner: 'synthetic' }),
        updateTime: { toMillis: () => now - age },
      },
    },
  });
  await context.notifyRequestStatus(statusEvent(REQUEST_RETENTION_AGE));
  assert.deepEqual([parentReads, deliveries], [3, 1]);
  parent = { exists: false };
  await context.notifyRequestCreated(event(REQUEST_RETENTION_AGE + 1));
  assert.deepEqual([parentReads, deliveries], [4, 1]);
  await context.notifyRequestStatus(statusEvent(1000));
  assert.deepEqual([parentReads, deliveries], [4, 2]);
  console.log(
    'PASS: retention claim disabled, empty, exact precondition, active-batch replay and optional Functions late-event guards',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
