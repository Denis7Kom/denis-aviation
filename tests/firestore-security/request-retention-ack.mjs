import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { doc, getDoc, setDoc, updateDoc, Timestamp } from 'firebase/firestore';
import { beginRetention } from '../../telegram-notifier/request-retention.js';

// The private batch is real Firestore; D1 is real local SQLite. The only transport
// maps the known canonical synthetic fixture to the pinned emulator, never production.
export async function assertRetentionAck(environment, project, emulator) {
  await environment.clearFirestore();
  const token = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const base = `projects/${project}/databases/(default)/documents`;
  const canonical = 'projects/denis-komarov---aviation/databases/(default)/documents';
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'requestRetention/current'), {
      version: 1,
      state: 'active',
      token,
      entries: [
        {
          id: 'synthetic-claim',
          status: 'completed',
          statusChangedAt: '2026-01-01T00:00:00Z',
          updateTime: '2026-01-01T00:00:00Z',
        },
      ],
      cutoff: Timestamp.fromMillis(1),
    });
    await setDoc(doc(db, 'bookingSettings/current'), {
      requestRetentionVersion: 1,
      discountPercent: 70,
    });
    await setDoc(doc(db, 'flightRequests/synthetic-claim'), {
      status: 'completed',
      retentionClaim: token,
      owner: 'synthetic',
    });
  });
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
    commits = 0;
  const fetcher = async (url, options) => {
    const target = new URL(url);
    assert.equal(target.hostname, 'firestore.googleapis.com');
    assert.ok(target.pathname.includes(canonical));
    const local = 'http://' + emulator + target.pathname.replace(canonical, base) + target.search;
    if (target.pathname.endsWith(':commit')) {
      commits++;
      const body = JSON.parse(options.body);
      for (const write of body.writes) {
        assert.equal(write.update.name, canonical + '/requestRetention/current');
        write.update.name = base + '/requestRetention/current';
      }
      return fetch(local, {
        ...options,
        body: JSON.stringify(body),
        headers: { ...options.headers, Authorization: 'Bearer owner' },
      });
    }
    reads++;
    const response = await fetch(local, { ...options, headers: { Authorization: 'Bearer owner' } });
    if (!response.ok) return response;
    const value = await response.json();
    value.name = value.name.replace(base, canonical);
    return Response.json(value);
  };
  let ctx = await beginRetention(db);
  await ctx.prepare(1, 'owner', fetcher);
  assert.equal(ctx.allowed, true);
  // A concurrent server update invalidates the previously fetched exact commit precondition.
  await environment.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'requestRetention/current'), {
      unrelatedMarker: 'preserve',
    });
  });
  await ctx.finish(true);
  assert.equal(sql.prepare('SELECT acked FROM request_retention_state').get().acked, 0);
  assert.equal(commits, 1);
  ctx = await beginRetention(db);
  await ctx.prepare(1, 'owner', fetcher);
  await ctx.finish(true);
  assert.equal(sql.prepare('SELECT acked FROM request_retention_state').get().acked, 1);
  assert.deepEqual([reads, commits], [2, 2]);
  await environment.withSecurityRulesDisabled(async (context) => {
    const fire = context.firestore();
    const saved = (await getDoc(doc(fire, 'requestRetention/current'))).data();
    assert.equal(saved.notifierAck.version, 1);
    assert.equal(saved.notifierAck.token, token);
    assert.ok(saved.notifierAck.at instanceof Timestamp);
    assert.equal(saved.state, 'active');
    assert.equal(saved.entries.length, 1);
    assert.equal(saved.unrelatedMarker, 'preserve');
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
  sql.close();
  console.log(
    'PASS: real Firestore retention notifier acknowledgement exact updateTime CAS, commit server time, retry and no source deletion',
  );
}
