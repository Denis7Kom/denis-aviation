import { ADMIN_EMAIL } from './browser-push.js';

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

// The chat of the owner stands in the secrets, not among the linked chats of the passengers. An
// account identifier has no `@`.
export const OWNER_CHAT = '@owner';

// What the owner is told as the administrator (DA-FR-310): the chat of the requests, the devices
// registered under the administrator's account and, when it is on, the letters to it.
export function noticeForOwner(db, subject, kind, detail) {
  return [
    db
      .prepare(
        `INSERT INTO browser_delivery (token, request_id, kind, detail)
         SELECT token, ?, ?, ? FROM browser_devices WHERE is_admin = 1`,
      )
      .bind(subject, kind, detail),
    db
      .prepare('INSERT INTO telegram_delivery (uid, request_id, kind, detail) VALUES (?, ?, ?, ?)')
      .bind(OWNER_CHAT, subject, kind, detail),
    db
      .prepare(
        `INSERT INTO email_delivery (uid, request_id, kind, detail)
         SELECT uid, ?, ?, ? FROM email_links WHERE email = ?`,
      )
      .bind(subject, kind, detail, ADMIN_EMAIL),
  ];
}

const ready = new WeakSet();

export async function ensureNoticeTable(db) {
  if (ready.has(db)) return;
  await db
    .prepare('CREATE TABLE IF NOT EXISTS sent_notices (id TEXT PRIMARY KEY, at INTEGER NOT NULL)')
    .run();
  ready.add(db);
}

export const known = async (db, id) =>
  Boolean(await db.prepare('SELECT 1 AS sent FROM sent_notices WHERE id = ?').bind(id).first());

// Queues the notice and its mark in one transaction, so a repeated run adds nothing.
export async function once(db, id, statements, now = Date.now()) {
  if (await known(db, id)) return false;
  await db.batch([
    db.prepare('INSERT INTO sent_notices (id, at) VALUES (?, ?)').bind(id, now),
    ...statements,
  ]);
  return true;
}
