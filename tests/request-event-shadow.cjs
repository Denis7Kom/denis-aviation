const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const plain = (obj) => JSON.parse(JSON.stringify(obj));
const identity = { uid: 'alice', email: 'alice@example.invalid' };
const data = {
  type: 'flight',
  network: 'VATSIM',
  date: '2099-01-01',
  time: '12:00',
  timezone: 'UTC',
  callsign: 'TEST',
  route: 'LIRN EGLL',
  notes: '',
  contact: '',
};

// The actual client writers and their transaction/batch APIs, isolated from production Firebase.
async function direct(shadow, timestamps) {
  let seq = 0,
    reads = 0,
    batches = [];
  let status = 'new';
  const ref = (path) => ({ path, id: path.split('/').at(-1) });
  const doc = (...args) =>
    args.length === 1 ? ref(args[0] + '/id' + ++seq) : ref(args.slice(1).join('/'));
  const writer = (writes) => ({
    get: async (target) => {
      reads++;
      return {
        exists: () => !target.path.startsWith('requestQuotas/'),
        data: () => ({ status, owner: 'alice' }),
      };
    },
    set: (target, fields) => writes.push({ path: target.path, fields }),
    update: (target, fields) => writes.push({ path: target.path, fields }),
  });
  const context = vm.createContext({
    serviceConfig: { requestEventShadow: shadow, requestStatusTimestamps: timestamps },
    db: {},
    doc,
    collection: (_db, ...parts) => parts.join('/'),
    serverTimestamp: () => 'server-time',
    user: { uid: 'owner' },
    isAdmin: (account) => account?.uid === 'owner',
    addDoc: async (col, fields) => batches.push([{ path: col, fields }]),
    updateDoc: async (target, fields) => batches.push([{ path: target.path, fields }]),
    runTransaction: async (_db, action) => {
      const writes = [];
      await action(writer(writes));
      batches.push(writes);
    },
    writeBatch: () => {
      const writes = [];
      return { ...writer(writes), commit: async () => batches.push(writes) };
    },
  });
  const source = fs.readFileSync('requests.js', 'utf8');
  vm.runInContext(
    source.slice(source.indexOf('const ownerStatuses ='), source.indexOf('function displayDate')) +
      source.slice(
        source.indexOf('function requestEvent('),
        source.indexOf('function updateNotesCounter('),
      ),
    context,
  );
  await context.createRequest(identity, data);
  await context.sendDirectRequestMessage('id1', identity, 'message');
  await context.changeRequestStatus('id1', 'review');
  status = 'review';
  await context.cancelRequest('id1', 'alice');
  assert.equal(reads, shadow ? 3 : 2);
  assert.deepEqual(
    batches.map((writes) => writes.length),
    shadow ? [3, 2, 2, 2] : [2, 1, 1, 1],
  );
  for (const index of [2, 3])
    assert.equal(
      batches[index][0].fields.statusChangedAt,
      shadow || timestamps === true ? 'server-time' : undefined,
    );
  assert.equal(batches[0][1].fields.statusChangedAt, undefined);
  assert.equal(batches[1][0].fields.statusChangedAt, undefined);
  if (shadow) {
    const event = batches.map((writes) => writes.at(-1));
    assert.deepEqual(plain(event.map(({ fields }) => fields.kind)), [
      'create',
      'message',
      'status',
      'status',
    ]);
    assert.equal(batches[0][1].fields.journalVersion, 1);
    assert.equal(batches[1][0].fields.journalVersion, 1);
    for (const [i, before, after] of [
      [2, 'new', 'review'],
      [3, 'review', 'cancelled'],
    ]) {
      assert.equal(batches[i][0].fields.lastStatusEventId, event[i].path.split('/').at(-1));
      assert.deepEqual(plain(event[i].fields), {
        version: 1,
        kind: 'status',
        requestId: 'id1',
        occurredAt: 'server-time',
        before,
        after,
      });
      assert.equal(batches[i][0].fields.statusChangedAt, 'server-time');
    }
    await assert.rejects(context.changeRequestStatus('id1', 'review'), /status changed/);
    await assert.rejects(context.cancelRequest('id1', 'bob'), /no longer cancellable/);
    assert.equal(batches.length, 4);
  } else assert.ok(!JSON.stringify(batches).includes('requestEvents'));
  status = 'completed';
  await context.changeRequestStatus('id1', 'new');
  assert.equal(batches.at(-1)[0].fields.status, 'new');
  assert.equal(
    batches.at(-1)[0].fields.statusChangedAt,
    shadow || timestamps === true ? 'server-time' : undefined,
  );
  if (shadow)
    assert.deepEqual(
      [batches.at(-1)[1].fields.before, batches.at(-1)[1].fields.after],
      ['completed', 'new'],
    );
  await assert.rejects(context.changeRequestStatus('id1', 'cancelled'), /unavailable/);
  await assert.rejects(context.changeRequestStatus('id1', 'unknown'), /unavailable/);
  context.user = identity;
  await assert.rejects(context.changeRequestStatus('id1', 'new'), /unavailable/);
}

// Execute real optional callable handlers with a transaction double (no Functions deployment).
async function callable(shadow) {
  const domain = await import('../functions/domain.mjs');
  let seq = 0;
  let commits = [],
    reads = 0;
  const ref = (path) => ({
    path,
    id: path.split('/').at(-1),
    collection: (name) => ({ doc: () => ref(path + '/' + name + '/id' + ++seq) }),
  });
  const docs = new Map();
  const fakeDb = {
    collection: (name) => ({ doc: () => ref(name + '/id' + ++seq) }),
    doc: ref,
    runTransaction: async (action) => {
      const writes = [];
      const save = (target, fields) => writes.push({ target, fields });
      await action({
        get: async (target) => {
          reads++;
          return { exists: docs.has(target.path), data: () => docs.get(target.path) };
        },
        create: save,
        set: save,
      });
      commits.push(writes);
      for (const { target, fields } of writes) docs.set(target.path, fields);
    },
  };
  class HttpsError extends Error {
    constructor(code, message) {
      super(message);
      this.code = code;
    }
  }
  const context = vm.createContext({
    ...domain,
    db: fakeDb,
    process: { env: shadow ? { REQUEST_EVENT_SHADOW: 'true' } : {} },
    FieldValue: { serverTimestamp: () => 'server-time' },
    Timestamp: { fromMillis: (value) => value },
    onCall: (_options, handler) => handler,
    onRequest: (_options, handler) => handler,
    HttpsError,
  });
  const src = fs.readFileSync('functions/index.mjs', 'utf8');
  vm.runInContext(
    src
      .slice(src.indexOf('const options ='), src.indexOf('const tokenId ='))
      .replaceAll('export const ', 'var '),
    context,
  );
  const auth = { uid: 'alice', token: { email_verified: true, email: identity.email } };
  const creation = await context.createFlightRequest({ auth, data });
  const message = await context.sendRequestMessage({
    auth,
    data: { requestId: creation.id, body: 'hello' },
  });
  assert.equal(reads, 3);
  assert.deepEqual(
    commits.map((writes) => writes.length),
    shadow ? [3, 3] : [2, 2],
  );
  if (shadow) {
    const event = docs.get('requestEvents/create:' + creation.id);
    assert.deepEqual(plain(event), {
      version: 1,
      kind: 'create',
      requestId: creation.id,
      occurredAt: 'server-time',
    });
    const extra = docs.get('requestEvents/message:' + creation.id + ':' + message.id);
    assert.deepEqual(plain(extra), {
      version: 1,
      kind: 'message',
      requestId: creation.id,
      messageId: message.id,
      occurredAt: 'server-time',
    });
    assert.equal(docs.get('flightRequests/' + creation.id).journalVersion, 1);
    assert.equal(
      docs.get('flightRequests/' + creation.id + '/messages/' + message.id).journalVersion,
      1,
    );
  } else assert.ok([...docs.keys()].every((key) => !key.startsWith('requestEvents/')));
  await assert.rejects(
    context.sendRequestMessage({
      auth: { uid: 'bob', token: {} },
      data: { requestId: creation.id, body: 'forged' },
    }),
    { code: 'permission-denied' },
  );
  docs.get('flightRequests/' + creation.id).retentionClaim = 'private-token';
  await assert.rejects(
    context.sendRequestMessage({ auth, data: { requestId: creation.id, body: 'blocked' } }),
    { code: 'permission-denied' },
  );
  assert.equal(commits.length, 2);
}
(async () => {
  for (const shadow of [false, true]) {
    for (const timestamps of [undefined, false, true, 'true']) await direct(shadow, timestamps);
    await callable(shadow);
  }
  console.log(
    'PASS: request client and optional callable shadow writers, default-off reads and atomic writes',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
