// Email channel (DA-FR-147). Letters go only to the verified address of the Google account that
// switched the channel on, through Brevo. Without its two secrets the channel is not offered.
import { accountFor, json, ORIGIN } from './browser-push.js';
import { noticeContent, SITE } from './notice-text.js';
import { ensureNoticeTable } from './notices.js';

const SEND_LIMIT = 8;
// Brevo switches a key off after 90 idle days and deletes a free account after 4 months.
const IDLE_MS = 60 * 24 * 60 * 60 * 1000;
const LANGUAGES = ['ru', 'en', 'it'];
const TABLES = [
  `CREATE TABLE IF NOT EXISTS email_links (
    uid TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    language TEXT NOT NULL,
    linked_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS email_delivery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL,
    request_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT ''
  )`,
];
const prepared = new WeakSet();

export async function ensureEmailTables(db) {
  if (prepared.has(db)) return;
  for (const sql of TABLES) await db.prepare(sql).run();
  prepared.add(db);
}

export const emailReady = (env) => Boolean(env.BREVO_API_KEY?.trim() && env.MAIL_SENDER?.trim());

export async function handleEmailChannel(request, env, fetcher = fetch) {
  if (new URL(request.url).pathname !== '/email/channel') return null;
  if (request.headers.get('Origin') !== ORIGIN) return json({ error: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return json({});
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const account = await accountFor(request, fetcher);
    if (!account) return json({ error: 'unauthenticated' }, 401);
    const data = await request.json().catch(() => null);
    if (!['status', 'on', 'off'].includes(data?.action))
      return json({ error: 'invalid-action' }, 400);
    const db = env.DB;
    await ensureEmailTables(db);
    if (data.action === 'off')
      await db.batch([
        db.prepare('DELETE FROM email_delivery WHERE uid = ?').bind(account.uid),
        db.prepare('DELETE FROM email_links WHERE uid = ?').bind(account.uid),
      ]);
    if (data.action === 'on') {
      if (!emailReady(env)) return json({ error: 'not-configured' }, 503);
      const language = LANGUAGES.includes(data.language) ? data.language : 'ru';
      await db
        .prepare(
          `INSERT INTO email_links (uid, email, language, linked_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(uid) DO UPDATE SET email = excluded.email, language = excluded.language`,
        )
        .bind(account.uid, account.email, language, new Date().toISOString())
        .run();
    }
    const link = await db
      .prepare('SELECT email FROM email_links WHERE uid = ?')
      .bind(account.uid)
      .first();
    return json({
      available: emailReady(env),
      enabled: Boolean(link),
      email: link?.email ?? account.email,
    });
  } catch (_) {
    return json({ error: 'temporarily-unavailable' }, 503);
  }
}

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (sign) => entities[sign]);

const footer = {
  ru: ['Вы получили это письмо, потому что включили почту в профиле.', 'Отключить уведомления'],
  en: ['You receive this letter because email is on in your profile.', 'Turn notifications off'],
  it: ['Ricevi questa lettera perché l’email è attiva nel tuo profilo.', 'Disattiva le notifiche'],
};
const MONO = "font-family:Menlo,Consolas,'Liberation Mono',monospace";

// The ticket in a letter: the same boarding pass drawn with tables, which mail programs support.
function pass({ from, to, fields }) {
  const cell = ([label, value]) =>
    `<td style="padding:10px 12px 0 0;vertical-align:top;${MONO};font-size:12px;color:#52627C">${escape(label)}<br><span style="font-size:16px;color:#0D1C36">${escape(value)}</span></td>`;
  const rows = [];
  for (let index = 0; index < fields.length; index += 2)
    rows.push(
      `<tr>${fields
        .slice(index, index + 2)
        .map(cell)
        .join('')}</tr>`,
    );
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-top:6px solid #1B5FC4;border-radius:14px;margin:18px 0"><tr><td style="padding:20px">' +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="${MONO};font-size:38px;font-weight:bold;color:#0D1C36">${escape(from)}</td><td align="center" style="color:#1B5FC4;font-size:24px">&#9992;</td><td align="right" style="${MONO};font-size:38px;font-weight:bold;color:#0D1C36">${escape(to)}</td></tr></table>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #DBE3EE;margin-top:12px">${rows.join('')}</table></td></tr></table>`
  );
}

export function letter(kind, detail, language) {
  const content = noticeContent(kind, detail, language);
  const [reason, off] = footer[language] ?? footer.ru;
  const profile = SITE + 'account/#profile';
  const facts = content.pass
    ? `\n\n${content.pass.from} → ${content.pass.to}\n` +
      content.pass.fields.map(([label, value]) => `${label}: ${value}`).join('\n')
    : '';
  return {
    subject: content.title,
    textContent: `${content.title}\n\n${content.body}${facts}\n\n${content.action}: ${content.url}\n\n${reason}\n${off}: ${profile}`,
    htmlContent:
      `<!doctype html><html lang="${escape(language)}"><body style="margin:0;background:#E6EEF9"><div style="max-width:560px;margin:0 auto;padding:24px 16px;font-family:Arial,sans-serif;color:#0D1C36">` +
      `<p style="${MONO};font-size:12px;letter-spacing:2px;color:#52627C;margin:0 0 12px">DENIS AVIATION</p>` +
      `<h1 style="font-size:22px;margin:0 0 10px">${escape(content.title)}</h1><p style="font-size:16px;line-height:1.5;margin:0">${escape(content.body)}</p>` +
      (content.pass ? pass(content.pass) : '') +
      `<p style="margin:20px 0"><a href="${content.url}" style="display:inline-block;padding:14px 22px;border-radius:12px;background:#1B5FC4;color:#fff;text-decoration:none;font-weight:bold">${escape(content.action)}</a></p>` +
      `<p style="font-size:12px;color:#52627C">${escape(reason)} <a href="${profile}" style="color:#1B5FC4">${escape(off)}</a></p></div></body></html>`,
  };
}

const sendLetter = (env, email, content, fetcher) =>
  fetcher('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY.trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Denis Aviation', email: env.MAIL_SENDER.trim() },
      to: [{ email }],
      ...content,
    }),
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);

const markActivity = (db, now) =>
  db
    .prepare(
      `INSERT INTO sent_notices (id, at) VALUES ('email-activity', ?)
       ON CONFLICT(id) DO UPDATE SET at = excluded.at`,
    )
    .bind(now)
    .run();

// One letter to the owner when nothing was sent for 60 days (DA-FR-151). The first one, right
// after the key is added, shows that the channel works.
async function keepActive(env, fetcher, now) {
  const last = await env.DB.prepare(
    "SELECT at FROM sent_notices WHERE id = 'email-activity'",
  ).first();
  if (last && now - last.at < IDLE_MS) return;
  const text =
    'Почта сайта Denis Aviation работает. Это служебное письмо приходит, если 60 дней не было других писем: оно не даёт сервису Brevo отключить ключ и аккаунт. Делать ничего не нужно.';
  const response = await sendLetter(
    env,
    env.MAIL_SENDER.trim(),
    {
      subject: 'Почта Denis Aviation работает',
      textContent: text,
      htmlContent: `<!doctype html><html lang="ru"><body><p>${text}</p></body></html>`,
    },
    fetcher,
  );
  if (!response?.ok)
    throw new Error(`Service letter was not accepted (${response?.status || 'network'})`);
  await markActivity(env.DB, now);
}

export async function sendPendingEmail(env, fetcher = fetch, now = Date.now()) {
  if (!emailReady(env)) return;
  const db = env.DB;
  await ensureEmailTables(db);
  await ensureNoticeTable(db);
  const { results } = await db
    .prepare(
      `SELECT email_delivery.*, email_links.email, email_links.language
       FROM email_delivery JOIN email_links USING (uid) ORDER BY id LIMIT ?`,
    )
    .bind(SEND_LIMIT)
    .all();
  let failure;
  let accepted = false;
  for (const item of results) {
    const response = await sendLetter(
      env,
      item.email,
      letter(item.kind, item.detail, item.language),
      fetcher,
    );
    const status = response?.status ?? 0;
    // A rejected key, an unknown sender or the daily limit concerns every letter: keep the queue.
    if ([401, 402, 403, 429].includes(status)) throw new Error(`Email sending failed (${status})`);
    // 400 means that this letter is refused for good; repeating it would block the others.
    if (response?.ok || status === 400)
      await db.prepare('DELETE FROM email_delivery WHERE id = ?').bind(item.id).run();
    else
      await db
        .prepare(
          'UPDATE email_delivery SET id = (SELECT max(id) + 1 FROM email_delivery) WHERE id = ?',
        )
        .bind(item.id)
        .run();
    if (response?.ok) accepted = true;
    else failure = status;
  }
  if (accepted) await markActivity(db, now);
  else if (failure === undefined) await keepActive(env, fetcher, now);
  if (failure !== undefined) throw new Error(`Email was not accepted (${failure || 'network'})`);
}
