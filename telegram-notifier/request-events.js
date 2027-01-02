// Phase 2A: observe immutable request event references, never enqueue or send a notice.
// Keep this independent of all existing notifier cursors, subscribers and delivery queues.
import { BASE } from './browser-push.js';
import { measureQuery, recordShadowOutcome } from './read-metrics.js';

const PAGE_SIZE = 20;
const LOCK_MS = 120_000;
const PREFIX = BASE + '/requestEvents/';
const ID = /^[A-Za-z0-9_-]{1,128}$/;
// Accept exactly the source rule's owner corrections, plus passenger cancellation.
// This observer does not authorize or send events; cancelled remains terminal.
const OWNER_STATUSES = ['new', 'review', 'confirmed', 'declined', 'completed'];
const TRANSITIONS = Object.fromEntries(
  OWNER_STATUSES.map((before) => [
    before,
    [
      ...OWNER_STATUSES.filter((after) => after !== before),
      ...(['new', 'review', 'confirmed'].includes(before) ? ['cancelled'] : []),
    ],
  ]),
);
const tables = [
  `CREATE TABLE IF NOT EXISTS request_event_shadow_scan (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    epoch TEXT NOT NULL,
    occurred_at TEXT NOT NULL,
    document_name TEXT NOT NULL DEFAULT '',
    lock_until INTEGER NOT NULL DEFAULT 0,
    lock_id TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS request_event_shadow_outbox (
    event_name TEXT NOT NULL PRIMARY KEY,
    occurred_at TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('create', 'message', 'status'))
  )`,
];
const ready = new WeakSet();
async function ensureTables(db) {
  if (ready.has(db)) return;
  await db.batch(tables.map((sql) => db.prepare(sql)));
  ready.add(db);
}

// Retain the original Firestore timestamp to send back in the cursor. Only compare via a
// normalized 9-digit fraction; Date.parse alone discards sub-millisecond precision.
function timestampOrder(raw) {
  if (typeof raw !== 'string') return null;
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?Z$/.exec(raw);
  if (!match || match[1].startsWith('0000')) return null;
  const instant = new Date(match[1] + 'Z');
  if (!Number.isFinite(instant.getTime()) || instant.toISOString().slice(0, 19) !== match[1])
    return null;
  return match[1] + '.' + (match[2] || '').padEnd(9, '0') + 'Z';
}
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
function position(a, b) {
  return (
    compare(timestampOrder(a.occurred_at), timestampOrder(b.occurred_at)) ||
    compare(a.document_name, b.document_name)
  );
}

function validName(name) {
  if (typeof name !== 'string' || !name.startsWith(PREFIX)) return false;
  const [kind, requestId, detail, ...extra] = name.slice(PREFIX.length).split(':');
  return (
    !extra.length &&
    ID.test(requestId || '') &&
    (kind === 'create'
      ? detail === undefined
      : ['message', 'status'].includes(kind) && ID.test(detail || ''))
  );
}
function field(fields, name, type) {
  const value = fields?.[name];
  return value && Object.keys(value).length === 1 ? value[type] : undefined;
}
function eventRecord(doc) {
  const name = doc?.name;
  if (!validName(name)) return null;
  const [kind, requestId, detail] = name.slice(PREFIX.length).split(':');
  const f = doc.fields;
  const occurredAt = field(f, 'occurredAt', 'timestampValue');
  if (
    !timestampOrder(occurredAt) ||
    field(f, 'version', 'integerValue') !== '1' ||
    field(f, 'kind', 'stringValue') !== kind ||
    field(f, 'requestId', 'stringValue') !== requestId
  )
    return null;
  const keys = Object.keys(f);
  if (kind === 'create' && keys.length !== 4) return null;
  if (kind === 'message' && (keys.length !== 5 || field(f, 'messageId', 'stringValue') !== detail))
    return null;
  if (
    kind === 'status' &&
    (keys.length !== 6 ||
      !Object.hasOwn(TRANSITIONS, field(f, 'before', 'stringValue')) ||
      !TRANSITIONS[field(f, 'before', 'stringValue')].includes(field(f, 'after', 'stringValue')))
  )
    return null;
  return { document_name: name, occurred_at: occurredAt, kind };
}

function queryFor(cursor) {
  return {
    structuredQuery: {
      from: [{ collectionId: 'requestEvents' }],
      orderBy: [
        { field: { fieldPath: 'occurredAt' }, direction: 'ASCENDING' },
        { field: { fieldPath: '__name__' }, direction: 'ASCENDING' },
      ],
      startAt: {
        values: [
          { timestampValue: cursor.occurred_at },
          ...(cursor.document_name ? [{ referenceValue: cursor.document_name }] : []),
        ],
        before: !cursor.document_name,
      },
      limit: PAGE_SIZE,
    },
  };
}

async function readPage(token, cursor, fetcher) {
  const rows = await measureQuery(fetcher, 'request_events', async () => {
    const response = await fetcher(`https://firestore.googleapis.com/v1/${BASE}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(queryFor(cursor)),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('Request event shadow query failed');
    const json = await response.json();
    if (!Array.isArray(json)) throw new Error('Invalid request event shadow response');
    return json;
  });
  const records = [];
  let previous = cursor;
  for (const row of rows) {
    // Firestore may return a document-less readTime or done marker even for an empty query.
    if (
      row &&
      !Object.hasOwn(row, 'document') &&
      (timestampOrder(row.readTime) || row.done === true) &&
      Object.keys(row).every((key) => ['readTime', 'done', 'skippedResults'].includes(key)) &&
      !row.skippedResults
    )
      continue;
    const record = eventRecord(row?.document);
    if (!record || position(record, previous) <= 0) return { records, malformed: true };
    if (records.length === PAGE_SIZE) return { records, malformed: true };
    records.push(record);
    previous = record;
  }
  return { records, malformed: false };
}

const GUARD =
  'id = 1 AND lock_id = ? AND lock_until > ? AND epoch = ? AND occurred_at = ? AND document_name = ?';
async function commitPage(db, cursor, lock, now, records, diagnostic) {
  if (!records.length) return;
  const args = [lock, now, cursor.epoch, cursor.occurred_at, cursor.document_name];
  const last = records.at(-1);
  // All writes share the same old cursor/lease predicate. D1 batch is one SQL transaction.
  // A repeated exact event is a no-op; a conflicting immutable receipt fails the batch.
  const statements = records.map((event) =>
    db
      .prepare(
        `INSERT INTO request_event_shadow_outbox (event_name, occurred_at, kind)
         SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM request_event_shadow_scan WHERE ${GUARD})
         ON CONFLICT(event_name) DO UPDATE SET kind = NULL
         WHERE request_event_shadow_outbox.occurred_at != excluded.occurred_at
            OR request_event_shadow_outbox.kind != excluded.kind`,
      )
      .bind(event.document_name, event.occurred_at, event.kind, ...args),
  );
  statements.push(
    db
      .prepare(
        `UPDATE request_event_shadow_scan SET occurred_at = ?, document_name = ? WHERE ${GUARD}`,
      )
      .bind(last.occurred_at, last.document_name, ...args),
  );
  // A thrown or unacknowledged batch must not be reported as a successful commit
  // (nor as a confirmed rollback: the provider response might have been lost).
  diagnostic.batchOutcome = 'failed_or_unacknowledged';
  diagnostic.committed = diagnostic.inserted = diagnostic.replayed = null;
  diagnostic.receiptMetadataUnknown = diagnostic.cursorAdvanced = null;
  const results = await db.batch(statements);
  const changed = results.at(-1)?.meta?.changes;
  if (changed !== 1) {
    if (changed === 0) {
      // The guard is identical for all statements, so this batch made no progress.
      diagnostic.outcome = 'lease_lost';
      diagnostic.batchOutcome = 'guard_rejected';
      diagnostic.committed = diagnostic.inserted = diagnostic.replayed = 0;
      diagnostic.receiptMetadataUnknown = 0;
      diagnostic.cursorAdvanced = false;
    } else {
      diagnostic.outcome = 'batch_unacknowledged';
      diagnostic.batchOutcome = 'metadata_unavailable';
    }
    throw new Error('Request event shadow lease lost');
  }
  diagnostic.batchOutcome = 'acknowledged';
  diagnostic.committed = records.length;
  diagnostic.cursorAdvanced = true;
  diagnostic.inserted = diagnostic.replayed = diagnostic.receiptMetadataUnknown = 0;
  // The only successful receipt statements are INSERT or exact duplicate no-op.
  // Missing per-statement metadata does not prove a replay.
  for (let i = 0; i < records.length; i++) {
    const receiptChange = results[i]?.meta?.changes;
    if (receiptChange === 1) diagnostic.inserted++;
    else if (receiptChange === 0) diagnostic.replayed++;
    else diagnostic.receiptMetadataUnknown++;
  }
}

export async function runRequestEventShadow(env, authorize, fetcher = fetch, now = Date.now) {
  if (env.REQUEST_EVENT_SCAN_SHADOW !== 'true') return;
  const diagnostic = {
    outcome: 'epoch_invalid',
    validated: 0,
    committed: 0,
    inserted: 0,
    replayed: 0,
    receiptMetadataUnknown: 0,
    cursorAdvanced: false,
    batchOutcome: 'not_attempted',
    malformed: false,
    releaseFailed: false,
  };
  try {
    const epoch = env.REQUEST_EVENT_SCAN_FROM;
    if (!timestampOrder(epoch)) throw new Error('Request event shadow epoch required');
    diagnostic.outcome = 'schema_failed';
    const db = env.DB;
    await ensureTables(db);
    diagnostic.outcome = 'state_init_failed';
    await db
      .prepare(
        `INSERT INTO request_event_shadow_scan (id, epoch, occurred_at) VALUES (1, ?, ?)
         ON CONFLICT(id) DO NOTHING`,
      )
      .bind(epoch, epoch)
      .run();
    diagnostic.outcome = 'lock_failed';
    const lock = crypto.randomUUID();
    const start = now();
    const cursor = await db
      .prepare(
        `UPDATE request_event_shadow_scan SET lock_id = ?, lock_until = ?
         WHERE id = 1 AND epoch = ? AND lock_until < ?
         RETURNING epoch, occurred_at, document_name`,
      )
      .bind(lock, start + LOCK_MS, epoch, start)
      .first();
    if (!cursor) {
      const state = await db
        .prepare('SELECT epoch FROM request_event_shadow_scan WHERE id = 1')
        .first();
      if (state?.epoch !== epoch) {
        diagnostic.outcome = 'epoch_mismatch';
        throw new Error('Request event shadow epoch cannot change');
      }
      diagnostic.outcome = 'lease_contended';
      return;
    }
    try {
      diagnostic.outcome = 'cursor_invalid';
      if (
        !timestampOrder(cursor.occurred_at) ||
        (cursor.document_name && !validName(cursor.document_name))
      )
        throw new Error('Invalid request event shadow cursor');
      diagnostic.outcome = 'authorize_failed';
      const token = await authorize(env.GOOGLE_SERVICE_ACCOUNT, fetcher);
      diagnostic.outcome = 'query_failed';
      const { records, malformed } = await readPage(token, cursor, fetcher);
      diagnostic.validated = records.length;
      diagnostic.malformed = malformed;
      diagnostic.outcome = 'batch_failed';
      await commitPage(db, cursor, lock, now(), records, diagnostic);
      // Persist the valid prefix, never move the cursor past the first malformed record.
      if (malformed) {
        diagnostic.outcome = records.length ? 'malformed_prefix' : 'malformed_first';
        throw new Error('Malformed request event shadow record');
      }
      diagnostic.outcome = records.length ? 'committed' : 'empty';
    } finally {
      try {
        await db
          .prepare(
            'UPDATE request_event_shadow_scan SET lock_id = NULL, lock_until = 0 WHERE id = 1 AND lock_id = ?',
          )
          .bind(lock)
          .run();
      } catch (error) {
        diagnostic.releaseFailed = true;
        throw error;
      }
    }
  } finally {
    recordShadowOutcome(fetcher, diagnostic);
  }
}
