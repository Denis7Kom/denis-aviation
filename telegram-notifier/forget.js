// Removes an account from every notification channel (DA-FR-150). The page calls it together with
// the removal of tickets, so no address, chat or device outlives the account data.
import { accountFor, json, ORIGIN } from './browser-push.js';
import { ensureEmailTables } from './email.js';
import { ensureTelegramTables } from './passenger-telegram.js';
import { ensureSaleTable } from './sale-notices.js';

export async function handleForget(request, env, fetcher = fetch) {
  if (new URL(request.url).pathname !== '/account/forget') return null;
  if (request.headers.get('Origin') !== ORIGIN) return json({ error: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return json({});
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const account = await accountFor(request, fetcher);
    if (!account) return json({ error: 'unauthenticated' }, 401);
    const db = env.DB;
    await ensureTelegramTables(db);
    await ensureEmailTables(db);
    await ensureSaleTable(db);
    const remove = (sql) => db.prepare(sql).bind(account.uid);
    await db.batch([
      remove(
        'DELETE FROM browser_delivery WHERE token IN (SELECT token FROM browser_devices WHERE uid = ?)',
      ),
      remove('DELETE FROM browser_devices WHERE uid = ?'),
      remove('DELETE FROM telegram_delivery WHERE uid = ?'),
      remove('DELETE FROM telegram_codes WHERE uid = ?'),
      remove('DELETE FROM telegram_links WHERE uid = ?'),
      remove('DELETE FROM telegram_languages WHERE uid = ?'),
      remove('DELETE FROM email_delivery WHERE uid = ?'),
      remove('DELETE FROM email_links WHERE uid = ?'),
      remove('DELETE FROM sale_topic WHERE uid = ?'),
    ]);
    return json({ removed: true });
  } catch (_) {
    return json({ error: 'temporarily-unavailable' }, 503);
  }
}
