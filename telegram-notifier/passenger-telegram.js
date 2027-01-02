import { deliveryBatch } from './notification-stats.js';
import { requestFilter } from './request-retention.js';
// Passenger Telegram channel (DA-FR-135, DA-FR-136, DA-FR-138, DA-FR-360 to 363).
// A signed-in passenger asks for a single-use code, opens the bot link and presses Start.
// Telegram hands every message of the bot to the Worker at once (webhook, DA-FR-360); the cron run
// keeps the webhook in place and delivers the queued notices. Nothing about a passenger's contact or email is ever sent to a passenger's chat.
import { NOTIFIER } from '../src/account/notifier.js';
import { accountFor, json, ORIGIN } from './browser-push.js';
import { escapeHtml, noticeContent, SITE } from './notice-text.js';
import { OWNER_CHAT } from './notices.js';

const CODE_TTL_MS = 15 * 60 * 1000;
// Telegram keeps an undelivered message for a day; a code is kept as long, so that the moment of
// the press decides and not the moment of the delivery (DA-FR-361).
const CODE_KEEP_MS = 24 * 60 * 60 * 1000;
const HOOK_PATH = '/telegram/update';
const HOOK_RETRY_MS = 10 * 60 * 1000;
const LANGUAGES = ['ru', 'en', 'it'];
const SEND_LIMIT = 10;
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
  `CREATE TABLE IF NOT EXISTS telegram_languages (
    uid TEXT PRIMARY KEY,
    language TEXT NOT NULL
  )`,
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

// What the bot itself says (DA-FR-362).
const replies = {
  ru: {
    linked:
      'Telegram подключён. Сюда придут билеты, смена гейта, открытие регистрации и новости по заявкам. Отключить: /stop.',
    stopped: 'Уведомления отключены. Подключить снова можно в кабинете на сайте.',
    expired: 'Ссылка устарела или уже использована. Получите новую в кабинете на сайте.',
    hello: `Я присылаю уведомления сайта Denis Aviation. Подключить чат можно в кабинете: ${SITE}account/#profile`,
  },
  en: {
    linked:
      'Telegram is connected. Tickets, gate changes, open registration and news about your requests will come here. To turn off: /stop.',
    stopped: 'Notifications are off. You can connect again in your cabinet on the site.',
    expired:
      'The link has expired or has already been used. Get a new one in your cabinet on the site.',
    hello: `I send the notifications of the Denis Aviation site. You can connect this chat in your cabinet: ${SITE}account/#profile`,
  },
  it: {
    linked:
      'Telegram è collegato. Qui arriveranno biglietti, cambi di gate, apertura della registrazione e novità sulle richieste. Per disattivare: /stop.',
    stopped: 'Notifiche disattivate. Puoi ricollegarti nell’area personale del sito.',
    expired: 'Il link è scaduto o già usato. Richiedine uno nuovo nell’area personale del sito.',
    hello: `Invio le notifiche del sito Denis Aviation. Puoi collegare questa chat nell’area personale: ${SITE}account/#profile`,
  },
};

// A chat that is not linked yet is answered in the language of its Telegram.
function chatLanguage(code) {
  const language = String(code || 'ru').slice(0, 2);
  return LANGUAGES.includes(language) ? language : 'en';
}

// Telegram allows a caption of 1024 characters under a photo.
const CAPTION_MAX = 1024;

// The words under the picture, in the HTML of Telegram (DA-FR-311).
export function noticeText(kind, detail = '', language = 'ru') {
  const { sign, title, body, change } = noticeContent(kind, detail, language);
  const [before, now] = change ?? [];
  return [
    `<b>${sign} ${escapeHtml(title)}</b>`,
    ...(now ? [`${before ? `<s>${escapeHtml(before)}</s> → ` : ''}<b>${escapeHtml(now)}</b>`] : []),
    escapeHtml(body),
  ].join('\n\n');
}

// A photo with words and one button. A picture that Telegram cannot get must not hold the notice
// back: then only the words are sent, and the second answer speaks of the chat itself.
export async function sendCard(env, fetcher, chatId, { picture, html, action, url }) {
  const card = {
    chat_id: chatId,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: [[{ text: action, url }]] },
  };
  if (html.length <= CAPTION_MAX) {
    const response = await telegram(env, fetcher, 'sendPhoto', {
      ...card,
      photo: picture,
      caption: html,
    });
    if (response?.status !== 400) return response;
  }
  return telegram(env, fetcher, 'sendMessage', {
    ...card,
    text: html,
    link_preview_options: { is_disabled: true },
  });
}

// A quiet, text-only optional reward reminder. No email or image upload.
export function sendDailyRewardTelegram(env, fetcher, chatId, language) {
  const notice = noticeContent('daily-reward-ready', '', language);
  return telegram(env, fetcher, 'sendMessage', {
    chat_id: chatId,
    parse_mode: 'HTML',
    text: noticeText('daily-reward-ready', '', language),
    disable_notification: true,
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [[{ text: notice.action, url: notice.url }]] },
  });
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
        db.prepare('DELETE FROM telegram_languages WHERE uid = ?').bind(account.uid),
      ]);
      return json({ linked: false });
    }
    // The bot speaks the language in which the passenger last had the cabinet open.
    if (LANGUAGES.includes(data?.language) && (link || data.action === 'code'))
      await db
        .prepare(
          `INSERT INTO telegram_languages (uid, language) VALUES (?, ?)
           ON CONFLICT(uid) DO UPDATE SET language = excluded.language
           WHERE language != excluded.language`,
        )
        .bind(account.uid, data.language)
        .run();
    if (data?.action === 'status') return json({ linked: !!link });
    if (data?.action !== 'code') return json({ error: 'invalid-action' }, 400);
    const name = await botName(env, fetcher);
    if (!name) return json({ error: 'temporarily-unavailable' }, 503);
    const code = randomCode();
    await db.batch([
      db
        .prepare('DELETE FROM telegram_codes WHERE uid = ? OR expires_at < ?')
        .bind(account.uid, Date.now() - CODE_KEEP_MS),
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

// Only Telegram knows this word: it comes with every message and is made of the bot's own secret,
// so there is no second secret to keep.
async function hookSecret(env) {
  const bytes = new TextEncoder().encode(`webhook:${env.TELEGRAM_BOT_TOKEN.trim()}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function sameText(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++)
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

// Sets the webhook once and again if it is gone or Telegram has lately failed to deliver.
async function keepWebhook(env, fetcher) {
  const url = NOTIFIER + HOOK_PATH;
  const response = await telegram(env, fetcher, 'getWebhookInfo', {});
  const info = response?.ok ? (await response.json().catch(() => null))?.result : null;
  if (!info) throw new Error(`Telegram webhook check failed (${response?.status ?? 'network'})`);
  const failedAt = (info.last_error_date ?? 0) * 1000;
  if (info.url === url && failedAt < Date.now() - HOOK_RETRY_MS) return;
  const set = await telegram(env, fetcher, 'setWebhook', {
    url,
    secret_token: await hookSecret(env),
    allowed_updates: ['message'],
    max_connections: 5,
  });
  if (!set?.ok) throw new Error(`Telegram webhook was not set (${set?.status ?? 'network'})`);
}

async function handleMessage(env, fetcher, message) {
  const db = env.DB;
  const chat = message?.chat;
  if (chat?.type !== 'private' || typeof message.text !== 'string') return;
  const chatId = String(chat.id);
  const text = message.text.trim();
  const say = (key, language) =>
    telegram(env, fetcher, 'sendMessage', { chat_id: chatId, text: replies[language][key] });
  const known = await db
    .prepare(
      `SELECT telegram_links.uid, language FROM telegram_links
       LEFT JOIN telegram_languages USING (uid) WHERE chat_id = ?`,
    )
    .bind(chatId)
    .first();
  const language = known ? (known.language ?? 'ru') : chatLanguage(message.from?.language_code);
  if (/^\/stop(@\w+)?$/.test(text)) {
    if (known) await dropLink(db, known.uid);
    await say('stopped', language);
    return;
  }
  const code = /^\/start(?:@\w+)? ([A-Za-z0-9_-]{16,64})$/.exec(text)?.[1];
  if (!code) {
    await say('hello', language);
    return;
  }
  // A code works once: the delete decides who gets it.
  const pressedAt = Math.min(Date.now(), (message.date ?? Infinity) * 1000);
  const used = await db
    .prepare('DELETE FROM telegram_codes WHERE code = ? AND expires_at >= ? RETURNING uid')
    .bind(code, pressedAt)
    .first();
  if (!used) {
    await say('expired', language);
    return;
  }
  await db.batch([
    db.prepare('DELETE FROM telegram_links WHERE uid = ? OR chat_id = ?').bind(used.uid, chatId),
    db
      .prepare('INSERT INTO telegram_links (uid, chat_id, linked_at) VALUES (?, ?, ?)')
      .bind(used.uid, chatId, new Date().toISOString()),
  ]);
  const own = await db
    .prepare('SELECT language FROM telegram_languages WHERE uid = ?')
    .bind(used.uid)
    .first();
  await say('linked', own?.language ?? language);
}

// Every message to the bot, from Telegram itself. Any other sender gets 403.
export async function handleTelegramUpdate(request, env, fetcher = fetch) {
  if (new URL(request.url).pathname !== HOOK_PATH) return null;
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!env.TELEGRAM_BOT_TOKEN?.trim()) return json({ error: 'not-configured' }, 503);
  const secret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '';
  if (!sameText(secret, await hookSecret(env))) return json({ error: 'forbidden' }, 403);
  const update = await request.json().catch(() => null);
  try {
    await ensureTelegramTables(env.DB);
    await handleMessage(env, fetcher, update?.message);
    return json({});
  } catch (_) {
    // Telegram brings the message again.
    return json({ error: 'temporarily-unavailable' }, 503);
  }
}

function dropLink(db, uid) {
  return db.batch([
    db.prepare('DELETE FROM telegram_delivery WHERE uid = ?').bind(uid),
    db.prepare('DELETE FROM telegram_links WHERE uid = ?').bind(uid),
    db.prepare('DELETE FROM telegram_languages WHERE uid = ?').bind(uid),
  ]);
}

// The chat blocked the bot or no longer exists. Any other refusal is about the message itself.
async function chatGone(response) {
  if (response?.status === 403) return true;
  if (response?.status !== 400) return false;
  const answer = await response.json().catch(() => null);
  return /chat not found|user is deactivated|PEER_ID_INVALID/i.test(answer?.description ?? '');
}

async function sendPending(env, fetcher, purchaseAllowed, retention) {
  const filter = requestFilter(retention);
  const db = env.DB;
  const { results } = await db
    .prepare(
      `SELECT * FROM (
         SELECT telegram_delivery.*, telegram_languages.language,
           CASE telegram_delivery.uid WHEN ? THEN ? ELSE telegram_links.chat_id END AS chat_id
         FROM telegram_delivery LEFT JOIN telegram_links USING (uid)
         LEFT JOIN telegram_languages USING (uid)
       ) WHERE chat_id IS NOT NULL AND kind <> 'daily-reward-ready' ${purchaseAllowed ? '' : "AND kind <> 'purchase'"} ${filter.sql ? 'AND ' + filter.sql : ''} ORDER BY id LIMIT ?`,
    )
    .bind(OWNER_CHAT, env.TELEGRAM_CHAT_ID?.trim() || null, ...filter.args, SEND_LIMIT)
    .all();
  let failure;
  const stats = deliveryBatch(db, 'telegram');
  try {
    for (const item of results) {
      const language = item.language ?? 'ru';
      const response = await sendCard(env, fetcher, item.chat_id, {
        ...noticeContent(item.kind, item.detail, language),
        html: noticeText(item.kind, item.detail, language),
      });
      if (response?.ok) {
        stats.accepted(
          await db.prepare('DELETE FROM telegram_delivery WHERE id = ?').bind(item.id).run(),
        );
        continue;
      }
      const status = response?.status ?? 0;
      stats.failed(status);
      if (await chatGone(response)) {
        await dropLink(db, item.uid);
        continue;
      }
      if (status === 400) {
        // Telegram will never take this message; the chat and the other notices stay (DA-FR-363).
        await db.prepare('DELETE FROM telegram_delivery WHERE id = ?').bind(item.id).run();
        failure = status;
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
      throw new Error(`Passenger Telegram could not send notices (${failure || 'network error'})`);
  } finally {
    await stats.flush();
  }
}

export async function runPassengerTelegram(
  env,
  fetcher = fetch,
  purchaseAllowed = true,
  retention = null,
) {
  if (!env.TELEGRAM_BOT_TOKEN?.trim() || !env.DB) return;
  await ensureTelegramTables(env.DB);
  let failure;
  try {
    await keepWebhook(env, fetcher);
  } catch (error) {
    failure = error;
  }
  await sendPending(env, fetcher, purchaseAllowed, retention);
  if (failure) throw failure;
}
