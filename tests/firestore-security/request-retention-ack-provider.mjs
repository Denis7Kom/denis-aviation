import assert from 'node:assert/strict';
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import { firestore } from '../../booking-service/firestore.js';
import { acknowledgeRetention } from '../../booking-service/retention-ack.js';
import {
  claimTerminalRequests,
  deleteClaimedRequests,
  REQUEST_RETENTION_AGE,
} from '../../booking-service/request-retention.js';

// The actual pinned emulator validates raw commit metadata, atomic claim and
// exact ACK CAS. Only a disposable fixture and the local Booking store are used.
export async function assertRetentionAckProvider(environment, project, emulator) {
  const endpoint = 'http://' + emulator;
  const base = endpoint + '/v1/projects/' + project + '/databases/(default)/documents';
  const raw = async (path) => {
    const response = await fetch(base + '/' + path, { headers: { Authorization: 'Bearer owner' } });
    assert.equal(response.status, 200);
    return response.json();
  };
  const store = firestore({ project, token: 'owner', endpoint });
  const enabled = { REQUEST_RETENTION_ACK: 'true' };
  let future;
  const seed = async () => {
    await environment.clearFirestore();
    await environment.withSecurityRulesDisabled(async (context) => {
      const fire = context.firestore();
      await setDoc(doc(fire, 'bookingSettings/current'), { discountPercent: 70 });
      await setDoc(doc(fire, 'flightRequests/provider-fixture'), {
        status: 'completed',
        statusChangedAt: Timestamp.fromMillis(1),
        synthetic: true,
      });
      await setDoc(doc(fire, 'flightRequests/unrelated-fixture'), {
        status: 'open',
        synthetic: true,
      });
    });
    // The synthetic cutoff must be after the original write, but before the
    // real emulator claim time (the production verifier requires that order).
    await new Promise((resolve) => setTimeout(resolve, 100));
    future = Date.now() + REQUEST_RETENTION_AGE;
    assert.deepEqual(await claimTerminalRequests(store, future, true), {
      state: 'claimed',
      claimed: 1,
    });
    const control = await raw('requestRetention/current');
    const parent = await raw('flightRequests/provider-fixture');
    assert.equal(
      parent.updateTime,
      control.updateTime,
      'claim parent and control share exact emulator updateTime',
    );
    return {
      control,
      parent,
      input: {
        version: 1,
        token: control.fields.token.stringValue,
        claimUpdateTime: control.updateTime,
      },
    };
  };
  let connections = 0,
    reads = 0;
  const connect = async () => {
    connections++;
    return firestore({
      project,
      token: 'owner',
      endpoint,
      observeRead: ({ requests }) => {
        reads += requests;
      },
    });
  };
  const invoke = (input, env = enabled) => acknowledgeRetention(env, input, connect);
  let { control, parent, input } = await seed();
  assert.deepEqual(await invoke(input, {}), { confirmed: false });
  assert.deepEqual([connections, reads], [0, 0]);
  for (const other of [
    { ...input, version: 2 },
    { ...input, token: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' },
    { ...input, claimUpdateTime: '2027-01-01T00:00:00Z' },
  ])
    assert.deepEqual(await invoke(other), { confirmed: false });
  assert.equal((await raw('requestRetention/current')).updateTime, control.updateTime);

  // Mutate the control after the provider's masked read but before its real
  // :commit. Actual Firestore CAS rejects; do not retry an obsolete snapshot.
  const original = global.fetch;
  let race = 0;
  global.fetch = async (url, opts) => {
    if (String(url) === base + ':commit' && opts?.method === 'POST') {
      race++;
      const response = await original(
        base + '/requestRetention/current?updateMask.fieldPaths=syntheticConcurrent',
        {
          method: 'PATCH',
          headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields: { syntheticConcurrent: { booleanValue: true } } }),
        },
      );
      assert.equal(response.ok, true);
    }
    return original(url, opts);
  };
  try {
    assert.deepEqual(await invoke(input), { confirmed: false });
  } finally {
    global.fetch = original;
  }
  assert.equal(race, 1);
  assert.equal((await raw('requestRetention/current')).fields.notifierAck, undefined);
  assert.deepEqual(await invoke(input), { confirmed: false });

  // A fresh independent atomic claim, then lose the real commit response.
  ({ control, parent, input } = await seed());
  let commits = 0;
  global.fetch = async (url, opts) => {
    const response = await original(url, opts);
    if (String(url) === base + ':commit' && opts?.method === 'POST') {
      commits++;
      assert.equal(response.ok, true);
      throw Error('synthetic lost read-back');
    }
    return response;
  };
  try {
    assert.deepEqual(await invoke(input), { confirmed: false });
  } finally {
    global.fetch = original;
  }
  assert.equal(commits, 1);
  const acked = await raw('requestRetention/current');
  const ack = acked.fields.notifierAck.mapValue.fields;
  assert.equal(ack.version.integerValue, '1');
  assert.equal(ack.token.stringValue, input.token);
  assert.equal(ack.claimUpdateTime.stringValue, parent.updateTime);
  assert.ok(Number.isFinite(Date.parse(ack.at.timestampValue)));
  assert.deepEqual(
    Object.fromEntries(Object.entries(acked.fields).filter(([key]) => key !== 'notifierAck')),
    control.fields,
  );
  assert.deepEqual(await raw('flightRequests/provider-fixture'), parent);
  assert.deepEqual(await invoke(input), { confirmed: true });
  assert.equal(
    (await raw('requestRetention/current')).updateTime,
    acked.updateTime,
    'replay made no write',
  );
  await environment.withSecurityRulesDisabled(async (context) => {
    const fire = context.firestore();
    assert.equal((await getDoc(doc(fire, 'bookingSettings/current'))).data().discountPercent, 70);
    assert.equal((await getDoc(doc(fire, 'flightRequests/unrelated-fixture'))).exists(), true);
  });

  // Demonstrate that this exact provider receipt passes the existing deletion
  // verifier, but only in the explicitly enabled disposable emulator fixture.
  const retired = await deleteClaimedRequests(store, future, true, true);
  assert.equal(retired.state, 'retired');
  const receipt = await raw('requestRetention/current');
  assert.equal(receipt.fields.state.stringValue, 'idle');
  assert.deepEqual(receipt.fields.notifierAck, acked.fields.notifierAck);
  assert.deepEqual(await invoke(input), { confirmed: true }, 'exact retired receipt replay');
  assert.equal((await raw('requestRetention/current')).updateTime, receipt.updateTime);
  await environment.withSecurityRulesDisabled(async (context) => {
    const fire = context.firestore();
    assert.equal((await getDoc(doc(fire, 'flightRequests/provider-fixture'))).exists(), false);
    assert.equal((await getDoc(doc(fire, 'flightRequests/unrelated-fixture'))).exists(), true);
  });
  assert.ok(reads > 0);
  console.log(
    'PASS: real Firestore private ACK provider exact claim updateTime, racing CAS rejection, lost response, exact active and retired immutable replay, deletion compatibility',
  );
}
