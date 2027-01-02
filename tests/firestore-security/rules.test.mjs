import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  query,
  setLogLevel,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  runTransaction,
  writeBatch,
} from 'firebase/firestore';

import { assertLifecyclePolicies } from './lifecycle-rules.mjs';
import { assertBookingTransactions } from './booking-transactions.mjs';
import { assertRetentionPreview } from './request-retention-preview.mjs';
import { assertRetentionClaim } from './request-retention-claim.mjs';
import { assertRetentionAck } from './request-retention-ack.mjs';
import { assertRetentionAckProvider } from './request-retention-ack-provider.mjs';
import { assertRetentionDelete } from './request-retention-delete.mjs';
import { assertDailyRewardQuery } from './daily-reward-query.mjs';
import { bookingApi } from '../../booking-service/worker.js';
import { firestore } from '../../booking-service/firestore.js';

const projectId = 'demo-denis-aviation-rules';
// Expected permission denials are checked explicitly and need not flood the test output.
setLogLevel('silent');
const emulator = process.env.FIRESTORE_EMULATOR_HOST || '';
if (!/^(?:127\.0\.0\.1|localhost):\d+$/.test(emulator)) {
  throw new Error('A local Firestore emulator is required; production is never used.');
}
const environment = await initializeTestEnvironment({
  projectId,
  firestore: {
    rules: await readFile(new URL('../../firestore.rules', import.meta.url), 'utf8'),
  },
});
const google = (email) => ({
  email,
  email_verified: true,
  firebase: { sign_in_provider: 'google.com' },
});
const alice = environment
  .authenticatedContext('alice', google('alice@example.invalid'))
  .firestore();
const bob = environment.authenticatedContext('bob', google('bob@example.invalid')).firestore();
const noEmail = environment.authenticatedContext('no-email', {}).firestore();
const admin = environment
  .authenticatedContext('admin', google('deniska7best@gmail.com'))
  .firestore();
const notVerified = environment
  .authenticatedContext('not-verified', {
    ...google('deniska7best@gmail.com'),
    email_verified: false,
  })
  .firestore();
const wrongProvider = environment
  .authenticatedContext('password-login', {
    ...google('deniska7best@gmail.com'),
    firebase: { sign_in_provider: 'password' },
  })
  .firestore();
const guest = environment.unauthenticatedContext().firestore();
const path = (db, id) => doc(db, 'flightRequests', id);
const request = (owner, status = 'new') => ({
  owner,
  ownerEmail: `${owner}@example.invalid`,
  type: 'flight',
  network: 'VATSIM',
  date: '2030-01-01',
  time: '12:00',
  timezone: 'UTC',
  callsign: 'TEST1',
  route: 'UUEE LIRN',
  contact: 'test@example.invalid',
  notes: '',
  status,
  createdAt: Timestamp.fromDate(new Date('2026-01-01T00:00:00Z')),
});

async function create(ref, data, event) {
  const db = ref.firestore;
  const quota = doc(db, 'requestQuotas', data.owner);
  return runTransaction(db, async (tx) => {
    const previous = await tx.get(quota);
    const old = previous.exists() ? previous.data() : null;
    const sameDay =
      old?.updatedAt?.toDate().toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
    tx.set(quota, {
      count: sameDay ? old.count + 1 : 1,
      updatedAt: serverTimestamp(),
      requestId: ref.id,
    });
    tx.set(ref, data);
    if (event) tx.set(doc(db, 'requestEvents', event.id), event.data);
  });
}

try {
  await assertBookingTransactions(environment, projectId, emulator);
  await environment.clearFirestore();
  for (const [collection, id] of [
    ['reservationUsers/alice/wallet', 'current'],
    ['reservationUsers/alice/walletEvents', 'opening'],
    ['reservationUsers/alice/holds', 'hold'],
    ['skyclubPending', 'hold'],
    ['bookingMaintenance', 'skyclubSettlement'],
  ]) {
    for (const db of [alice, bob, admin, guest]) {
      await assertFails(getDoc(doc(db, collection, id)));
      await assertFails(setDoc(doc(db, collection, id), { sm: 999 }));
    }
  }

  await assertLifecyclePolicies(admin, alice, guest);
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'reservationUsers', 'alice', 'tickets', 'sample'), {
      passenger: 'Private passenger',
    });
    await setDoc(doc(db, 'reservationFlights', 'flight-1', 'seats', '11A'), { seat: '11A' });
    await setDoc(doc(db, 'cabinOccupancy', 'flight-1'), { ready: true, occupied: ['11A'] });
    await setDoc(doc(db, 'reservationContacts', 'contact-1'), {
      email: 'private@example.invalid',
    });
    await setDoc(doc(db, 'reservationBookings', 'booking-1'), { uid: 'alice' });
    await setDoc(doc(db, 'publicPassengers', 'alice'), { nickname: 'Aviator' });
    await setDoc(doc(db, 'reservationUsers', 'alice', 'journeys', 'flight-1'), {
      durationMs: 3600000,
    });
    await setDoc(doc(db, 'reservationUsers', 'alice', 'ledger', 'flight-1-1'), {
      action: 'credit',
    });
  });
  for (const db of [alice, bob, admin, guest]) {
    await assertFails(getDocs(collection(db, 'cabinOccupancy')));
    for (const parts of [
      ['reservationUsers', 'alice', 'tickets', 'sample'],
      ['reservationFlights', 'flight-1', 'seats', '11A'],
      ['cabinOccupancy', 'flight-1'],
      ['reservationContacts', 'contact-1'],
      ['reservationBookings', 'booking-1'],
      ['publicPassengers', 'alice'],
      ['topHidden', 'alice'],
      ['adminLog', 'entry-1'],
      ['liveFlightManual', 'current'],
      ['flightSchedule', 'current'],
      ['flightTemplates', 'current'],
      ['fleet', 'current'],
      ['flightBriefings', 'pilot'],
      ['flightLog', 'current'],
      ['flightTracks', 'index'],
      ['virtualEconomy', 'current'],
      ['destinationVote', 'current'],
      ['reservationUsers', 'alice', 'votes', 'current'],
      ['reservationUsers', 'alice', 'journeys', 'flight-1'],
      ['reservationUsers', 'alice', 'ledger', 'flight-1-1'],
    ]) {
      await assertFails(getDoc(doc(db, ...parts)));
      await assertFails(setDoc(doc(db, ...parts), { probe: true }));
    }
  }
  const publicId = crypto.randomUUID(),
    expiredId = crypto.randomUUID(),
    malformedId = crypto.randomUUID(),
    extraId = crypto.randomUUID();
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const projection = {
      schema: 1,
      rollout: crypto.randomUUID(),
      token: crypto.randomUUID(),
      aircraft: 'A321',
      family: 'A321',
      layoutVersion: 6,
      generation: '',
      cabinEpoch: crypto.randomUUID(),
      revision: 1,
      ready: true,
      occupied: ['12A'],
      expiresAt: Timestamp.fromMillis(Date.now() + 3600000),
    };
    await setDoc(doc(db, 'bookingPublicCabins', publicId), projection);
    await setDoc(doc(db, 'bookingPublicCabins', expiredId), {
      ...projection,
      expiresAt: Timestamp.fromMillis(0),
    });
    await setDoc(doc(db, 'bookingPublicCabins', malformedId), {
      ...projection,
      occupied: ['PRIVATE NAME'],
    });
    await setDoc(doc(db, 'bookingPublicCabins', extraId), { ...projection, name: 'PRIVATE' });
    await setDoc(doc(db, 'bookingPublicState', 'current'), {
      schema: 1,
      epoch: projection.rollout,
      revision: crypto.randomUUID(),
      ready: true,
    });
  });
  for (const db of [alice, bob, admin, guest]) {
    await assertSucceeds(getDoc(doc(db, 'bookingPublicCabins', publicId)));
    await assertSucceeds(getDoc(doc(db, 'bookingPublicState', 'current')));
    await assertFails(getDocs(collection(db, 'bookingPublicCabins')));
    await assertFails(getDocs(collection(db, 'bookingPublicState')));
    await assertFails(setDoc(doc(db, 'bookingPublicCabins', publicId), { occupied: [] }));
    await assertFails(setDoc(doc(db, 'bookingPublicState', 'current'), { ready: false }));
    for (const [label, id] of [
      ['expired', expiredId],
      ['malformed', malformedId],
      ['extra', extraId],
    ]) {
      try {
        await assertFails(getDocFromServer(doc(db, 'bookingPublicCabins', id)));
      } catch (error) {
        throw new Error('Public cabin denial failed: ' + label, { cause: error });
      }
    }
  }
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const status of ['new', 'review', 'confirmed', 'declined', 'completed', 'cancelled']) {
      await setDoc(path(db, `alice-${status}`), request('alice', status));
    }
    await setDoc(path(db, 'bob-new'), request('bob'));
    await setDoc(path(db, 'no-email-new'), request('no-email'));
  });

  await assertSucceeds(
    create(path(alice, 'valid'), { ...request('alice'), createdAt: serverTimestamp() }),
  );
  await assertSucceeds(
    create(path(alice, 'without-contact'), {
      ...request('alice'),
      contact: '',
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    create(path(alice, 'invalid-contact-type'), {
      ...request('alice'),
      contact: 123,
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    create(path(alice, 'contact-too-long'), {
      ...request('alice'),
      contact: 'a'.repeat(121),
      createdAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    create(path(alice, 'valid-boundary'), {
      ...request('alice'),
      date: '2030-12-31',
      time: '23:59',
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    create(path(guest, 'anonymous'), { ...request('alice'), createdAt: serverTimestamp() }),
  );
  await assertFails(
    create(path(bob, 'forged-owner'), { ...request('alice'), createdAt: serverTimestamp() }),
  );
  await assertFails(create(path(alice, 'forged-time'), request('alice')));
  await assertFails(
    create(path(alice, 'forged-email'), {
      ...request('alice'),
      ownerEmail: 'bob@example.invalid',
      createdAt: serverTimestamp(),
    }),
  );
  const { ownerEmail: ignoredEmail, ...missingEmail } = request('alice');
  await assertFails(
    create(path(alice, 'missing-email'), { ...missingEmail, createdAt: serverTimestamp() }),
  );
  await assertFails(
    create(path(noEmail, 'no-email-create'), {
      ...request('no-email'),
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    create(path(notVerified, 'unverified-email'), {
      ...request('not-verified'),
      ownerEmail: 'deniska7best@gmail.com',
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    create(path(alice, 'extra-field'), {
      ...request('alice'),
      createdAt: serverTimestamp(),
      role: 'admin',
    }),
  );
  await assertFails(
    create(path(alice, 'wrong-status'), {
      ...request('alice', 'confirmed'),
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    create(path(alice, 'wrong-type'), {
      ...request('alice'),
      type: 'other',
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    create(path(alice, 'long-notes'), {
      ...request('alice'),
      notes: 'a'.repeat(501),
      createdAt: serverTimestamp(),
    }),
  );
  for (const [id, date, time] of [
    ['invalid-month', '2030-13-01', '12:00'],
    ['invalid-day', '2030-12-32', '12:00'],
    ['invalid-hour', '2030-12-01', '24:00'],
    ['invalid-minute', '2030-12-01', '12:60'],
  ]) {
    await assertFails(
      create(path(alice, id), {
        ...request('alice'),
        date,
        time,
        createdAt: serverTimestamp(),
      }),
    );
  }

  await assertSucceeds(getDoc(path(alice, 'alice-new')));
  await assertSucceeds(getDoc(path(noEmail, 'no-email-new')));
  await assertFails(getDoc(path(bob, 'alice-new')));
  await assertFails(getDoc(path(guest, 'alice-new')));
  await assertSucceeds(
    getDocs(query(collection(alice, 'flightRequests'), where('owner', '==', 'alice'))),
  );
  await assertFails(getDocs(collection(alice, 'flightRequests')));
  await assertSucceeds(getDocs(collection(admin, 'flightRequests')));
  await assertFails(getDoc(path(notVerified, 'alice-new')));
  await assertFails(getDoc(path(wrongProvider, 'alice-new')));

  await assertFails(updateDoc(path(alice, 'alice-new'), { adminComment: 'forged' }));
  await assertFails(updateDoc(path(bob, 'alice-new'), { adminComment: 'forged' }));
  await assertFails(updateDoc(path(notVerified, 'alice-new'), { adminComment: 'forged' }));
  await assertFails(updateDoc(path(admin, 'alice-new'), { adminComment: 'x'.repeat(501) }));
  await assertFails(updateDoc(path(admin, 'alice-new'), { adminComment: 42 }));
  await assertFails(
    updateDoc(path(admin, 'alice-new'), { adminComment: 'hello', status: 'confirmed' }),
  );
  await assertSucceeds(updateDoc(path(admin, 'alice-new'), { adminComment: 'hello' }));
  assert.equal((await getDoc(path(alice, 'alice-new'))).data().adminComment, 'hello');
  await assertSucceeds(updateDoc(path(admin, 'alice-cancelled'), { adminComment: 'closed' }));
  await assertSucceeds(updateDoc(path(admin, 'alice-new'), { adminComment: '' }));
  await assertFails(updateDoc(path(bob, 'alice-new'), { status: 'cancelled' }));
  await assertFails(updateDoc(path(guest, 'alice-new'), { status: 'cancelled' }));
  await assertFails(updateDoc(path(alice, 'alice-new'), { route: 'altered' }));
  await assertFails(updateDoc(path(alice, 'alice-new'), { ownerEmail: 'bob@example.invalid' }));
  await assertFails(updateDoc(path(admin, 'alice-new'), { ownerEmail: 'bob@example.invalid' }));
  await assertFails(updateDoc(path(alice, 'alice-new'), { status: 'confirmed' }));
  await assertFails(updateDoc(path(alice, 'alice-new'), { status: 'cancelled', owner: 'bob' }));
  await assertFails(
    updateDoc(path(alice, 'alice-new'), { status: 'cancelled', contact: 'altered' }),
  );
  await assertFails(updateDoc(path(alice, 'alice-declined'), { status: 'cancelled' }));
  await assertFails(updateDoc(path(alice, 'alice-completed'), { status: 'cancelled' }));
  await assertFails(deleteDoc(path(alice, 'alice-new')));
  for (const status of ['new', 'review', 'confirmed']) {
    await assertSucceeds(updateDoc(path(alice, `alice-${status}`), { status: 'cancelled' }));
    assert.equal((await getDoc(path(alice, `alice-${status}`))).data().status, 'cancelled');
  }
  await assertFails(updateDoc(path(alice, 'alice-new'), { status: 'new' }));
  await assertFails(updateDoc(path(admin, 'alice-cancelled'), { status: 'new' }));
  await assertFails(updateDoc(path(admin, 'bob-new'), { status: 'confirmed', owner: 'admin' }));
  await assertFails(updateDoc(path(notVerified, 'bob-new'), { status: 'review' }));
  await assertFails(updateDoc(path(wrongProvider, 'bob-new'), { status: 'review' }));
  await assertSucceeds(updateDoc(path(noEmail, 'no-email-new'), { status: 'cancelled' }));
  // DA-FR-338: exactly all 20 distinct owner transitions, no cancellation or unknown state.
  const ownerStates = ['new', 'review', 'confirmed', 'declined', 'completed'];
  const allStates = [...ownerStates, 'cancelled', 'unknown'];
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const before of allStates)
      for (const after of allStates)
        await setDoc(path(db, `status-${before}-${after}`), request('bob', before));
    await setDoc(doc(db, 'staff/current'), {
      people: [{ uid: 'staff-member', name: 'Staff', rights: ['requests'], since: 1 }],
    });
    await setDoc(path(db, 'admin-own-new'), request('admin'));
  });
  const staffClient = environment
    .authenticatedContext('staff-member', google('staff@example.invalid'))
    .firestore();
  for (const before of allStates)
    for (const after of allStates) {
      const id = `status-${before}-${after}`;
      const allowed =
        ownerStates.includes(before) && ownerStates.includes(after) && before !== after;
      if (before !== after) await assertFails(updateDoc(path(staffClient, id), { status: after }));
      await (allowed ? assertSucceeds : assertFails)(updateDoc(path(admin, id), { status: after }));
    }
  // New server-timestamp-only mutations obey exactly the old transition permissions.
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const before of allStates)
      for (const after of allStates)
        await setDoc(path(db, `timed-${before}-${after}`), request('bob', before));
    for (const before of ['new', 'review', 'confirmed', 'declined', 'completed', 'cancelled'])
      await setDoc(path(db, `timed-passenger-${before}`), request('alice', before));
    await setDoc(path(db, 'timed-reopen'), {
      ...request('alice', 'declined'),
      statusChangedAt: Timestamp.fromMillis(1),
    });
    await setDoc(path(db, 'timed-legacy'), request('alice', 'new'));
  });
  const timed = (actor, id, status) =>
    updateDoc(path(actor, id), { status, statusChangedAt: serverTimestamp() });
  for (const before of allStates)
    for (const after of allStates) {
      const id = `timed-${before}-${after}`;
      const allowed =
        ownerStates.includes(before) && ownerStates.includes(after) && before !== after;
      if (before !== after) await assertFails(timed(staffClient, id, after));
      await (allowed ? assertSucceeds : assertFails)(timed(admin, id, after));
      if (allowed) assert.ok((await getDoc(path(admin, id))).data().statusChangedAt.toMillis() > 1);
    }
  for (const before of ['new', 'review', 'confirmed', 'declined', 'completed', 'cancelled']) {
    const id = `timed-passenger-${before}`;
    await assertFails(timed(bob, id, 'cancelled'));
    const allowed = ['new', 'review', 'confirmed'].includes(before);
    await (allowed ? assertSucceeds : assertFails)(timed(alice, id, 'cancelled'));
    if (allowed) assert.ok((await getDoc(path(alice, id))).data().statusChangedAt.toMillis() > 1);
  }
  const reopening = path(admin, 'timed-reopen');
  await assertFails(
    updateDoc(reopening, { status: 'new', statusChangedAt: Timestamp.fromMillis(2) }),
  );
  await assertFails(updateDoc(reopening, { status: 'new', statusChangedAt: '2026-01-01' }));
  await assertFails(updateDoc(reopening, { status: 'new', statusChangedAt: null }));
  await assertFails(updateDoc(reopening, { status: 'new', statusChangedAt: deleteField() }));
  await assertFails(
    updateDoc(reopening, { status: 'declined', statusChangedAt: serverTimestamp() }),
  );
  await assertFails(updateDoc(reopening, { statusChangedAt: serverTimestamp() }));
  await assertFails(
    updateDoc(reopening, {
      status: 'new',
      statusChangedAt: serverTimestamp(),
      adminComment: 'mixed',
    }),
  );
  await assertFails(
    updateDoc(reopening, {
      status: 'new',
      statusChangedAt: serverTimestamp(),
      lastStatusEventId: 'forged',
    }),
  );
  await assertSucceeds(timed(admin, 'timed-reopen', 'new'));
  const reopenedAt = (await getDoc(reopening)).data().statusChangedAt;
  assert.ok(reopenedAt.toMillis() > 1);
  await assertSucceeds(timed(admin, 'timed-reopen', 'completed'));
  const terminalAt = (await getDoc(reopening)).data().statusChangedAt;
  assert.ok(terminalAt.toMillis() >= reopenedAt.toMillis());
  await assertSucceeds(updateDoc(reopening, { adminComment: 'not a transition' }));
  assert.ok((await getDoc(reopening)).data().statusChangedAt.isEqual(terminalAt));
  await assertFails(updateDoc(reopening, { statusChangedAt: deleteField() }));
  // Old browser writes remain legal but never invent a timestamp or move the last recorded one.
  await assertSucceeds(updateDoc(path(admin, 'timed-legacy'), { status: 'declined' }));
  assert.equal((await getDoc(path(admin, 'timed-legacy'))).data().statusChangedAt, undefined);
  await assertSucceeds(updateDoc(reopening, { status: 'review' }));
  assert.ok((await getDoc(reopening)).data().statusChangedAt.isEqual(terminalAt));
  await assertFails(updateDoc(path(admin, 'bob-new'), { status: 'cancelled' }));
  await assertSucceeds(updateDoc(path(admin, 'admin-own-new'), { status: 'cancelled' }));
  await assertFails(updateDoc(path(admin, 'admin-own-new'), { status: 'completed' }));
  await assertFails(deleteDoc(path(admin, 'bob-new')));
  await assertFails(getDoc(doc(alice, 'other', 'private')));

  // Calendar validation also applies to direct requests.
  const calendar = environment
    .authenticatedContext('calendar', google('calendar@example.invalid'))
    .firestore();
  for (const date of ['2030-02-31', '2030-02-29', '2100-02-29', '2030-04-31']) {
    await assertFails(
      create(path(calendar, 'invalid-' + date), {
        ...request('calendar'),
        date,
        createdAt: serverTimestamp(),
      }),
    );
  }
  await assertSucceeds(
    create(path(calendar, 'leap-year'), {
      ...request('calendar'),
      date: '2032-02-29',
      createdAt: serverTimestamp(),
    }),
  );

  // Atomic quota enforcement, including bypass attempts and a new UTC day.
  const limited = environment
    .authenticatedContext('limited', google('limited@example.invalid'))
    .firestore();
  for (let i = 0; i < 5; i++) {
    await assertSucceeds(
      create(path(limited, `daily-${i}`), {
        ...request('limited'),
        createdAt: serverTimestamp(),
      }),
    );
  }
  await assertFails(
    create(path(limited, 'daily-six'), { ...request('limited'), createdAt: serverTimestamp() }),
  );
  await assertFails(
    setDoc(path(limited, 'without-quota'), {
      ...request('limited'),
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(limited, 'requestQuotas', 'limited'), {
      count: 0,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(deleteDoc(doc(limited, 'requestQuotas', 'limited')));
  await assertFails(getDoc(doc(bob, 'requestQuotas', 'limited')));
  await assertFails(
    setDoc(doc(bob, 'requestQuotas', 'limited'), {
      count: 1,
      updatedAt: serverTimestamp(),
      requestId: 'fake',
    }),
  );
  await environment.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'requestQuotas', 'limited'), {
      updatedAt: Timestamp.fromMillis(Date.now() - 86400000),
    });
  });
  await assertSucceeds(
    create(path(limited, 'next-day'), { ...request('limited'), createdAt: serverTimestamp() }),
  );
  const batch = writeBatch(limited);
  batch.set(path(limited, 'batch-one'), {
    ...request('limited'),
    createdAt: serverTimestamp(),
  });
  batch.set(path(limited, 'batch-two'), {
    ...request('limited'),
    createdAt: serverTimestamp(),
  });
  batch.set(doc(limited, 'requestQuotas', 'limited'), {
    count: 2,
    updatedAt: serverTimestamp(),
    requestId: 'batch-one',
  });
  await assertFails(batch.commit());
  // Chat author, participant, timestamp and immutable message checks.
  const message = {
    authorUid: 'alice',
    authorRole: 'client',
    body: '<img src=x onerror=alert(1)>',
    createdAt: serverTimestamp(),
  };
  const msg = (db, id, parentId = 'valid') => doc(db, 'flightRequests', parentId, 'messages', id);
  await assertSucceeds(setDoc(msg(alice, 'client'), message));
  await assertSucceeds(setDoc(msg(alice, 'boundary'), { ...message, body: 'a'.repeat(150) }));
  await assertFails(
    setDoc(msg(admin, 'long-admin'), {
      ...message,
      authorUid: 'admin',
      authorRole: 'admin',
      body: 'a'.repeat(151),
    }),
  );
  await assertSucceeds(
    setDoc(msg(admin, 'admin'), {
      ...message,
      authorUid: 'admin',
      authorRole: 'admin',
      body: 'a'.repeat(150),
    }),
  );
  await assertSucceeds(getDocs(collection(alice, 'flightRequests', 'valid', 'messages')));
  await assertSucceeds(getDoc(msg(admin, 'client')));
  await assertFails(getDoc(msg(bob, 'client')));
  await assertFails(getDoc(msg(guest, 'client')));
  await assertFails(setDoc(msg(bob, 'foreign'), { ...message, authorUid: 'bob' }));
  await assertFails(setDoc(msg(alice, 'forged-role'), { ...message, authorRole: 'admin' }));
  await assertFails(setDoc(msg(alice, 'forged-author'), { ...message, authorUid: 'bob' }));
  await assertFails(
    setDoc(msg(notVerified, 'admin'), {
      ...message,
      authorUid: 'not-verified',
      authorRole: 'admin',
    }),
  );
  for (const [id, extra] of [
    ['empty', { body: '' }],
    ['long', { body: 'a'.repeat(151) }],
    ['expiry', { expiresAt: Timestamp.now() }],
    ['time', { createdAt: Timestamp.fromMillis(1) }],
    ['extra', { secret: true }],
  ]) {
    await assertFails(setDoc(msg(alice, id), { ...message, ...extra }));
  }
  await assertFails(updateDoc(msg(alice, 'client'), { body: 'edited' }));
  await assertFails(deleteDoc(msg(admin, 'client')));
  await assertFails(
    setDoc(msg(admin, 'orphan', 'missing'), {
      ...message,
      authorUid: 'admin',
      authorRole: 'admin',
    }),
  );
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(path(context.firestore(), 'expired'), {
      ...request('alice'),
      createdAt: Timestamp.fromMillis(Date.now() - 366 * 86400000),
    });
  });
  await assertSucceeds(setDoc(msg(alice, 'old-message', 'expired'), message));
  // Activation closes both direct-write bypasses. Only server callables may create.
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'requestService', 'config'), {
      secureApi: true,
      vapidKey: 'public-key',
    });
  });
  await assertSucceeds(getDoc(doc(guest, 'requestService', 'config')));
  await assertFails(updateDoc(doc(alice, 'requestService', 'config'), { secureApi: false }));
  await assertFails(
    create(path(calendar, 'bypass-server'), {
      ...request('calendar'),
      createdAt: serverTimestamp(),
    }),
  );
  await assertFails(setDoc(msg(alice, 'bypass-rate-limit'), message));
  await assertFails(
    setDoc(msg(admin, 'bypass-admin-limit'), {
      ...message,
      authorUid: 'admin',
      authorRole: 'admin',
    }),
  );
  await assertFails(getDoc(doc(alice, 'requestPushDevices', 'private-token')));
  await assertFails(setDoc(doc(alice, 'requestMessageQuotas', 'alice'), { count: 0 }));
  await assertSucceeds(getDoc(path(alice, 'valid')));
  // Phase 1 shadow records are only evidence, never readable or mutable by clients.
  await environment.clearFirestore();
  const configure = (flags) =>
    environment.withSecurityRulesDisabled((context) =>
      setDoc(doc(context.firestore(), 'requestService', 'config'), { secureApi: false, ...flags }),
    );
  const eventRef = (db, id) => doc(db, 'requestEvents', id);
  const eventBase = (kind, requestId, fields = {}) => ({
    version: 1,
    kind,
    requestId,
    occurredAt: serverTimestamp(),
    ...fields,
  });
  const marked = (owner) => ({
    ...request(owner),
    createdAt: serverTimestamp(),
    journalVersion: 1,
  });
  const created = (id, fields = {}) => ({
    id: 'create:' + id,
    data: eventBase('create', id, fields),
  });
  await assertFails(create(path(alice, 'off'), marked('alice'), created('off')));
  await assertSucceeds(
    create(path(alice, 'legacy-off'), { ...request('alice'), createdAt: serverTimestamp() }),
  );
  await configure({ requestEventShadow: true });
  await assertFails(create(path(alice, 'no-event'), marked('alice')));
  await assertFails(create(path(alice, 'wrong-event'), marked('alice'), created('different')));
  await assertFails(
    create(
      path(alice, 'extra-event'),
      marked('alice'),
      created('extra-event', { body: 'private' }),
    ),
  );
  await assertFails(
    create(
      path(alice, 'wrong-time'),
      marked('alice'),
      created('wrong-time', { occurredAt: Timestamp.fromMillis(1) }),
    ),
  );
  await assertFails(create(path(bob, 'forged-owner'), marked('alice'), created('forged-owner')));
  await assertSucceeds(create(path(alice, 'journalled'), marked('alice'), created('journalled')));
  await assertSucceeds(
    create(path(alice, 'legacy-shadow'), { ...request('alice'), createdAt: serverTimestamp() }),
  );
  await assertFails(
    setDoc(eventRef(alice, 'create:legacy-shadow'), eventBase('create', 'legacy-shadow')),
  );
  for (const actor of [alice, bob, admin, guest]) {
    await assertFails(getDoc(eventRef(actor, 'create:journalled')));
    await assertFails(getDocs(collection(actor, 'requestEvents')));
    await assertFails(updateDoc(eventRef(actor, 'create:journalled'), { version: 2 }));
    await assertFails(deleteDoc(eventRef(actor, 'create:journalled')));
  }
  const messageBatch = (
    actor,
    mid,
    fields = {},
    eventFields = {},
    eid = 'message:journalled:' + mid,
  ) => {
    const b = writeBatch(actor);
    b.set(doc(actor, 'flightRequests', 'journalled', 'messages', mid), {
      authorUid: actor === alice ? 'alice' : actor === admin ? 'admin' : 'bob',
      authorRole: actor === admin ? 'admin' : 'client',
      body: 'test',
      createdAt: serverTimestamp(),
      journalVersion: 1,
      ...fields,
    });
    b.set(
      eventRef(actor, eid),
      eventBase('message', 'journalled', { messageId: mid, ...eventFields }),
    );
    return b.commit();
  };
  await assertFails(
    setDoc(doc(alice, 'flightRequests', 'journalled', 'messages', 'no-event'), {
      authorUid: 'alice',
      authorRole: 'client',
      body: 'test',
      createdAt: serverTimestamp(),
      journalVersion: 1,
    }),
  );
  await assertFails(messageBatch(bob, 'cross-account'));
  await assertFails(messageBatch(alice, 'wrong-author', { authorUid: 'bob' }));
  await assertFails(messageBatch(alice, 'wrong-link', {}, { messageId: 'other' }));
  await assertFails(messageBatch(alice, 'duplicate-key', {}, {}, 'create:journalled'));
  await assertFails(messageBatch(alice, 'extra', {}, { owner: 'alice' }));
  await assertSucceeds(messageBatch(alice, 'alice-msg'));
  await assertSucceeds(messageBatch(admin, 'admin-msg'));
  await assertFails(messageBatch(alice, 'alice-msg'));
  const statusBatch = (actor, before, after, nonce, fields = {}, eventFields = {}) => {
    const eid = 'status:journalled:' + nonce;
    const b = writeBatch(actor);
    b.update(path(actor, 'journalled'), {
      status: after,
      lastStatusEventId: eid,
      statusChangedAt: serverTimestamp(),
      ...fields,
    });
    b.set(
      eventRef(actor, eid),
      eventBase('status', 'journalled', { before, after, ...eventFields }),
    );
    return b.commit();
  };
  await assertFails(statusBatch(bob, 'new', 'cancelled', 'cross-owner'));
  await assertFails(statusBatch(alice, 'new', 'confirmed', 'owner-admin'));
  await assertFails(statusBatch(admin, 'declined', 'review', 'wrong-before'));
  await assertFails(statusBatch(admin, 'new', 'review', 'bad-fields', { notes: 'changed' }));
  await assertFails(
    statusBatch(admin, 'new', 'review', 'bad-time', { statusChangedAt: Timestamp.fromMillis(1) }),
  );
  await assertFails(statusBatch(admin, 'new', 'review', 'extra-event', {}, { contact: 'private' }));
  await assertFails(
    updateDoc(path(admin, 'journalled'), {
      status: 'review',
      lastStatusEventId: 'status:journalled:alone',
      statusChangedAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(statusBatch(admin, 'new', 'review', 'first'));
  await assertFails(statusBatch(admin, 'review', 'review', 'noop'));
  await assertSucceeds(updateDoc(path(admin, 'journalled'), { adminComment: 'legacy comment' }));
  await configure({ requestEventShadow: false });
  await assertSucceeds(updateDoc(path(admin, 'journalled'), { status: 'declined' }));
  await configure({ requestEventShadow: true });
  await assertFails(updateDoc(path(admin, 'journalled'), { lastStatusEventId: 'tampered' }));
  await assertSucceeds(statusBatch(admin, 'declined', 'review', 'legacy-resume'));
  await assertSucceeds(statusBatch(admin, 'review', 'declined', 'second'));
  await assertFails(statusBatch(admin, 'declined', 'review', 'first'));
  await assertSucceeds(statusBatch(admin, 'declined', 'review', 'third'));
  await assertSucceeds(statusBatch(admin, 'review', 'completed', 'complete'));
  await assertFails(statusBatch(admin, 'completed', 'cancelled', 'owner-cancel'));
  await assertSucceeds(statusBatch(admin, 'completed', 'new', 'reopen'));
  await assertFails(statusBatch(admin, 'new', 'unknown', 'unknown-dest'));
  await assertFails(statusBatch(staffClient, 'new', 'confirmed', 'staff-correction'));
  await assertSucceeds(statusBatch(alice, 'new', 'cancelled', 'fourth'));
  await assertFails(statusBatch(admin, 'cancelled', 'review', 'illegal'));
  // An old browser can still mutate status without changing the existing pointer.
  await assertSucceeds(updateDoc(path(admin, 'legacy-shadow'), { status: 'review' }));
  await configure({ secureApi: true, requestEventShadow: true });
  await assertFails(
    create(path(alice, 'secure-bypass'), marked('alice'), created('secure-bypass')),
  );
  await assertFails(messageBatch(alice, 'secure-bypass'));
  // Shadow mode reads are never exposed. Inspect only using the isolated test admin context.
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const events = await getDocs(collection(db, 'requestEvents'));
    assert.equal(events.size, 10);
    const source = (await getDoc(path(db, 'journalled'))).data();
    const last = (await getDoc(eventRef(db, source.lastStatusEventId))).data();
    assert.ok(last.occurredAt.isEqual(source.statusChangedAt));
    assert.ok(
      (await getDoc(eventRef(db, 'create:journalled'))).data().occurredAt.isEqual(source.createdAt),
    );
    const msg = (
      await getDoc(doc(db, 'flightRequests', 'journalled', 'messages', 'alice-msg'))
    ).data();
    assert.ok(
      (await getDoc(eventRef(db, 'message:journalled:alice-msg')))
        .data()
        .occurredAt.isEqual(msg.createdAt),
    );
  });
  // Real REST transaction encoder through the staff API; owner IAM writes bypass rules.
  const staffApi = bookingApi({
    connect: async () =>
      firestore({ project: projectId, token: 'owner', endpoint: 'http://' + emulator }),
    authenticate: async (uid) => ({ uid, owner: uid === 'owner' }),
    now: () => 1, // The journal must never use this caller-controlled wall clock.
  });
  const staffCall = (uid, id, status, shadow) =>
    staffApi(
      new Request('https://booking.example/admin/requests', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + uid, 'content-type': 'application/json' },
        body: JSON.stringify({ id, status }),
      }),
      shadow ? { REQUEST_EVENT_SHADOW: 'true' } : {},
    );
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(path(db, 'staff-shadow'), request('alice'));
    await setDoc(path(db, 'staff-off'), request('alice'));
    await setDoc(path(db, 'staff-limited'), request('alice'));
    await setDoc(path(db, 'staff-completed'), request('alice', 'completed'));
    await setDoc(doc(db, 'staff/current'), {
      people: [{ uid: 'staff-member', name: 'Staff', rights: ['requests'], since: 1 }],
    });
  });
  assert.equal((await staffCall('alice', 'staff-shadow', 'review', true)).status, 403);
  assert.equal((await staffCall('owner', 'staff-shadow', 'review', true)).status, 200);
  assert.equal((await staffCall('owner', 'staff-shadow', 'review', true)).status, 400);
  assert.equal((await staffCall('owner', 'staff-off', 'review', false)).status, 200);
  assert.equal((await staffCall('staff-member', 'staff-limited', 'completed', true)).status, 400);
  assert.equal((await staffCall('staff-member', 'staff-completed', 'review', true)).status, 400);
  assert.equal((await staffCall('staff-member', 'staff-limited', 'review', true)).status, 200);
  assert.equal((await staffCall('staff-member', 'staff-limited', 'new', true)).status, 400);
  assert.equal((await staffCall('staff-member', 'staff-limited', 'declined', true)).status, 200);
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const source = (await getDoc(path(db, 'staff-shadow'))).data();
    const event = (await getDoc(eventRef(db, source.lastStatusEventId))).data();
    assert.equal(event.before, 'new');
    assert.equal(event.after, 'review');
    assert.equal(event.requestId, 'staff-shadow');
    assert.equal(event.kind, 'status');
    assert.equal(event.version, 1);
    assert.ok(event.occurredAt.isEqual(source.statusChangedAt));
    assert.ok(event.occurredAt.toMillis() > 1);
    assert.equal(source.notes, '');
    const off = (await getDoc(path(db, 'staff-off'))).data();
    assert.equal(off.status, 'review');
    assert.equal(off.lastStatusEventId, undefined);
    assert.ok(off.statusChangedAt.toMillis() > 1);
    assert.equal((await getDocs(collection(db, 'requestEvents'))).size, 13);
  });
  console.log(
    'PASS: request event shadow atomic writes, legacy compatibility, timestamps and immutability',
  );
  await assertRetentionPreview(environment, projectId, emulator);
  await assertRetentionClaim(environment, projectId, emulator, [alice, admin, bob, guest]);
  await assertRetentionAck(environment, projectId, emulator);
  await assertRetentionAckProvider(environment, projectId, emulator);
  await assertRetentionDelete(environment, projectId, emulator);
  await assertDailyRewardQuery(environment, projectId, emulator);
  console.log(
    'PASS: Firestore ownership, cancellation, admin identity, validation and denied operations',
  );
} finally {
  await environment.cleanup();
}
