// The notice that tickets for a published flight are on sale (DA-FR-229, 230). It goes only to
// those who switched this topic on; the channels stay the same.
import { accountFor, json, ORIGIN } from './browser-push.js';
import { getDocument } from './gate-notices.js';
import { ensureNoticeTable, noticeForTopic } from './notices.js';

// The owner publishes several flights in a row and corrects them: one notice when it is quiet.
const QUIET = 10 * 60_000;
const SOONEST = 30 * 60_000;
const NAMED = 5;

const ready = new WeakSet();

export async function ensureSaleTable(db) {
  if (ready.has(db)) return;
  await db
    .prepare('CREATE TABLE IF NOT EXISTS sale_topic (uid TEXT PRIMARY KEY, at INTEGER NOT NULL)')
    .run();
  ready.add(db);
}

export async function handleSaleTopic(request, env, fetcher = fetch) {
  if (new URL(request.url).pathname !== '/topic/sale') return null;
  if (request.headers.get('Origin') !== ORIGIN) return json({ error: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return json({});
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const account = await accountFor(request, fetcher);
    if (!account) return json({ error: 'unauthenticated' }, 401);
    const { action } = (await request.json().catch(() => null)) ?? {};
    if (!['status', 'on', 'off'].includes(action)) return json({ error: 'invalid-action' }, 400);
    await ensureSaleTable(env.DB);
    const run = (sql, ...values) => env.DB.prepare(sql).bind(account.uid, ...values);
    if (action === 'on')
      await run('INSERT OR IGNORE INTO sale_topic (uid, at) VALUES (?, ?)', Date.now()).run();
    if (action === 'off') await run('DELETE FROM sale_topic WHERE uid = ?').run();
    const chosen = await run('SELECT 1 AS chosen FROM sale_topic WHERE uid = ?').first();
    return json({ enabled: Boolean(chosen) });
  } catch (_) {
    return json({ error: 'temporarily-unavailable' }, 503);
  }
}

// The planner keeps all flights in one document.
function flightsOf(document) {
  const text = (fields, name) => fields[name]?.stringValue ?? '';
  return (document?.fields?.flights?.arrayValue?.values ?? []).map(({ mapValue }) => {
    const fields = mapValue?.fields ?? {};
    return {
      id: text(fields, 'id'),
      status: text(fields, 'status'),
      departure: text(fields, 'departure'),
      arrival: text(fields, 'arrival'),
      aircraft: text(fields, 'aircraft'),
      departsAt: Number(fields.departsAt?.integerValue ?? 0),
    };
  });
}

// Returns the flights of the planner; the same run finds the new tickets of the published ones.
export async function announceSales(db, token, fetcher, now) {
  await ensureNoticeTable(db);
  await ensureSaleTable(db);
  const document = await getDocument(token, 'flightSchedule/current', fetcher);
  const flights = flightsOf(document);
  const published = flights.filter(({ status }) => status === 'published');
  if (now - Number(document?.fields?.updatedAt?.integerValue ?? 0) >= QUIET)
    await announceFlights(db, published, now);
  return flights;
}

async function announceFlights(db, published, now) {
  const onSale = published.filter(({ departsAt }) => departsAt > now + SOONEST);
  if (!onSale.length) return;
  const { results } = await db
    .prepare("SELECT id FROM sent_notices WHERE id LIKE 'sale:%' ORDER BY at DESC LIMIT 1000")
    .all();
  const told = new Set(results.map(({ id }) => id));
  const fresh = onSale
    .filter(({ id }) => !told.has('sale:' + id))
    .sort((a, b) => a.departsAt - b.departsAt);
  if (!fresh.length) return;
  const flights = fresh.slice(0, NAMED).map(({ status: _, ...flight }) => flight);
  const detail = JSON.stringify({ flights, more: fresh.length - flights.length });
  // The marks and the queues are written together, so a repeated run adds nothing.
  await db.batch([
    ...fresh.map(({ id }) =>
      db.prepare('INSERT INTO sent_notices (id, at) VALUES (?, ?)').bind('sale:' + id, now),
    ),
    ...noticeForTopic(db, 'sale_topic', fresh[0].id, 'sale', detail),
  ]);
}
