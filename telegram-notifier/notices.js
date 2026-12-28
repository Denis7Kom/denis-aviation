// One notice goes to every channel that its recipient has switched on (DA-FR-138, DA-FR-147).
const CHANNELS = [
  ['browser_delivery', 'token', 'browser_devices'],
  ['telegram_delivery', 'uid', 'telegram_links'],
  ['email_delivery', 'uid', 'email_links'],
];

export function noticeFor(db, uid, subject, kind, detail) {
  return CHANNELS.map(([queue, address, links]) =>
    db
      .prepare(
        `INSERT INTO ${queue} (${address}, request_id, kind, detail)
         SELECT ${address}, ?, ?, ? FROM ${links} WHERE uid = ?`,
      )
      .bind(subject, kind, detail, uid),
  );
}

export function noticeForAll(db, subject, kind, detail) {
  return CHANNELS.map(([queue, address, links]) =>
    db
      .prepare(
        `INSERT INTO ${queue} (${address}, request_id, kind, detail)
         SELECT ${address}, ?, ?, ? FROM ${links}`,
      )
      .bind(subject, kind, detail),
  );
}

// Only to those who chose this topic; `topic` is a table of the notifier.
export function noticeForTopic(db, topic, subject, kind, detail) {
  return CHANNELS.map(([queue, address, links]) =>
    db
      .prepare(
        `INSERT INTO ${queue} (${address}, request_id, kind, detail)
         SELECT ${address}, ?, ?, ? FROM ${links} WHERE uid IN (SELECT uid FROM ${topic})`,
      )
      .bind(subject, kind, detail),
  );
}

const ready = new WeakSet();

export async function ensureNoticeTable(db) {
  if (ready.has(db)) return;
  await db
    .prepare('CREATE TABLE IF NOT EXISTS sent_notices (id TEXT PRIMARY KEY, at INTEGER NOT NULL)')
    .run();
  ready.add(db);
}

// Queues the notice and its mark in one transaction, so a repeated run adds nothing.
export async function once(db, id, statements, now = Date.now()) {
  const known = await db
    .prepare('SELECT 1 AS sent FROM sent_notices WHERE id = ?')
    .bind(id)
    .first();
  if (known) return false;
  await db.batch([
    db.prepare('INSERT INTO sent_notices (id, at) VALUES (?, ?)').bind(id, now),
    ...statements,
  ]);
  return true;
}
