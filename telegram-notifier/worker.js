import { handleMonitoringHealth } from './monitoring.js';
import { handleBrowserPush, runBrowserPush } from './browser-push.js';
import { emailReady, handleEmailChannel, sendPendingEmail } from './email.js';
import { handleForget } from './forget.js';
import { handleSaleTopic } from './sale-notices.js';
import { measureQuery, withReadMetrics } from './read-metrics.js';
import { runRequestEventShadow } from './request-events.js';
import { runDailyRewardNotices } from './daily-reward-notices.js';
import { beginRetention, requestBlocked } from './request-retention.js';
import { escapeHtml, noticeContent } from './notice-text.js';
import {
  handleTelegramLink,
  handleTelegramUpdate,
  runPassengerTelegram,
  sendCard,
} from './passenger-telegram.js';

// Scheduled notification worker. It reads the request fields to build the administrator's
// Telegram message (owner decision, #130); nothing is written to the state database except the cursor.
const PROJECT = 'denis-komarov---aviation';
const BASE = `projects/${PROJECT}/databases/(default)/documents`;
const LINK = 'https://denis7kom.github.io/denis-aviation/requests.html#list-panel';
const LIMIT = 10;
const REQUEST_FIELDS = [
  'createdAt',
  'type',
  'network',
  'date',
  'time',
  'timezone',
  'callsign',
  'route',
  'contact',
  'notes',
  'ownerEmail',
  'status',
  'retentionClaim',
];
const TYPES = { flight: 'Полёт', atc: 'Диспетчер (ATC)' };
const STATUSES = {
  new: 'новая',
  review: 'на рассмотрении',
  confirmed: 'подтверждена',
  declined: 'отклонена',
  completed: 'выполнена',
  cancelled: 'отменена',
};
const NOTES_MAX = 300;
const LOCK_MS = 240_000;
const encoder = new TextEncoder();

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function googleToken(raw, fetcher, scope = 'https://www.googleapis.com/auth/datastore') {
  let key;
  try {
    key = JSON.parse(raw);
  } catch (_) {
    throw new Error('Invalid service account configuration');
  }
  if (
    !key ||
    typeof key !== 'object' ||
    Array.isArray(key) ||
    key.type !== 'service_account' ||
    typeof key.client_email !== 'string' ||
    !key.client_email.trim() ||
    typeof key.private_key !== 'string' ||
    !key.private_key.trim()
  )
    throw new Error('Invalid service account configuration');
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(encoder.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const payload = base64url(
    encoder.encode(
      JSON.stringify({
        iss: key.client_email,
        scope,
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      }),
    ),
  );
  let cryptoKey;
  try {
    const pem = key.private_key.replace(
      /-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,
      '',
    );
    const pkcs8 = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
    cryptoKey = await crypto.subtle.importKey(
      'pkcs8',
      pkcs8,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign'],
    );
  } catch (_) {
    throw new Error('Invalid service account private key');
  }
  const unsigned = `${header}.${payload}`;
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    encoder.encode(unsigned),
  );
  const response = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${base64url(new Uint8Array(signature))}`,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Google token request failed (${response.status})`);
  let data;
  try {
    data = await response.json();
  } catch (_) {
    throw new Error('Invalid Google token response');
  }
  if (!data?.access_token) throw new Error('Google did not provide an access token');
  return data.access_token;
}

function makeQuery(cursor) {
  const values = [{ timestampValue: cursor.created_at }];
  if (cursor.document_name) values.push({ referenceValue: cursor.document_name });
  return {
    structuredQuery: {
      select: { fields: REQUEST_FIELDS.map((fieldPath) => ({ fieldPath })) },
      from: [{ collectionId: 'flightRequests' }],
      orderBy: [
        { field: { fieldPath: 'createdAt' }, direction: 'ASCENDING' },
        { field: { fieldPath: '__name__' }, direction: 'ASCENDING' },
      ],
      startAt: { values, before: !cursor.document_name },
      limit: LIMIT,
    },
  };
}

async function getRequests(token, cursor, fetcher) {
  const results = await measureQuery(fetcher, 'owner_requests', async () => {
    const response = await fetcher(`https://firestore.googleapis.com/v1/${BASE}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(makeQuery(cursor)),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Firestore query failed (${response.status})`);
    const results = await response.json();
    if (!Array.isArray(results)) throw new Error('Invalid Firestore response');
    return results;
  });
  return results
    .filter((row) => row.document)
    .map((row) => {
      const document = row.document;
      const timestamp = document.fields?.createdAt?.timestampValue;
      if (!timestamp || !document.name?.startsWith(`${BASE}/flightRequests/`))
        throw new Error('Invalid request document');
      const text = (name) => document.fields?.[name]?.stringValue?.trim() || '';
      return {
        created_at: timestamp,
        document_name: document.name,
        claimed: Object.hasOwn(document.fields ?? {}, 'retentionClaim'),
        details: Object.fromEntries(
          REQUEST_FIELDS.filter((n) => n !== 'createdAt' && n !== 'retentionClaim').map((n) => [
            n,
            text(n),
          ]),
        ),
      };
    });
}

export function requestMessage(details = {}) {
  const lines = ['<b>📋 Новая заявка на сайте</b>', ''];
  const add = (label, value) => {
    if (value) lines.push(`${label}: <b>${escapeHtml(value)}</b>`);
  };
  add('Тип', TYPES[details.type] || details.type);
  add('Сеть', details.network);
  add('Когда', [details.date, details.time, details.timezone].filter(Boolean).join(' '));
  add('Позывной', details.callsign);
  add('Маршрут', details.route);
  add('Контакт', details.contact);
  add('Заявитель', details.ownerEmail);
  add('Статус', STATUSES[details.status] || details.status);
  const notes = details.notes || '';
  add('Заметки', notes.length > NOTES_MAX ? `${notes.slice(0, NOTES_MAX)}…` : notes);
  return lines.join('\n');
}

async function sendTelegram(env, fetcher, details) {
  const response = await sendCard(env, fetcher, env.TELEGRAM_CHAT_ID, {
    picture: noticeContent('request').picture,
    html: requestMessage(details),
    action: 'Открыть заявки',
    url: LINK,
  });
  if (!response) throw new Error('Telegram connection failed');
  if (!response.ok) throw new Error(`Telegram request failed (${response.status})`);
  let result;
  try {
    result = await response.json();
  } catch (_) {
    throw new Error('Invalid Telegram response');
  }
  if (!result?.ok) throw new Error('Telegram did not accept the message');
}

export async function run(env, fetcher = fetch, retention = null) {
  if (retention && !retention.allowed) return;
  const required = [
    ['DB', env.DB],
    ['GOOGLE_SERVICE_ACCOUNT', env.GOOGLE_SERVICE_ACCOUNT],
    ['TELEGRAM_BOT_TOKEN', env.TELEGRAM_BOT_TOKEN],
    ['TELEGRAM_CHAT_ID', env.TELEGRAM_CHAT_ID],
  ];
  const missing = required
    .filter(([, value]) => !value || (typeof value === 'string' && !value.trim()))
    .map(([name]) => name);
  if (missing.length) throw new Error(`Missing Worker configuration: ${missing.join(', ')}`);
  const id = crypto.randomUUID();
  const now = Date.now();
  const locked = await env.DB.prepare(
    'UPDATE notifier_state SET lock_id = ?, lock_until = ? WHERE id = 1 AND lock_until < ? RETURNING created_at, document_name',
  )
    .bind(id, now + LOCK_MS, now)
    .first();
  if (!locked) {
    const existing = await env.DB.prepare('SELECT id FROM notifier_state WHERE id = 1').first();
    if (!existing) throw new Error('Notification state is not initialized');
    return;
  }
  try {
    const token = await googleToken(env.GOOGLE_SERVICE_ACCOUNT, fetcher);
    const requests = await getRequests(token, locked, fetcher);
    for (const request of requests) {
      const lease = await env.DB.prepare(
        'SELECT lock_id, lock_until FROM notifier_state WHERE id = 1',
      ).first();
      if (!lease || lease.lock_id !== id || lease.lock_until < Date.now() + 20000)
        throw new Error('Notification lease expired');
      const requestId = request.document_name.split('/').at(-1);
      // The settings snapshot may predate atomic retirement and a legitimate same-ID
      // recreation. A missing raw marker is ambiguous: do not advance past that row.
      if (!request.claimed && requestBlocked(retention, requestId)) break;
      if (!request.claimed) await sendTelegram(env, fetcher, request.details);
      const result = await env.DB.prepare(
        'UPDATE notifier_state SET created_at = ?, document_name = ? WHERE id = 1 AND lock_id = ?',
      )
        .bind(request.created_at, request.document_name, id)
        .run();
      if (result.meta.changes !== 1) throw new Error('Could not save notification cursor');
    }
  } finally {
    await env.DB.prepare(
      'UPDATE notifier_state SET lock_id = NULL, lock_until = 0 WHERE id = 1 AND lock_id = ?',
    )
      .bind(id)
      .run();
  }
}

// The guarded path deliberately waits for every request-producing or sending promise before
// acknowledging. The unguarded path below retains its independent existing schedule.
export async function runRetentionNotices(env, fetcher = fetch, rewardContext = null) {
  const retention = await beginRetention(env.DB, Date.now(), env.RETENTION_ACK);
  let drained = false,
    scanFailed = false,
    allStarted = false;
  const lanes = [];
  try {
    let purchaseAllowed = false;
    try {
      purchaseAllowed =
        (await withReadMetrics(
          'notification_scan',
          (measured) => runBrowserPush(env, googleToken, measured, retention, rewardContext),
          fetcher,
        )) === true;
    } catch {
      scanFailed = true;
    }
    if (env.TELEGRAM_BOT_TOKEN?.trim() || env.TELEGRAM_CHAT_ID?.trim())
      lanes.push(
        withReadMetrics('owner_requests', (measured) => run(env, measured, retention), fetcher),
      );
    if (env.TELEGRAM_BOT_TOKEN?.trim())
      lanes.push(runPassengerTelegram(env, fetcher, purchaseAllowed, retention));
    if (emailReady(env))
      lanes.push(sendPendingEmail(env, fetcher, Date.now(), purchaseAllowed, retention));
    allStarted = true;
  } finally {
    // Even an unexpected configuration/setup error must not release the barrier
    // while an already-started promise is dispatching.
    const results = await Promise.allSettled(lanes);
    drained = allStarted && !scanFailed && results.every((result) => result.status === 'fulfilled');
    await retention.finish(drained);
  }
  if (!drained) throw Error('Retention notifier lane failed');
}

export default {
  async fetch(request, env) {
    return (
      (await handleMonitoringHealth(request, env)) ??
      (await handleTelegramLink(request, env)) ??
      (await handleTelegramUpdate(request, env)) ??
      (await handleEmailChannel(request, env)) ??
      (await handleSaleTopic(request, env)) ??
      (await handleForget(request, env)) ??
      handleBrowserPush(request, env, fetch, googleToken)
    );
  },
  async scheduled(_event, env, ctx) {
    // Independent observation lane; no delivery promise waits on it. Absent flag means
    // no extra OAuth, Firestore, D1 or metric work. Never surface event IDs in errors.
    if (env.REQUEST_EVENT_SCAN_SHADOW === 'true')
      ctx.waitUntil(
        withReadMetrics('request_event_shadow', (fetcher) =>
          runRequestEventShadow(env, googleToken, fetcher),
        ).catch(() => undefined),
      );
    const rewardContext = env.SKYCLUB_DAILY_REWARD_REMINDER === 'true' ? {} : null;
    const ordinary = rewardContext ? [] : null;
    const track = (task) => {
      ctx.waitUntil(task);
      ordinary?.push(task);
    };
    const reminderTail = () => {
      if (!ordinary) return;
      // All ordinary PWA/TG/owner/email work and retention barriers settle first.
      // An optional reminder must never delay or fail an operational notice.
      ctx.waitUntil(
        Promise.allSettled(ordinary)
          .then((results) => {
            if (results.every(({ status }) => status === 'fulfilled'))
              return withReadMetrics('daily_reward_reminder', (measured) =>
                runDailyRewardNotices(env, rewardContext, measured),
              );
          })
          .catch(() => console.warn({ event: 'daily-reward-tail-unavailable' })),
      );
    };
    if (env.REQUEST_RETENTION_NOTIFIER === 'true') {
      track(runRetentionNotices(env, fetch, rewardContext));
      reminderTail();
      return;
    }
    if (env.TELEGRAM_BOT_TOKEN?.trim() || env.TELEGRAM_CHAT_ID?.trim()) {
      track(withReadMetrics('owner_requests', (fetcher) => run(env, fetcher)));
    }
    // The scan fills the queues of all channels; the letters and messages leave right after it.
    const scan = withReadMetrics('notification_scan', (fetcher) =>
      runBrowserPush(env, googleToken, fetcher, null, rewardContext),
    );
    track(scan);
    const queued = scan.catch(() => false);
    if (env.TELEGRAM_BOT_TOKEN?.trim())
      track(queued.then((enabled) => runPassengerTelegram(env, fetch, enabled === true)));
    if (emailReady(env))
      track(queued.then((enabled) => sendPendingEmail(env, fetch, Date.now(), enabled === true)));
    reminderTail();
  },
};
