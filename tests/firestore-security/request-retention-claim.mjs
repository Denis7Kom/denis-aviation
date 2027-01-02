import assert from 'node:assert/strict';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  doc,
  setDoc,
  updateDoc,
  getDoc,
  Timestamp,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { firestore } from '../../booking-service/firestore.js';
import {
  REQUEST_RETENTION_AGE,
  claimTerminalRequests,
} from '../../booking-service/request-retention.js';

export async function assertRetentionClaim(environment, project, emulator, actors) {
  await environment.clearFirestore();
  const old = Timestamp.fromMillis(Date.now() - 60000);
  const older = Timestamp.fromMillis(Date.now() - 120000);
  const path = (db, id) => doc(db, 'flightRequests', id);
  const control = (db) => doc(db, 'requestRetention/current');
  const settings = (db) => doc(db, 'bookingSettings/current');
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    for (let i = 0; i < 11; i++)
      batch.set(path(db, 'eligible-' + String(i).padStart(2, '0')), {
        status: ['declined', 'completed', 'cancelled'][i % 3],
        statusChangedAt: old,
        owner: 'alice',
        contact: 'synthetic-only',
      });
    batch.set(path(db, 'active'), { status: 'new', statusChangedAt: old, owner: 'alice' });
    batch.set(path(db, 'legacy'), { status: 'declined', createdAt: old, owner: 'alice' });
    batch.set(path(db, 'reopened'), { status: 'declined', statusChangedAt: old, owner: 'alice' });
    batch.set(path(db, 'existing-claim'), {
      status: 'declined',
      statusChangedAt: old,
      retentionClaim: null,
      owner: 'alice',
    });
    batch.set(settings(db), { discountPercent: 70, walletNoticeVersion: 5 });
    await batch.commit();
    await updateDoc(path(db, 'reopened'), { status: 'new' });
  });
  const cutoff = Date.now() + 5;
  await new Promise((resolve) => setTimeout(resolve, 30));
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = writeBatch(db);
    for (let i = 0; i < 20; i++)
      batch.set(path(db, 'recent-' + i), {
        status: 'declined',
        statusChangedAt: older,
        owner: 'alice',
      });
    batch.set(path(db, 'boundary'), {
      status: 'declined',
      statusChangedAt: Timestamp.fromMillis(cutoff),
      owner: 'alice',
    });
    await batch.commit();
  });
  const reads = [];
  const store = firestore({
    project,
    token: 'owner',
    endpoint: 'http://' + emulator,
    observeRead: (item) => reads.push(item),
  });
  const now = cutoff + REQUEST_RETENTION_AGE;
  assert.deepEqual(await claimTerminalRequests(store, now, false), {
    state: 'disabled',
    claimed: 0,
  });
  assert.equal(reads.length, 0);
  // A full page of stale-status/recent-update documents must not starve the next page.
  assert.deepEqual(await claimTerminalRequests(store, now, true), { state: 'idle', claimed: 0 });
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    assert.equal((await getDoc(control(db))).data().state, 'idle');
    assert.equal((await getDoc(settings(db))).data().requestRetentionVersion, undefined);
  });
  assert.deepEqual(await claimTerminalRequests(store, now, true), {
    state: 'claimed',
    claimed: 10,
  });
  const [alice, admin, bob, guest] = actors;
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const current = (await getDoc(control(db))).data();
    const policy = (await getDoc(settings(db))).data();
    assert.equal(current.state, 'active');
    assert.equal(current.version, 1);
    assert.ok(current.claimedAt instanceof Timestamp);
    assert.equal(current.entries.length, 10);
    assert.equal(policy.requestRetentionVersion, 1);
    assert.equal(policy.discountPercent, 70);
    assert.equal(policy.walletNoticeVersion, 5);
    for (const entry of current.entries) {
      assert.deepEqual(
        Object.keys(entry).sort(),
        ['id', 'status', 'statusChangedAt', 'updateTime'].sort(),
      );
      const request = (await getDoc(path(db, entry.id))).data();
      assert.equal(request.retentionClaim, current.token);
      assert.equal(request.status, entry.status);
      assert.equal(request.statusChangedAt.toMillis(), old.toMillis());
      assert.equal(request.contact, 'synthetic-only');
      assert.ok(Date.parse(entry.updateTime) < cutoff);
    }
    for (const id of ['eligible-10', 'legacy', 'active', 'reopened', 'recent-0', 'boundary'])
      assert.equal((await getDoc(path(db, id))).data().retentionClaim, undefined);
    assert.equal((await getDoc(path(db, 'existing-claim'))).data().retentionClaim, null);
  });
  reads.length = 0;
  assert.deepEqual(await claimTerminalRequests(store, now, true), { state: 'pending', claimed: 0 });
  assert.deepEqual(
    reads.map(({ documents, estimatedReads }) => [documents, estimatedReads]),
    [[2, 2]],
  );
  for (const actor of [alice, admin, bob, guest]) {
    await assertFails(getDoc(control(actor)));
    await assertFails(setDoc(control(actor), { state: 'idle' }));
  }
  await assertSucceeds(getDoc(path(alice, 'eligible-00')));
  await assertSucceeds(getDoc(path(admin, 'eligible-00')));
  await assertFails(
    updateDoc(path(admin, 'eligible-00'), { status: 'new', statusChangedAt: serverTimestamp() }),
  );
  await assertFails(updateDoc(path(admin, 'eligible-00'), { status: 'new' }));
  await assertFails(updateDoc(path(admin, 'eligible-00'), { adminComment: 'new comment' }));
  await assertFails(updateDoc(path(admin, 'eligible-00'), { retentionClaim: null }));
  await assertFails(updateDoc(path(admin, 'eligible-10'), { retentionClaim: 'forged' }));
  for (const [actor, uid, role] of [
    [alice, 'alice', 'client'],
    [admin, 'admin', 'admin'],
  ]) {
    await assertFails(
      setDoc(doc(actor, 'flightRequests/eligible-00/messages/blocked'), {
        authorUid: uid,
        authorRole: role,
        body: 'test',
        createdAt: serverTimestamp(),
      }),
    );
    await assertSucceeds(
      setDoc(doc(actor, 'flightRequests/eligible-10/messages/' + uid), {
        authorUid: uid,
        authorRole: role,
        body: 'test',
        createdAt: serverTimestamp(),
      }),
    );
  }
  await assertSucceeds(
    updateDoc(path(admin, 'eligible-10'), { status: 'review', statusChangedAt: serverTimestamp() }),
  );
  // A corrupt/mismatched control cannot create another batch or advance the marker.
  await environment.withSecurityRulesDisabled(async (context) => {
    await updateDoc(settings(context.firestore()), { requestRetentionVersion: 2 });
  });
  await assert.rejects(claimTerminalRequests(store, now, true), /Retention control unavailable/);
  // Actual competing transactions share one batch; a retry may be a transient provider abort
  // but must never increment the marker twice. Also exercise the exact updateTime write guard.
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(path(context.firestore(), 'race'), {
      status: 'completed',
      statusChangedAt: old,
      owner: 'alice',
    });
  });
  const raceNow = Date.now() + 1000 + REQUEST_RETENTION_AGE;
  const stale = {
    ...store,
    transaction: (run) =>
      store.transaction((tx) =>
        run({
          ...tx,
          retentionClaimPage: async (...args) =>
            (await tx.retentionClaimPage(...args)).map((row) => ({
              ...row,
              updateTime: '2000-01-01T00:00:00Z',
            })),
        }),
      ),
  };
  await assert.rejects(claimTerminalRequests(stale, raceNow, true));
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    assert.equal((await getDoc(control(db))).exists(), false);
    assert.equal((await getDoc(settings(db))).exists(), false);
    assert.equal((await getDoc(path(db, 'race'))).data().retentionClaim, undefined);
  });
  const contenders = await Promise.allSettled([
    claimTerminalRequests(store, raceNow, true),
    claimTerminalRequests(store, raceNow, true),
  ]);
  assert.equal(
    contenders.filter((result) => result.status === 'fulfilled' && result.value.claimed === 1)
      .length,
    1,
  );
  for (const result of contenders) {
    if (result.status === 'rejected') assert.equal(result.reason.code, 'ABORTED');
    else assert.ok(['claimed', 'pending'].includes(result.value.state));
  }
  assert.deepEqual(await claimTerminalRequests(store, raceNow, true), {
    state: 'pending',
    claimed: 0,
  });
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    assert.equal((await getDoc(control(db))).data().entries.length, 1);
    assert.equal((await getDoc(settings(db))).data().requestRetentionVersion, 1);
  });
  console.log(
    'PASS: real Firestore bounded terminal claim, exact metadata, cursor progress, active batch, private control, post-claim permissions and no deletion',
  );
}
