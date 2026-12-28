const { readFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

// A D1 database in memory with the tables of the notifier.
exports.memoryD1 = async () => {
  const { ensureEmailTables } = await import('../../telegram-notifier/email.js');
  const { ensureTelegramTables } = await import('../../telegram-notifier/passenger-telegram.js');
  const { ensureGateTables } = await import('../../telegram-notifier/gate-notices.js');
  const { ensureNoticeTable } = await import('../../telegram-notifier/notices.js');
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('telegram-notifier/browser-push.sql', 'utf8'));
  const statement = (sql, values) => ({
    bind: (...args) => statement(sql, args),
    first: async () => sqlite.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...values) }),
    run: async () => ({ meta: sqlite.prepare(sql).run(...values) }),
  });
  const db = {
    prepare: (sql) => statement(sql, []),
    async batch(statements) {
      for (const item of statements) await item.run();
    },
  };
  await ensureTelegramTables(db);
  await ensureEmailTables(db);
  await ensureGateTables(db);
  await ensureNoticeTable(db);
  return { db, sqlite };
};
