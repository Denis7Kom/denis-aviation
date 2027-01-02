import assert from 'node:assert/strict';
import {
  doc,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  collection,
  deleteDoc,
  writeBatch,
  Timestamp,
  serverTimestamp,
} from 'firebase/firestore';
import { firestore } from '../../booking-service/firestore.js';
import {
  claimTerminalRequests,
  deleteClaimedRequests,
  REQUEST_RETENTION_AGE,
} from '../../booking-service/request-retention.js';

export async function assertRetentionDelete(environment, project, emulator) {
  const reads = [];
  const store = firestore({
    project,
    token: 'owner',
    endpoint: 'http://' + emulator,
    observeRead: (item) => reads.push(item),
  });
  const raw = async (path) => {
    const response = await fetch(
      `http://${emulator}/v1/projects/${project}/databases/(default)/documents/${path}`,
      { headers: { Authorization: 'Bearer owner' } },
    );
    assert.equal(response.status, 200);
    return response.json();
  };
  const path = (db, id) => doc(db, 'flightRequests', id);
  const control = (db) => doc(db, 'requestRetention/current');
  const settings = (db) => doc(db, 'bookingSettings/current');
  const thread = (db, id) => collection(db, 'flightRequests', id, 'messages');
  const docs = (fn) => environment.withSecurityRulesDisabled((context) => fn(context.firestore()));
  const old = Timestamp.fromMillis(1);
  async function seed(messageCounts) {
    await environment.clearFirestore();
    await docs(async (db) => {
      const batch = writeBatch(db);
      for (const [id, count] of Object.entries(messageCounts)) {
        batch.set(path(db, id), {
          owner: 'alice',
          status: 'completed',
          statusChangedAt: old,
          contact: 'synthetic',
        });
        for (let i = 0; i < count; i++)
          batch.set(doc(thread(db, id), 'message-' + String(i).padStart(3, '0')), {
            body: 'synthetic',
            createdAt: old,
          });
      }
      batch.set(path(db, 'active'), { status: 'new', statusChangedAt: old, owner: 'alice' });
      batch.set(doc(thread(db, 'active'), 'protected'), { body: 'protected' });
      batch.set(path(db, 'legacy'), { status: 'declined', createdAt: old, owner: 'alice' });
      batch.set(path(db, 'recent'), { status: 'declined', statusChangedAt: old, owner: 'alice' });
      batch.set(doc(db, 'requestEvents', 'keep'), { version: 1, kind: 'status', requestId: 'a' });
      batch.set(doc(db, 'requestQuotas', 'alice'), { count: 1 });
      batch.set(settings(db), { discountPercent: 70, walletNoticeVersion: 8 });
      await batch.commit();
    });
    const cutoff = Date.now() + 5;
    await new Promise((resolve) => setTimeout(resolve, 30));
    await docs(async (db) => {
      await updateDoc(path(db, 'recent'), { status: 'review' });
      await updateDoc(path(db, 'recent'), { status: 'declined' });
    });
    const now = cutoff + REQUEST_RETENTION_AGE;
    assert.deepEqual(await claimTerminalRequests(store, now, true), {
      state: 'claimed',
      claimed: Object.keys(messageCounts).length,
    });
    const receipt = await raw('requestRetention/current');
    const token = receipt.fields.token.stringValue;
    // Real same transaction write metadata must match precisely, not just milliseconds.
    for (const id of Object.keys(messageCounts))
      assert.equal((await raw('flightRequests/' + id)).updateTime, receipt.updateTime);
    return { now, token, claimUpdateTime: receipt.updateTime };
  }
  async function ack(info, override = {}) {
    await docs(async (db) =>
      updateDoc(control(db), {
        notifierAck: {
          version: 1,
          token: info.token,
          claimUpdateTime: info.claimUpdateTime,
          at: serverTimestamp(),
          ...override,
        },
      }),
    );
  }
  async function sizes(ids) {
    let result;
    await docs(async (db) => {
      result = await Promise.all(ids.map(async (id) => (await getDocs(thread(db, id))).size));
    });
    return result;
  }
  let info = await seed({ a: 65, b: 55 });
  reads.length = 0;
  assert.deepEqual(await deleteClaimedRequests(store, info.now, false, true), {
    state: 'disabled',
    messages: 0,
    parents: 0,
  });
  assert.deepEqual(await deleteClaimedRequests(store, info.now, true, false), {
    state: 'disabled',
    messages: 0,
    parents: 0,
  });
  assert.deepEqual(await deleteClaimedRequests(store, info.now, true, 'true'), {
    state: 'disabled',
    messages: 0,
    parents: 0,
  });
  assert.equal(reads.length, 0);
  assert.deepEqual(await deleteClaimedRequests(store, info.now, true, true), {
    state: 'pending',
    messages: 0,
    parents: 0,
  });
  assert.deepEqual(await sizes(['a', 'b']), [65, 55]);
  await ack(info, { token: 'wrong' });
  await assert.rejects(
    deleteClaimedRequests(store, info.now, true, true),
    /Retention deletion receipt unavailable/,
  );
  await ack(info, { claimUpdateTime: 'invalid' });
  await assert.rejects(
    deleteClaimedRequests(store, info.now, true, true),
    /Retention deletion receipt unavailable/,
  );
  await ack(info);
  // A stale exact child precondition cannot partly apply a transaction. The per-call
  // returned-message budget is shared across callback retries.
  const stale = {
    ...store,
    transaction: (run) =>
      store.transaction((tx) =>
        run({
          ...tx,
          retentionMessages: async (...args) =>
            (await tx.retentionMessages(...args)).map((row) => ({
              ...row,
              updateTime: '2000-01-01T00:00:00Z',
            })),
        }),
      ),
  };
  const failed = await deleteClaimedRequests(stale, info.now, true, true).catch((error) => error);
  assert.ok(failed instanceof Error || failed.messages === 0);
  assert.deepEqual(await sizes(['a', 'b']), [65, 55]);

  // Simulate caller crash/response loss AFTER the actual emulator commit. The
  // next invocation must see the committed bounded page, not redo or retire early.
  reads.length = 0;
  let lostCommit = false;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const response = await originalFetch(url, options);
    if (
      !lostCommit &&
      typeof url === 'string' &&
      url.startsWith('http://' + emulator + '/v1/') &&
      url.endsWith(':commit') &&
      options?.body?.includes('/messages/') &&
      response.ok
    ) {
      lostCommit = true;
      throw new Error('Synthetic lost committed response');
    }
    return response;
  };
  try {
    await assert.rejects(deleteClaimedRequests(store, info.now, true, true), {
      code: 'UNAVAILABLE',
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(lostCommit, true);
  assert.deepEqual(await sizes(['a', 'b']), [0, 20]);
  // One bounded parent batch + control/settings batch; remaining read documents are
  // at most 100 messages, no broad message text reads.
  assert.ok(reads.reduce((sum, row) => sum + row.documents, 0) <= 104);
  await docs(async (db) => {
    for (const id of ['a', 'b'])
      assert.equal((await getDoc(path(db, id))).data().retentionClaim, info.token);
    const saved = (await getDoc(control(db))).data();
    assert.equal(saved.state, 'active');
    assert.equal(saved.entries.length, 2);
    assert.equal(saved.deletedIds, undefined);
    assert.equal((await getDoc(settings(db))).data().requestRetentionRetiredVersion, undefined);
  });
  assert.deepEqual(await deleteClaimedRequests(store, info.now + 86400000, true, true), {
    state: 'partial',
    messages: 20,
    parents: 0,
  });
  assert.deepEqual(await sizes(['a', 'b']), [0, 0]);
  // Both workers can race, but only one complete retirement can delete parents.
  const results = await Promise.allSettled([
    deleteClaimedRequests(store, info.now + 2 * 86400000, true, true),
    deleteClaimedRequests(store, info.now + 2 * 86400000, true, true),
  ]);
  assert.equal(
    results.filter((result) => result.status === 'fulfilled' && result.value.state === 'retired')
      .length,
    1,
  );
  for (const result of results)
    if (result.status === 'rejected') assert.equal(result.reason.code, 'ABORTED');
  await docs(async (db) => {
    for (const id of ['a', 'b']) assert.equal((await getDoc(path(db, id))).exists(), false);
    for (const id of ['active', 'legacy', 'recent'])
      assert.ok((await getDoc(path(db, id))).exists());
    assert.equal((await getDocs(thread(db, 'active'))).size, 1);
    assert.ok((await getDoc(doc(db, 'requestEvents', 'keep'))).exists());
    assert.ok((await getDoc(doc(db, 'requestQuotas', 'alice'))).exists());
    const saved = (await getDoc(control(db))).data();
    assert.equal(saved.state, 'idle');
    assert.equal(saved.token, info.token);
    assert.deepEqual(
      saved.entries.map((row) => row.id),
      ['a', 'b'],
    );
    assert.deepEqual(saved.deletedIds, ['a', 'b']);
    assert.equal(saved.notifierAck.claimUpdateTime, info.claimUpdateTime);
    assert.ok(saved.retiredAt.toMillis() >= saved.notifierAck.at.toMillis());
    const policy = (await getDoc(settings(db))).data();
    assert.equal(policy.requestRetentionVersion, 1);
    assert.equal(policy.requestRetentionRetiredVersion, 1);
    assert.equal(policy.discountPercent, 70);
    assert.equal(policy.walletNoticeVersion, 8);
    await setDoc(path(db, 'a'), { status: 'new', owner: 'alice', createdAt: serverTimestamp() });
    await setDoc(doc(thread(db, 'a'), 'new-message'), { body: 'new' });
  });
  assert.deepEqual(await deleteClaimedRequests(store, info.now + 3 * 86400000, true, true), {
    state: 'idle',
    messages: 0,
    parents: 0,
  });
  await docs(async (db) => {
    assert.equal((await getDoc(path(db, 'a'))).data().status, 'new');
    assert.equal((await getDocs(thread(db, 'a'))).size, 1);
  });

  // Independent batch: any missing/changed parent prevents ALL child removals,
  // even a privileged status restoration or unrelated comment changes updateTime.
  info = await seed({ a: 1, b: 1 });
  await ack(info);
  await docs(async (db) => updateDoc(path(db, 'a'), { status: 'new' }));
  await assert.rejects(
    deleteClaimedRequests(store, info.now, true, true),
    /Retention deletion parent changed/,
  );
  await docs(async (db) => updateDoc(path(db, 'a'), { status: 'completed', statusChangedAt: old }));
  await assert.rejects(
    deleteClaimedRequests(store, info.now, true, true),
    /Retention deletion parent changed/,
  );
  assert.deepEqual(await sizes(['a', 'b']), [1, 1]);
  await docs(async (db) => deleteDoc(path(db, 'a')));
  await assert.rejects(
    deleteClaimedRequests(store, info.now, true, true),
    /Retention deletion parent changed/,
  );
  assert.deepEqual(await sizes(['a', 'b']), [1, 1]);
  await docs(async (db) => {
    assert.equal((await getDoc(path(db, 'b'))).data().retentionClaim, info.token);
    assert.equal((await getDoc(control(db))).data().state, 'active');
    assert.equal((await getDoc(settings(db))).data().requestRetentionRetiredVersion, undefined);
  });
  console.log(
    'PASS: real Firestore exact claim metadata, gated bounded child deletion, lost commit response/multi-day resume, stale rollback, concurrent all-empty atomic retirement, changed/missing/recreated guards and unrelated retention',
  );
}
