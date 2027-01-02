// One durable barrier for ALL scheduled request notification lanes. No automatic expiry:
// unknown in-flight work is not proof of drain. Unrelated delivery continues on contention.
import { measureDocument } from './read-metrics.js';

const BASE = 'projects/denis-komarov---aviation/databases/(default)/documents';
const controlName = BASE + '/requestRetention/current';
const endpoint = 'https://firestore.googleapis.com/v1/';
const KINDS = "'request','status','message'";
const TABLES = ['browser_delivery', 'telegram_delivery', 'email_delivery'];
const ready = new WeakSet();
const indexed = new WeakSet();
const PURGE_LIMIT = 100;
const validId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);
const validToken = (token) =>
  typeof token === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(token);
const validIds = (ids) =>
  Array.isArray(ids) && ids.length <= 10 && ids.every(validId) && new Set(ids).size === ids.length;
const validVersion = (n) => Number.isSafeInteger(n) && n >= 0;
const rawVersion = (value) =>
  typeof value?.integerValue === 'string' && /^\d+$/.test(value.integerValue)
    ? Number(value.integerValue)
    : NaN;
const reasons = new Set([
  'idle',
  'acknowledged',
  'marker-unavailable',
  'control-unavailable',
  'queue-unavailable',
  'queue-pending',
  'ack-pending',
  'lane-failed',
  'lock-contended',
  'lock-unavailable',
]);
const report = (reason) => console.warn({ event: 'request-retention-notifier', reason });

async function ensure(db) {
  if (ready.has(db)) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS request_retention_state (
      id INTEGER PRIMARY KEY CHECK(id = 1), lock_id TEXT, lock_at INTEGER,
      version INTEGER NOT NULL DEFAULT 0, token TEXT, ids TEXT NOT NULL DEFAULT '[]',
      acked INTEGER NOT NULL DEFAULT 0, reason TEXT NOT NULL DEFAULT 'idle'
    )`),
    db.prepare('INSERT OR IGNORE INTO request_retention_state (id) VALUES (1)'),
  ]);
  ready.add(db);
}

export const requestBlocked = (retention, id, fields) =>
  Object.hasOwn(fields ?? {}, 'retentionClaim') ||
  Boolean(retention && (!retention.allowed || retention.ids.includes(id)));

// Strictly scoped SQL filter: even a flight with the same subject ID is untouched.
export function requestFilter(retention) {
  if (!retention) return { sql: '', args: [] };
  if (!retention.allowed) return { sql: `kind NOT IN (${KINDS})`, args: [] };
  if (!retention.ids.length) return { sql: '', args: [] };
  return {
    sql: `(kind NOT IN (${KINDS}) OR request_id NOT IN (${retention.ids.map(() => '?').join(',')}))`,
    args: retention.ids,
  };
}

async function readControl(token, fetcher, version, retired) {
  const params = new URLSearchParams();
  for (const field of [
    'version',
    'state',
    'token',
    'entries',
    'notifierAck',
    ...(retired ? ['deletedIds', 'retiredAt'] : []),
  ])
    params.append('mask.fieldPaths', field);
  const doc = await measureDocument(fetcher, 'request_retention', async () => {
    const response = await fetcher(endpoint + controlName + '?' + params, {
      headers: { Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
    });
    if (!response.ok) throw Error('Retention control unavailable');
    return response.json();
  });
  const fields = doc?.fields;
  const batchToken = fields?.token?.stringValue;
  const state = fields?.state?.stringValue;
  const ids = fields?.entries?.arrayValue?.values?.map(
    (row) => row.mapValue?.fields?.id?.stringValue,
  );
  if (
    doc?.name !== controlName ||
    rawVersion(fields?.version) !== version ||
    state !== (retired ? 'idle' : 'active') ||
    !validToken(batchToken) ||
    !validIds(ids) ||
    !ids.length ||
    typeof doc.updateTime !== 'string' ||
    !Number.isFinite(Date.parse(doc.updateTime))
  )
    throw Error('Retention control invalid');
  const ack = fields.notifierAck?.mapValue?.fields;
  if (
    Object.hasOwn(fields, 'notifierAck') &&
    (rawVersion(ack?.version) !== version ||
      ack?.token?.stringValue !== batchToken ||
      !Number.isFinite(Date.parse(ack?.at?.timestampValue)) ||
      !Number.isFinite(Date.parse(ack?.claimUpdateTime?.stringValue)) ||
      Date.parse(ack.claimUpdateTime.stringValue) > Date.parse(ack.at.timestampValue))
  )
    throw Error('Retention acknowledgement invalid');
  if (retired) {
    const deleted = fields.deletedIds?.arrayValue?.values?.map((row) => row.stringValue);
    const retiredAt = Date.parse(fields.retiredAt?.timestampValue);
    if (
      !ack ||
      !validIds(deleted) ||
      deleted.length !== ids.length ||
      !ids.every((id) => deleted.includes(id)) ||
      !Number.isFinite(retiredAt) ||
      retiredAt < Date.parse(ack.at.timestampValue)
    )
      throw Error('Retention retirement unconfirmed');
  }
  return { version, token: batchToken, ids, updateTime: doc.updateTime, alreadyAcked: !!ack };
}

async function matchingRemaining(db, ids) {
  const placeholders = ids.map(() => '?').join(',');
  const row = await db
    .prepare(
      'SELECT CASE WHEN ' +
        TABLES.map(
          (table) =>
            `EXISTS (SELECT 1 FROM ${table} WHERE request_id IN (${placeholders}) AND kind IN (${KINDS}))`,
        ).join(' OR ') +
        ' THEN 1 ELSE 0 END AS pending',
    )
    .bind(...TABLES.flatMap(() => ids))
    .first();
  return row?.pending;
}

async function acknowledge(control, token, fetcher) {
  if (control.alreadyAcked) return;
  const response = await fetcher(endpoint + BASE + ':commit', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    redirect: 'error',
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: controlName,
            fields: {
              notifierAck: {
                mapValue: {
                  fields: {
                    version: { integerValue: String(control.version) },
                    token: { stringValue: control.token },
                    claimUpdateTime: { stringValue: control.updateTime },
                  },
                },
              },
            },
          },
          updateMask: { fieldPaths: ['notifierAck'] },
          updateTransforms: [{ fieldPath: 'notifierAck.at', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { updateTime: control.updateTime },
        },
      ],
    }),
  });
  if (!response.ok) throw Error('Retention acknowledgement unavailable');
  const result = await response.json();
  if (result?.writeResults?.length !== 1 || !result.commitTime)
    throw Error('Retention acknowledgement unconfirmed');
}

// New code runs only under the explicit notifier flag. A crash leaves a durable lock,
// not a time-based permission for a second invocation to acknowledge the batch.
export async function beginRetention(db, now = Date.now()) {
  const context = {
    allowed: false,
    ids: [],
    async prepare() {},
    async finish() {},
  };
  let locked, lock;
  try {
    await ensure(db);
    lock = crypto.randomUUID();
    locked = await db
      .prepare(
        'UPDATE request_retention_state SET lock_id = ?, lock_at = ? WHERE id = 1 AND lock_id IS NULL RETURNING version, token, ids, acked',
      )
      .bind(lock, now)
      .first();
  } catch {
    report('lock-unavailable');
    return context;
  }
  if (!locked) {
    report('lock-contended');
    return context;
  }
  let reason = 'marker-unavailable',
    pending,
    auth,
    transport;
  context.prepare = async (version, token, fetcher, retiredVersion = 0) => {
    let ids;
    try {
      ids = JSON.parse(locked.ids);
    } catch {
      return;
    }
    if (
      !validVersion(version) ||
      !validVersion(locked.version) ||
      !validVersion(retiredVersion) ||
      retiredVersion > version ||
      version - retiredVersion > 1 ||
      !validIds(ids) ||
      ![0, 1, 2, 3].includes(locked.acked) ||
      version < locked.version ||
      version > locked.version + 1 ||
      (locked.version === 0
        ? locked.token !== null || ids.length !== 0 || locked.acked !== 0
        : !validToken(locked.token) || !ids.length) ||
      (version > locked.version && locked.version > 0 && ![1, 2, 3].includes(locked.acked))
    )
      return;
    const retired = version > 0 && retiredVersion === version;
    const same = version === locked.version;
    if (retired && (!same || ![1, 2, 3].includes(locked.acked))) return;
    if (same && locked.acked === 3 && !retired) return;
    if (same && (version === 0 || (locked.acked === 1 && !retired) || locked.acked === 3)) {
      context.ids = locked.acked === 3 ? [] : ids;
      context.allowed = true;
      reason = version && locked.acked !== 3 ? 'acknowledged' : 'idle';
      return;
    }
    reason = 'control-unavailable';
    let control;
    try {
      // Settings atomically marks retirement; the exact immutable full receipt
      // must agree before old suppression can be released under this barrier.
      control = await readControl(token, fetcher, version, retired);
      if (
        version === locked.version &&
        (control.token !== locked.token || JSON.stringify(control.ids) !== JSON.stringify(ids))
      )
        return;
    } catch {
      return;
    }
    reason = 'queue-unavailable';
    const placeholders = control.ids.map(() => '?').join(',');
    const guard = 'EXISTS (SELECT 1 FROM request_retention_state WHERE id = 1 AND lock_id = ?)';
    try {
      if (!indexed.has(db)) {
        await db.batch(
          TABLES.map((table) =>
            db.prepare(
              `CREATE INDEX IF NOT EXISTS ${table}_retention ON ${table}(request_id,kind,id)`,
            ),
          ),
        );
        indexed.add(db);
      }
      const result = await db.batch([
        ...TABLES.map((table) =>
          db
            .prepare(
              `DELETE FROM ${table} WHERE id IN (SELECT id FROM ${table} WHERE kind IN (${KINDS}) AND request_id IN (${placeholders}) ORDER BY id LIMIT ${PURGE_LIMIT}) AND ${guard}`,
            )
            .bind(...control.ids, lock),
        ),
        db
          .prepare(
            `DELETE FROM browser_request_state WHERE request_id IN (${placeholders}) AND ${guard}`,
          )
          .bind(...control.ids, lock),
        db
          .prepare(
            'UPDATE request_retention_state SET version = ?, token = ?, ids = ?, acked = ? WHERE id = 1 AND lock_id = ?',
          )
          .bind(
            version,
            control.token,
            JSON.stringify(control.ids),
            version === locked.version && [1, 2].includes(locked.acked) ? 2 : 0,
            lock,
          ),
      ]);
      if (result?.at(-1)?.meta?.changes !== 1) return;
    } catch {
      return;
    }
    if (retired) {
      // Only a previously locally drained generation can retire. All older scheduled
      // request senders are fenced by this same lock. Do not query sources until
      // matching old queue rows are gone and durable state 3 is recorded.
      try {
        const remaining = await matchingRemaining(db, control.ids);
        if (remaining !== 0) {
          reason = remaining === 1 ? 'queue-pending' : 'queue-unavailable';
          context.ids = control.ids;
          context.allowed = remaining === 1;
          return;
        }
        const result = await db
          .prepare(
            'UPDATE request_retention_state SET acked = 3 WHERE id = 1 AND lock_id = ? AND version = ? AND token = ? AND acked = 2',
          )
          .bind(lock, version, control.token)
          .run();
        if (result.meta.changes !== 1) return;
        context.ids = [];
        context.allowed = true;
        reason = 'idle';
      } catch {
        reason = 'queue-unavailable';
      }
      return;
    }
    pending = control;
    auth = token;
    transport = fetcher;
    context.ids = control.ids;
    context.allowed = true;
    reason = 'ack-pending';
  };
  let finished = false;
  context.finish = async (drained) => {
    if (finished) return;
    finished = true;
    try {
      if (!drained && context.allowed) reason = 'lane-failed';
      if (pending && drained) {
        try {
          // All fenced lanes have settled; no earlier request sender can hold the barrier.
          // Repeat the exact CAS only for an unacknowledged batch, never clear control.
          const owned = await db
            .prepare(
              'SELECT 1 AS owned FROM request_retention_state WHERE id = 1 AND lock_id = ? AND version = ? AND token = ? AND acked IN (0,2)',
            )
            .bind(lock, pending.version, pending.token)
            .first();
          if (owned?.owned !== 1) throw Error('Retention barrier unavailable');
          const remaining = await matchingRemaining(db, pending.ids);
          if (remaining !== 0) {
            reason = remaining === 1 ? 'queue-pending' : 'queue-unavailable';
            return;
          }
          // Durable local proof MUST precede the remote CAS, because the deletion
          // producer may observe that CAS even if its response or the later D1
          // confirmation is lost. 2 means locally drained, 1 remotely confirmed.
          const local = await db
            .prepare(
              'UPDATE request_retention_state SET acked = 2 WHERE id = 1 AND lock_id = ? AND version = ? AND token = ? AND acked IN (0,2)',
            )
            .bind(lock, pending.version, pending.token)
            .run();
          if (local.meta.changes !== 1) throw Error('Retention local drain unavailable');
          await acknowledge(pending, auth, transport);
          const result = await db
            .prepare(
              'UPDATE request_retention_state SET acked = 1 WHERE id = 1 AND lock_id = ? AND version = ? AND token = ?',
            )
            .bind(lock, pending.version, pending.token)
            .run();
          if (result.meta.changes !== 1) throw Error('Retention local acknowledgement unavailable');
          reason = 'acknowledged';
        } catch {
          reason = 'ack-pending';
        }
      }
    } finally {
      if (!['idle', 'acknowledged'].includes(reason)) report(reason);
      try {
        await db
          .prepare(
            'UPDATE request_retention_state SET lock_id = NULL, lock_at = NULL, reason = ? WHERE id = 1 AND lock_id = ?',
          )
          .bind(reason, lock)
          .run();
      } catch {
        report('lock-unavailable');
      }
    }
  };
  return context;
}

// Explicit owner monitoring only; never initialize schema or expose IDs, token or version.
export async function retentionHealth(db, now = Date.now()) {
  try {
    const row = await db
      .prepare(
        'SELECT lock_id IS NOT NULL AS locked, lock_at, reason FROM request_retention_state WHERE id = 1',
      )
      .first();
    if (!row) return { reason: 'lock-unavailable' };
    if (row.locked === 1)
      return {
        reason:
          !Number.isSafeInteger(row.lock_at) || row.lock_at <= 0 || now - row.lock_at > 20 * 60000
            ? 'lock-stuck'
            : 'lock-contended',
      };
    return { reason: reasons.has(row.reason) ? row.reason : 'lock-unavailable' };
  } catch {
    return { reason: 'lock-unavailable' };
  }
}
