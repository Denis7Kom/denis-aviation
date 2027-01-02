import { deliveryBatch } from './notification-stats.js';
import { requestFilter } from './request-retention.js';
// Email channel (DA-FR-147). Letters go only to the verified address of the Google account that
// switched the channel on, through Brevo. Without its two secrets the channel is not offered.
import { accountFor, json, ORIGIN } from './browser-push.js';
import { escapeHtml as escape, noticeContent, SITE } from './notice-text.js';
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

const footer = {
  ru: ['Вы получили это письмо, потому что включили почту в профиле.', 'Отключить уведомления'],
  en: ['You receive this letter because email is on in your profile.', 'Turn notifications off'],
  it: ['Ricevi questa lettera perché l’email è attiva nel tuo profilo.', 'Disattiva le notifiche'],
};
const MONO = "font-family:Menlo,Consolas,'Liberation Mono',monospace";

// The ticket in a letter: the same boarding pass drawn with tables, which mail programs support.
function pass({ from, to, fields }) {
  const cell = ([label, value]) =>
    `<td style="padding:10px 12px 0 0;vertical-align:top;${MONO};font-size:12px;color:#5E534C">${escape(label)}<br><span style="font-size:16px;color:#1B1416">${escape(value)}</span></td>`;
  const rows = [];
  for (let index = 0; index < fields.length; index += 2)
    rows.push(
      `<tr>${fields
        .slice(index, index + 2)
        .map(cell)
        .join('')}</tr>`,
    );
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5EEE3;border-top:6px solid #1A55B0;border-radius:14px;margin:18px 0"><tr><td style="padding:20px">' +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="${MONO};font-size:38px;font-weight:bold;color:#1B1416">${escape(from)}</td><td align="center" style="color:#1A55B0;font-size:24px">&#9992;</td><td align="right" style="${MONO};font-size:38px;font-weight:bold;color:#1B1416">${escape(to)}</td></tr></table>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #D8CAB6;margin-top:12px">${rows.join('')}</table></td></tr></table>`
  );
}

// What changed, the former value struck through: a gate, a time or an aircraft.
const changed = ([before, now], accent) =>
  `<p style="margin:18px 0 0;padding:14px 18px;background:#F5EEE3;border-radius:12px;${MONO};font-size:20px;line-height:1.5;color:#1B1416">` +
  (before
    ? `<span style="color:#5E534C;text-decoration:line-through">${escape(before)}</span> &rarr; `
    : '') +
  `<strong style="color:${accent}">${escape(now)}</strong></p>`;

export function letter(kind, detail, language) {
  const content = noticeContent(kind, detail, language);
  const { title, body, action, url, accent, change } = content;
  const [reason, off] = footer[language] ?? footer.ru;
  const profile = SITE + 'account/#profile';
  const facts = content.pass
    ? `\n\n${content.pass.from} → ${content.pass.to}\n` +
      content.pass.fields.map(([label, value]) => `${label}: ${value}`).join('\n')
    : '';
  return {
    subject: title,
    textContent: `${title}\n\n${body}${facts}\n\n${action}: ${url}\n\n${reason}\n${off}: ${profile}`,
    htmlContent:
      `<!doctype html><html lang="${escape(language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light only"><title>${escape(title)}</title></head>` +
      '<body style="margin:0;background:#EFE7DA;font-family:Arial,sans-serif;color:#1B1416">' +
      // The first line that a mail program shows next to the subject.
      `<div style="display:none;max-height:0;overflow:hidden">${escape(body)}</div>` +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFDF8;border-radius:18px;overflow:hidden">' +
      `<tr><td style="padding:16px 28px;background:#0B1D3A;${MONO};font-size:13px;letter-spacing:3px;color:#FFFDF8"><img src="${SITE}assets/icons/icon-192.png" width="32" height="32" alt="" style="vertical-align:middle;border:0;margin-right:10px">DENIS AVIATION</td></tr>` +
      // The heading below says the same as the picture: a screen reader does not read it twice.
      `<tr><td style="line-height:0;border-bottom:5px solid ${accent}"><img src="${content.picture}" width="600" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>` +
      `<tr><td align="left" style="padding:26px 28px 30px"><h1 style="font-size:24px;line-height:1.25;margin:0 0 12px">${escape(title)}</h1>` +
      `<p style="font-size:16px;line-height:1.55;margin:0">${escape(body).replaceAll('\n', '<br>')}</p>` +
      (change ? changed(change, accent) : '') +
      (content.pass ? pass(content.pass) : '') +
      `<p style="margin:24px 0 0"><a href="${url}" style="display:inline-block;padding:15px 26px;border-radius:12px;background:${accent};color:#ffffff;font-size:16px;text-decoration:none;font-weight:bold">${escape(action)}</a></p></td></tr></table>` +
      `<p style="max-width:600px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#5E534C">${escape(reason)} <a href="${profile}" style="color:#1A55B0">${escape(off)}</a></p></td></tr></table></body></html>`,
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

// One bounded marker per HTTP status (or network), not one row per letter.
export const emailFailureCode = (status) =>
  Number.isInteger(status) && status >= 100 && status <= 599 ? String(status) : 'network';
const markFailure = async (db, now, status) => {
  try {
    await db
      .prepare(
        `INSERT INTO sent_notices (id, at) VALUES (?, ?)
     ON CONFLICT(id) DO UPDATE SET at = max(at, excluded.at)`,
      )
      .bind('email-failure:' + emailFailureCode(status), now)
      .run();
  } catch {
    /* Diagnostics must not change delivery semantics. */
  }
};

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
  if (!response?.ok) {
    await markFailure(env.DB, now, response?.status);
    throw new Error(`Service letter was not accepted (${response?.status || 'network'})`);
  }
  await markActivity(env.DB, now);
}

export async function sendPendingEmail(
  env,
  fetcher = fetch,
  now = Date.now(),
  purchaseAllowed = true,
  retention = null,
) {
  if (!emailReady(env)) return;
  const db = env.DB;
  await ensureEmailTables(db);
  await ensureNoticeTable(db);
  const filter = requestFilter(retention);
  const where = [purchaseAllowed ? '' : "kind <> 'purchase'", filter.sql]
    .filter(Boolean)
    .join(' AND ');
  const { results } = await db
    .prepare(
      `SELECT email_delivery.*, email_links.email, email_links.language
       FROM email_delivery JOIN email_links USING (uid)
       ${where ? 'WHERE ' + where : ''} ORDER BY id LIMIT ?`,
    )
    .bind(...filter.args, SEND_LIMIT)
    .all();
  let failure;
  let accepted = false;
  const stats = deliveryBatch(db, 'email');
  try {
    for (const item of results) {
      const response = await sendLetter(
        env,
        item.email,
        letter(item.kind, item.detail, item.language),
        fetcher,
      );
      const status = response?.status ?? 0;
      if (!response?.ok) stats.failed(status);
      // A rejected key, an unknown sender or the daily limit concerns every letter: keep the queue.
      if ([401, 402, 403, 429].includes(status)) {
        await markFailure(db, now, status);
        throw new Error(`Email sending failed (${status})`);
      }
      // 400 means that this letter is refused for good; repeating it would block the others.
      if (response?.ok || status === 400) {
        const removed = await db
          .prepare('DELETE FROM email_delivery WHERE id = ?')
          .bind(item.id)
          .run();
        if (response.ok) stats.accepted(removed);
      } else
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
    if (failure !== undefined) {
      await markFailure(db, now, failure);
      throw new Error(`Email was not accepted (${failure || 'network'})`);
    }
  } finally {
    await stats.flush();
  }
}
