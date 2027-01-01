import { getDocument, plain } from './gate-notices.js';
import { ensureNoticeTable, known, noticeFor } from './notices.js';

const MAX_PER_RUN = 8;
const EXPIRY = 24 * 3600_000;
const ready = new WeakSet();
async function ensureWalletCursor(db) {
  if (ready.has(db)) return;
  await db.batch([
    db.prepare(
      'CREATE TABLE IF NOT EXISTS wallet_notice_cursor (id INTEGER PRIMARY KEY CHECK(id = 1), version INTEGER NOT NULL)',
    ),
    db.prepare('INSERT OR IGNORE INTO wallet_notice_cursor (id, version) VALUES (1, 0)'),
  ]);
  ready.add(db);
}

// The existing booking-settings read supplies high water. No Firestore read when absent,
// disabled, unchanged, or already drained. One durable cursor; each sequence is fetched by ID.
export async function scanWalletNotices(db, token, fetcher, now, highWater) {
  if (!Number.isSafeInteger(highWater) || highWater <= 0) return;
  await ensureWalletCursor(db);
  await ensureNoticeTable(db);
  const position = await db
    .prepare('SELECT version FROM wallet_notice_cursor WHERE id = 1')
    .first();
  if (
    !Number.isSafeInteger(position?.version) ||
    position.version < 0 ||
    position.version > highWater
  )
    throw Error('Wallet notice cursor invalid');
  for (
    let sequence = position.version + 1;
    sequence <= Math.min(highWater, position.version + MAX_PER_RUN);
    sequence++
  ) {
    const id = 'wallet:' + sequence;
    const advance = db
      .prepare('UPDATE wallet_notice_cursor SET version = ? WHERE id = 1 AND version = ?')
      .bind(sequence, sequence - 1);
    // Receipt is non-identifying; an acknowledged batch can never enqueue twice.
    if (await known(db, id)) {
      await advance.run();
      continue;
    }
    const document = await getDocument(
      token,
      'walletNotices/' + String(sequence).padStart(16, '0'),
      fetcher,
    );
    const value = plain(document);
    const enqueue = [];
    // A missing event represents erased account data. Never invent a recipient.
    if (document) {
      const { uid, delta, at } = value;
      if (
        typeof uid !== 'string' ||
        !/^[A-Za-z0-9_-]{1,128}$/.test(uid) ||
        !Number.isSafeInteger(delta) ||
        !delta ||
        Math.abs(delta) > 1_000_000 ||
        !Number.isSafeInteger(at) ||
        at > now
      )
        throw Error('Wallet notice invalid');
      if (now - at < EXPIRY) {
        const kind = delta > 0 ? 'skyclub-gift' : 'skyclub-debit';
        enqueue.push(...noticeFor(db, uid, id, kind, JSON.stringify({ amount: Math.abs(delta) })));
      }
    }
    // Real D1 batch is atomic. The receipt primary key rejects any overlapped lease replay.
    await db.batch([
      db.prepare('INSERT INTO sent_notices (id, at) VALUES (?, ?)').bind(id, now),
      ...enqueue,
      advance,
    ]);
  }
}
