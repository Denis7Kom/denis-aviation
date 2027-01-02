import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { firestore } from '../../booking-service/firestore.js';
import { acknowledgeRetention } from '../../booking-service/retention-ack.js';
import {
  claimTerminalRequests,
  REQUEST_RETENTION_AGE,
} from '../../booking-service/request-retention.js';
import { beginRetention } from '../../telegram-notifier/request-retention.js';

// The private batch is real Firestore; D1 is real local SQLite. The only transport
// maps the known canonical synthetic fixture to the pinned emulator, never production.
export async function assertRetentionAck(environment, project, emulator) {
  await environment.clearFirestore();
  const base = `projects/${project}/databases/(default)/documents`;
  const canonical = 'projects/denis-komarov---aviation/databases/(default)/documents';
  const store = firestore({ project, token: 'owner', endpoint: 'http://' + emulator });
  const raw = async (path) => {
    const response = await fetch(`http://${emulator}/v1/${base}/${path}`, {
      headers: { Authorization: 'Bearer owner' },
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'bookingSettings/current'), { discountPercent: 70 });
    await setDoc(doc(db, 'flightRequests/synthetic-claim'), {
      status: 'completed',
      statusChangedAt: Timestamp.fromMillis(1),
      owner: 'synthetic',
    });
  });
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.deepEqual(await claimTerminalRequests(store, Date.now() + REQUEST_RETENTION_AGE, true), {
    state: 'claimed',
    claimed: 1,
  });
  const initial = await raw('requestRetention/current');
  const parent = await raw('flightRequests/synthetic-claim');
  assert.equal(parent.updateTime, initial.updateTime);
  const token = initial.fields.token.stringValue;
  const expectedAck = { version: 1, token, claimUpdateTime: initial.updateTime };
  const sql = new DatabaseSync(':memory:');
  sql.exec(`
    CREATE TABLE browser_delivery (id INTEGER PRIMARY KEY,request_id TEXT,kind TEXT);
    CREATE TABLE telegram_delivery (id INTEGER PRIMARY KEY,request_id TEXT,kind TEXT);
    CREATE TABLE email_delivery (id INTEGER PRIMARY KEY,request_id TEXT,kind TEXT);
    CREATE TABLE browser_request_state (request_id TEXT);
    INSERT INTO browser_delivery (request_id,kind) VALUES ('synthetic-claim','message');
    INSERT INTO browser_delivery (request_id,kind) VALUES ('synthetic-claim','ticket');
  `);
  const statement = (query, args = []) => ({
    bind: (...values) => statement(query, values),
    first: async () => sql.prepare(query).get(...args) ?? null,
    sync: () => ({ meta: { changes: Number(sql.prepare(query).run(...args).changes) } }),
    run: async () => ({ meta: { changes: Number(sql.prepare(query).run(...args).changes) } }),
  });
  const db = {
    prepare: statement,
    async batch(statements) {
      sql.exec('BEGIN');
      try {
        const results = statements.map((item) => item.sync());
        sql.exec('COMMIT');
        return results;
      } catch (error) {
        sql.exec('ROLLBACK');
        throw error;
      }
    },
  };
  let reads = 0,
    rpcCalls = 0;
  const fetcher = async (url, options) => {
    const target = new URL(url);
    assert.equal(target.hostname, 'firestore.googleapis.com');
    assert.ok(target.pathname.includes(canonical));
    assert.ok(
      !target.pathname.endsWith(':commit') && (!options.method || options.method === 'GET'),
      'notifier cannot write as Viewer',
    );
    const local = 'http://' + emulator + target.pathname.replace(canonical, base) + target.search;
    reads++;
    const response = await fetch(local, { ...options, headers: { Authorization: 'Bearer owner' } });
    if (!response.ok) return response;
    const value = await response.json();
    value.name = value.name.replace(base, canonical);
    return Response.json(value);
  };
  const binding = {
    async acknowledge(input) {
      rpcCalls++;
      assert.deepEqual(input, expectedAck);
      assert.equal(sql.prepare('SELECT acked FROM request_retention_state').get().acked, 2);
      // First call sees a disabled/unavailable provider; second commits via the
      // actual Booking implementation, then loses the RPC response. Third must
      // confirm the existing exact receipt by read-back without another RPC.
      if (rpcCalls === 1)
        return acknowledgeRetention({}, input, async () => {
          throw Error('disabled provider must not connect');
        });
      assert.deepEqual(
        await acknowledgeRetention({ REQUEST_RETENTION_ACK: 'true' }, input, async () => store),
        { confirmed: true },
      );
      throw Error('synthetic lost RPC response');
    },
  };
  let ctx = await beginRetention(db, undefined, binding);
  await ctx.prepare(1, 'viewer', fetcher);
  assert.equal(ctx.allowed, true);
  await ctx.finish(true);
  assert.equal(sql.prepare('SELECT acked FROM request_retention_state').get().acked, 2);
  assert.equal((await raw('requestRetention/current')).fields.notifierAck, undefined);
  ctx = await beginRetention(db, undefined, binding);
  await ctx.prepare(1, 'viewer', fetcher);
  await ctx.finish(true);
  assert.equal(sql.prepare('SELECT acked FROM request_retention_state').get().acked, 2);
  const confirmed = await raw('requestRetention/current');
  ctx = await beginRetention(db, undefined, binding);
  await ctx.prepare(1, 'viewer', fetcher);
  await ctx.finish(true);
  assert.equal(sql.prepare('SELECT acked FROM request_retention_state').get().acked, 1);
  assert.deepEqual([reads, rpcCalls], [3, 2]);
  assert.equal(
    (await raw('requestRetention/current')).updateTime,
    confirmed.updateTime,
    'replay made no write',
  );
  assert.deepEqual(await raw('flightRequests/synthetic-claim'), parent);
  await environment.withSecurityRulesDisabled(async (context) => {
    const fire = context.firestore();
    const saved = (await getDoc(doc(fire, 'requestRetention/current'))).data();
    assert.equal(saved.notifierAck.version, 1);
    assert.equal(saved.notifierAck.token, token);
    assert.ok(saved.notifierAck.at instanceof Timestamp);
    assert.equal(saved.state, 'active');
    assert.equal(saved.entries.length, 1);
    assert.equal(saved.notifierAck.claimUpdateTime, initial.updateTime);
    assert.equal((await getDoc(doc(fire, 'bookingSettings/current'))).data().discountPercent, 70);
    assert.equal(
      (await getDoc(doc(fire, 'flightRequests/synthetic-claim'))).data().retentionClaim,
      token,
    );
  });
  assert.equal(
    sql.prepare("SELECT count(*) n FROM browser_delivery WHERE kind='message'").get().n,
    0,
  );
  assert.equal(
    sql.prepare("SELECT count(*) n FROM browser_delivery WHERE kind='ticket'").get().n,
    1,
  );
  // Prepare synthetic future retirement state. The notifier itself has deleted
  // no Firestore source. A producer must refuse an idle generation lacking full proof.
  await environment.withSecurityRulesDisabled(async (context) => {
    const fire = context.firestore();
    await updateDoc(doc(fire, 'requestRetention/current'), {
      state: 'idle',
      deletedIds: [],
      retiredAt: serverTimestamp(),
    });
  });
  const futureNow = Date.now() + 1000 + REQUEST_RETENTION_AGE;
  await assert.rejects(
    claimTerminalRequests(store, futureNow, true),
    /Retention retirement unavailable/,
  );
  await environment.withSecurityRulesDisabled(async (context) => {
    const fire = context.firestore();
    // Fixture-only simulated retirement, not an implementation deletion path.
    await deleteDoc(doc(fire, 'flightRequests/synthetic-claim'));
    await updateDoc(doc(fire, 'requestRetention/current'), {
      deletedIds: ['synthetic-claim'],
      retiredAt: serverTimestamp(),
    });
    await updateDoc(doc(fire, 'bookingSettings/current'), { requestRetentionRetiredVersion: 1 });
    await setDoc(doc(fire, 'flightRequests/next-candidate'), {
      status: 'declined',
      statusChangedAt: Timestamp.fromMillis(1),
    });
  });
  assert.deepEqual(
    await claimTerminalRequests(store, Date.now() + 1000 + REQUEST_RETENTION_AGE, true),
    { state: 'claimed', claimed: 1 },
  );
  await environment.withSecurityRulesDisabled(async (context) => {
    const fire = context.firestore();
    assert.equal(
      (await getDoc(doc(fire, 'bookingSettings/current'))).data().requestRetentionVersion,
      2,
    );
    const active = (await getDoc(doc(fire, 'requestRetention/current'))).data();
    assert.equal(active.version, 2);
    assert.equal(active.entries[0].id, 'next-candidate');
    assert.equal(active.notifierAck, undefined);
  });
  sql.close();
  console.log(
    'PASS: real Firestore retention notifier read-only ACK RPC to Booking provider, disabled/lost response, immutable replay and no source deletion',
  );
}
