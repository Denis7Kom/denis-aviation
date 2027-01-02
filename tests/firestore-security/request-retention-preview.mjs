import assert from 'node:assert/strict';
import { doc, setDoc, updateDoc, getDoc, Timestamp, writeBatch } from 'firebase/firestore';
import { firestore } from '../../booking-service/firestore.js';
import { bookingApi } from '../../booking-service/worker.js';
import { REQUEST_RETENTION_AGE } from '../../booking-service/request-retention.js';

// A fresh isolated emulator collection tests actual aggregation/query and raw metadata.
export async function assertRetentionPreview(environment, project, emulator) {
  await environment.clearFirestore();
  const old = Timestamp.fromMillis(Date.now() - 60000);
  const path = (db, id) => doc(db, 'flightRequests', id);
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const [id, status] of [
      ['declined', 'declined'],
      ['completed', 'completed'],
      ['cancelled', 'cancelled'],
      ['active', 'review'],
    ])
      await setDoc(path(db, id), {
        status,
        statusChangedAt: old,
        owner: 'synthetic-private-owner',
        contact: 'never expose',
      });
    await setDoc(path(db, 'legacy'), { status: 'declined', createdAt: old });
    await setDoc(path(db, 'claimed'), {
      status: 'declined',
      statusChangedAt: old,
      retentionClaim: 'synthetic',
    });
  });
  const cutoff = Date.now() + 5;
  await new Promise((resolve) => setTimeout(resolve, 30));
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(path(db, 'recent-update'), { status: 'completed', statusChangedAt: old });
    await setDoc(path(db, 'boundary'), {
      status: 'completed',
      statusChangedAt: Timestamp.fromMillis(cutoff),
    });
    await setDoc(path(db, 'recent-status'), {
      status: 'cancelled',
      statusChangedAt: Timestamp.fromMillis(cutoff + 1),
    });
  });
  let connected = 0;
  const reads = [];
  const api = bookingApi({
    connect: async (_env, observe) => {
      connected++;
      return firestore({
        project,
        token: 'owner',
        endpoint: 'http://' + emulator,
        observeRead: (item) => {
          reads.push(item);
          observe?.(item);
        },
      });
    },
    authenticate: async (uid) => ({ uid, owner: uid === 'owner' }),
    now: () => cutoff + REQUEST_RETENTION_AGE,
  });
  const call = (uid, enabled = true) =>
    api(
      new Request('https://booking.example/admin/request-retention/preview', {
        headers: uid ? { authorization: 'Bearer ' + uid } : {},
      }),
      enabled ? { REQUEST_RETENTION_PREVIEW: 'true' } : {},
    );
  assert.equal((await call(null)).status, 401);
  assert.equal((await call('staff')).status, 403);
  assert.deepEqual(await (await call('owner', false)).json(), { configured: false });
  assert.equal(connected, 0);
  const first = await call('owner');
  assert.equal(first.status, 200);
  const data = await first.json();
  assert.deepEqual(data, {
    configured: true,
    checkedAt: cutoff + REQUEST_RETENTION_AGE,
    cutoff,
    candidates: 5,
    countCapped: false,
    sampleLimit: 20,
    sampled: 5,
    verified: 3,
    excluded: 2,
    complete: true,
  });
  assert.deepEqual(
    reads.map(({ documents, estimatedReads }) => [documents, estimatedReads]),
    [
      [0, 1],
      [5, 5],
    ],
  );
  // Reopening, even between dry runs, is never acted upon: there is no write path here.
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await updateDoc(path(db, 'declined'), { status: 'new' });
    assert.equal((await getDoc(path(db, 'completed'))).exists(), true);
  });
  const second = await (await call('owner')).json();
  assert.deepEqual([second.candidates, second.verified], [4, 2]);
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    for (let i = 0; i < 102; i++)
      batch.set(path(db, `capped-${i}`), { status: 'declined', statusChangedAt: old });
    await batch.commit();
  });
  reads.length = 0;
  const capped = await (await call('owner')).json();
  assert.deepEqual(
    [capped.candidates, capped.countCapped, capped.sampled, capped.complete],
    [101, true, 20, false],
  );
  assert.deepEqual(
    reads.map(({ documents, estimatedReads }) => [documents, estimatedReads]),
    [
      [0, 1],
      [20, 20],
    ],
  );
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    assert.ok((await getDoc(path(db, 'capped-101'))).exists());
  });
  console.log(
    'PASS: real Firestore bounded retention aggregate and metadata guard, read-only snapshot, strict cutoff, legacy/reopen/cap and owner-only disabled preview',
  );
}
