// Passenger Telegram channel (DA-FR-135, DA-FR-136, DA-FR-138).
// A signed-in passenger asks for a single-use code, opens the bot link and presses Start.
// The cron run reads the bot's updates, links the chat to the account and later delivers the
// queued notices. Nothing about a passenger's contact or email is ever sent to Telegram.
import { accountFor, json, ORIGIN } from './browser-push.js';
import { gateText } from './gate-notices.js';

const SITE = 'https://denis7kom.github.io/denis-aviation/';
const CODE_TTL_MS = 15 * 60 * 1000;
const SEND_LIMIT = 14;
const REPLY_MAX = 150;
const STATUSES = {
  new: 'новая',
  review: 'на рассмотрении',
  confirmed: 'подтверждена',
  declined: 'отклонена',
  completed: 'выполнена',
  cancelled: 'отменена',
};
const TABLES = [
  `CREATE TABLE IF NOT EXISTS telegram_links (
    uid TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL UNIQUE,
    linked_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS telegram_codes (
    code TEXT PRIMARY KEY,
    uid TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS telegram_offset (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    next_update INTEGER NOT NULL DEFAULT 0
  )`,
  `INSERT OR IGNORE INTO telegram_offset (id, next_update) VALUES (1, 0)`,
  `CREATE TABLE IF NOT EXISTS telegram_delivery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL,
    request_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT ''
  )`,
];
const prepared = new WeakSet();

// The tables are created on first use, so no manual database step is needed.
export async function ensureTelegramTables(db) {
  if (prepared.has(db)) return;
  for (const sql of TABLES) await db.prepare(sql).run();
  prepared.add(db);
}

export function noticeText(kind, detail = '') {
  if (kind === 'gate') return `${gateText(detail)}\n${SITE}`;
  if (kind === 'status')
    return `Статус вашей заявки изменён: ${STATUSES[detail] || detail}.\n${SITE}requests.html#list-panel`;
  if (kind === 'message') {
    const text = detail.length > REPLY_MAX ? `${detail.slice(0, REPLY_MAX)}…` : detail;
    return `Новый ответ по вашей заявке: ${text}\n${SITE}requests.html#list-panel`;
  }
  return `Новое событие по вашей заявке.\n${SITE}requests.html#list-panel`;
}

// Queues a notice for the owner of a request when a chat is linked; the actor never notifies themselves.
export function queueTelegram(db, requestId, kind, owner, actor, detail = '') {
  return db
    .prepare(
      `INSERT INTO telegram_delivery (uid, request_id, kind, detail)
       SELECT uid, ?, ?, ? FROM telegram_links WHERE uid = ? AND uid != ?`,
    )
    .bind(requestId, kind, String(detail).slice(0, 500), owner, actor);
}

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

async function botName(env, fetcher) {
  const response = await fetcher(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getMe`, {
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  const result = response?.ok ? await response.json().catch(() => null) : null;
  return /^[A-Za-z0-9_]{3,64}$/.test(result?.result?.username || '') ? result.result.username : '';
}

export async function handleTelegramLink(request, env, fetcher = fetch) {
  if (new URL(request.url).pathname !== '/telegram/link') return null;
  if (request.headers.get('Origin') !== ORIGIN) return json({ error: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return json({});
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.TELEGRAM_BOT_TOKEN?.trim()) return json({ error: 'not-configured' }, 503);
  try {
    const account = await accountFor(request, fetcher);
    if (!account) return json({ error: 'unauthenticated' }, 401);
    let data;
    try {
      data = JSON.parse(await request.text());
    } catch (_) {
      return json({ error: 'invalid-json' }, 400);
    }
    const db = env.DB;
    await ensureTelegramTables(db);
    const link = await db
      .prepare('SELECT 1 AS linked FROM telegram_links WHERE uid = ?')
      .bind(account.uid)
      .first();
    if (data?.action === 'unlink') {
      await db.batch([
        db.prepare('DELETE FROM telegram_delivery WHERE uid = ?').bind(account.uid),
        db.prepare('DELETE FROM telegram_codes WHERE uid = ?').bind(account.uid),
        db.prepare('DELETE FROM telegram_links WHERE uid = ?').bind(account.uid),
      ]);
      return json({ linked: false });
    }
    if (data?.action === 'status') return json({ linked: !!link });
    if (data?.action !== 'code') return json({ error: 'invalid-action' }, 400);
    const name = await botName(env, fetcher);
    if (!name) return json({ error: 'temporarily-unavailable' }, 503);
    const code = randomCode();
    await db.batch([
      db
        .prepare('DELETE FROM telegram_codes WHERE uid = ? OR expires_at < ?')
        .bind(account.uid, Date.now()),
      db
        .prepare('INSERT INTO telegram_codes (code, uid, expires_at) VALUES (?, ?, ?)')
        .bind(code, account.uid, Date.now() + CODE_TTL_MS),
    ]);
    return json({ linked: !!link, url: `https://t.me/${name}?start=${code}` });
  } catch (_) {
    return json({ error: 'temporarily-unavailable' }, 503);
  }
}

async function telegram(env, fetcher, method, payload) {
  return fetcher(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
}

async function readUpdates(env, fetcher) {
  const db = env.DB;
  const { next_update: offset } = await db
    .prepare('SELECT next_update FROM telegram_offset WHERE id = 1')
    .first();
  const response = await telegram(env, fetcher, 'getUpdates', {
    offset,
    timeout: 0,
    limit: 50,
    allowed_updates: ['message'],
  });
  if (!response?.ok) throw new Error(`Telegram updates failed (${response?.status ?? 'network'})`);
  const updates = (await response.json().catch(() => null))?.result;
  if (!Array.isArray(updates)) throw new Error('Invalid Telegram updates');
  let next = offset;
  for (const update of updates) {
    next = Math.max(next, update.update_id + 1);
    const message = update.message;
    const chat = message?.chat;
    if (chat?.type !== 'private' || typeof message.text !== 'string') continue;
    const chatId = String(chat.id);
    const text = message.text.trim();
    if (/^\/stop(@\w+)?$/.test(text)) {
      await db.batch([
        db
          .prepare(
            'DELETE FROM telegram_delivery WHERE uid IN (SELECT uid FROM telegram_links WHERE chat_id = ?)',
          )
          .bind(chatId),
        db.prepare('DELETE FROM telegram_links WHERE chat_id = ?').bind(chatId),
      ]);
      await telegram(env, fetcher, 'sendMessage', {
        chat_id: chatId,
        text: 'Уведомления отключены. Подключить снова можно в кабинете на сайте.',
      });
      continue;
    }
    const code = /^\/start(?:@\w+)? ([A-Za-z0-9_-]{16,64})$/.exec(text)?.[1];
    if (!code) {
      await telegram(env, fetcher, 'sendMessage', {
        chat_id: chatId,
        text: `Я присылаю уведомления сайта Denis Aviation. Подключить чат можно в кабинете: ${SITE}account/#profile`,
      });
      continue;
    }
    // A code works once: the delete decides who gets it.
    const used = await db
      .prepare('DELETE FROM telegram_codes WHERE code = ? AND expires_at >= ? RETURNING uid')
      .bind(code, Date.now())
      .first();
    if (!used) {
      await telegram(env, fetcher, 'sendMessage', {
        chat_id: chatId,
        text: 'Ссылка устарела или уже использована. Получите новую в кабинете на сайте.',
      });
      continue;
    }
    await db.batch([
      db.prepare('DELETE FROM telegram_links WHERE uid = ? OR chat_id = ?').bind(used.uid, chatId),
      db
        .prepare('INSERT INTO telegram_links (uid, chat_id, linked_at) VALUES (?, ?, ?)')
        .bind(used.uid, chatId, new Date().toISOString()),
    ]);
    await telegram(env, fetcher, 'sendMessage', {
      chat_id: chatId,
      text: 'Telegram подключён. Сюда придут смена статуса заявки и ответы по ней. Отключить: /stop.',
    });
  }
  if (next !== offset)
    await db.prepare('UPDATE telegram_offset SET next_update = ? WHERE id = 1').bind(next).run();
}

async function sendPending(env, fetcher) {
  const db = env.DB;
  const { results } = await db
    .prepare(
      `SELECT telegram_delivery.*, telegram_links.chat_id
       FROM telegram_delivery JOIN telegram_links USING (uid) ORDER BY id LIMIT ?`,
    )
    .bind(SEND_LIMIT)
    .all();
  let failure;
  for (const item of results) {
    const response = await telegram(env, fetcher, 'sendMessage', {
      chat_id: item.chat_id,
      text: noticeText(item.kind, item.detail),
      disable_web_page_preview: true,
    });
    if (response?.ok) {
      await db.prepare('DELETE FROM telegram_delivery WHERE id = ?').bind(item.id).run();
      continue;
    }
    const status = response?.status ?? 0;
    if (status === 403 || status === 400) {
      // The chat blocked the bot or no longer exists: drop the link and its queue.
      await db.batch([
        db.prepare('DELETE FROM telegram_delivery WHERE uid = ?').bind(item.uid),
        db.prepare('DELETE FROM telegram_links WHERE uid = ?').bind(item.uid),
      ]);
      continue;
    }
    // Keep the notice for the next run, behind the ones not tried yet.
    await db
      .prepare(
        'UPDATE telegram_delivery SET id = (SELECT max(id) + 1 FROM telegram_delivery) WHERE id = ?',
      )
      .bind(item.id)
      .run();
    failure = status;
  }
  if (failure !== undefined)
    throw new Error(`Passenger Telegram retained failed notices (${failure || 'network error'})`);
}

export async function runPassengerTelegram(env, fetcher = fetch) {
  if (!env.TELEGRAM_BOT_TOKEN?.trim() || !env.DB) return;
  await ensureTelegramTables(env.DB);
  let failure;
  try {
    await readUpdates(env, fetcher);
  } catch (error) {
    failure = error;
  }
  await sendPending(env, fetcher);
  if (failure) throw failure;
}
