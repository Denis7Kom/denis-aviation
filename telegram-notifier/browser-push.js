import { deliveryBatch, recordScan } from './notification-stats.js';
import { requestBlocked, requestFilter } from './request-retention.js';
import { scanWalletNotices } from './wallet-notices.js';
import { aircraftName } from '../src/data/aircraft-types.js';
import { emailReady, ensureEmailTables } from './email.js';
import { readPurchasePolicy, scanFlight } from './flight-notices.js';
import { ensureGateTables } from './gate-notices.js';
import { noticeFor } from './notices.js';
import { measureQuery } from './read-metrics.js';
import { ensureTelegramTables } from './passenger-telegram.js';

const PROJECT = 'denis-komarov---aviation';
export const BASE = `projects/${PROJECT}/databases/(default)/documents`;
export const ORIGIN = 'https://denis7kom.github.io';
export const ADMIN_EMAIL = 'deniska7best@gmail.com';
const WEB_API_KEY = 'AIzaSyDNhB8EMckVFlh3r2hSJr9KRZv6Pjlv65w';
// Every run looks at the newest requests and at the next few older ones in turn. Each request
// costs one more read, and a free Worker may make 50 requests to other services per run.
const RECENT_SIZE = 8;
const PAGE_SIZE = 4;
const SEND_LIMIT = 10;
const DAY_SECONDS = 86_400;
const byName = { field: { fieldPath: '__name__' }, direction: 'ASCENDING' };
const byTime = { field: { fieldPath: 'createdAt' }, direction: 'ASCENDING' };

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': ORIGIN,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      Vary: 'Origin',
    },
  });
}

export async function accountFor(request, fetcher) {
  const match = /^Bearer ([A-Za-z0-9_.-]{100,4000})$/.exec(
    request.headers.get('Authorization') || '',
  );
  if (!match) return null;
  const result = await fetcher(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${WEB_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: match[1] }),
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!result.ok) return null;
  const account = (await result.json()).users?.[0];
  if (!account?.localId || account.disabled || account.emailVerified !== true) return null;
  return { uid: account.localId, email: account.email, admin: account.email === ADMIN_EMAIL };
}

export async function handleBrowserPush(request, env, fetcher = fetch, authorize = null) {
  const route = new URL(request.url).pathname;
  if (!['/push/config', '/push/device', '/push/test'].includes(route))
    return json({ error: 'not-found' }, 404);
  if (request.headers.get('Origin') !== ORIGIN) return json({ error: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return json({});
  if (!/^[A-Za-z0-9_-]{87}$/.test(env.FCM_VAPID_PUBLIC_KEY || ''))
    return json({ error: 'not-configured' }, 503);
  if (route === '/push/config' && request.method === 'GET')
    return json({ vapidKey: env.FCM_VAPID_PUBLIC_KEY });
  if (route === '/push/config' || request.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const account = await accountFor(request, fetcher);
    if (!account) return json({ error: 'unauthenticated' }, 401);
    const raw = await request.text();
    if (raw.length > 6000) return json({ error: 'too-large' }, 413);
    let data;
    try {
      data = JSON.parse(raw);
    } catch (_) {
      return json({ error: 'invalid-json' }, 400);
    }
    if (!/^[A-Za-z0-9_:-]{40,4096}$/.test(data?.token || ''))
      return json({ error: 'invalid-token' }, 400);
    if (data.remove === true) {
      await env.DB.batch([
        env.DB.prepare(
          'DELETE FROM browser_delivery WHERE token = ? AND EXISTS (SELECT 1 FROM browser_devices WHERE token = ? AND uid = ?)',
        ).bind(data.token, data.token, account.uid),
        env.DB.prepare('DELETE FROM browser_devices WHERE token = ? AND uid = ?').bind(
          data.token,
          account.uid,
        ),
      ]);
      return json({ registered: false });
    }
    const language = ['ru', 'en', 'it'].includes(data.language) ? data.language : 'ru';
    if (route === '/push/test') return await sendTest(env, data.token, account, fetcher, authorize);
    // The device belongs to the account that is signed in on it now (DA-FR-342): what waits for the
    // former one must not be shown to the new one.
    await env.DB.prepare(
      `DELETE FROM browser_delivery WHERE token = ?
       AND EXISTS (SELECT 1 FROM browser_devices WHERE token = ? AND uid != ?)`,
    )
      .bind(data.token, data.token, account.uid)
      .run();
    const result = await env.DB.prepare(
      `INSERT INTO browser_devices (token, uid, is_admin, language, registered_at)
       SELECT ?, ?, ?, ?, ?
       WHERE (SELECT count(*) FROM browser_devices WHERE uid = ?) < 10
          OR EXISTS (SELECT 1 FROM browser_devices WHERE token = ? AND uid = ?)
       ON CONFLICT(token) DO UPDATE SET uid = excluded.uid, language = excluded.language,
         is_admin = excluded.is_admin`,
    )
      .bind(
        data.token,
        account.uid,
        +account.admin,
        language,
        new Date().toISOString(),
        account.uid,
        data.token,
        account.uid,
      )
      .run();
    if (!result.meta.changes) return json({ error: 'registration-conflict' }, 409);
    return json({ registered: true });
  } catch (_) {
    return json({ error: 'temporarily-unavailable' }, 503);
  }
}

export const sendMessage = (fetcher, token, device, data, ttl, urgency = 'high') =>
  fetcher(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        token: device,
        data,
        webpush: { headers: { TTL: String(ttl), Urgency: urgency } },
      },
    }),
    signal: AbortSignal.timeout(10000),
  });

// A notice that the passenger asks for to see that this device gets them (DA-FR-343).
async function sendTest(env, device, account, fetcher, authorize) {
  const own = await env.DB.prepare(
    'SELECT language FROM browser_devices WHERE token = ? AND uid = ?',
  )
    .bind(device, account.uid)
    .first();
  if (!own) return json({ error: 'not-registered' }, 404);
  const token = await authorize(
    env.GOOGLE_SERVICE_ACCOUNT,
    fetcher,
    'https://www.googleapis.com/auth/firebase.messaging',
  );
  const data = { kind: 'test', requestId: '', language: own.language };
  const response = await sendMessage(fetcher, token, device, data, 300);
  return response.ok ? json({ sent: true }) : json({ error: 'not-delivered' }, 502);
}

async function query(token, parent, structuredQuery, fetcher, category) {
  const rows = await measureQuery(fetcher, category, async () => {
    const response = await fetcher(`https://firestore.googleapis.com/v1/${parent}:runQuery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Browser push Firestore query failed (${response.status})`);
    return response.json();
  });
  return rows.flatMap((row) => (row.document ? [row.document] : []));
}

function enqueue(db, requestId, kind, owner, actor) {
  return db
    .prepare(
      `INSERT INTO browser_delivery (token, request_id, kind)
     SELECT token, ?, ? FROM browser_devices
     WHERE (uid = ? OR is_admin = 1) AND uid != ?`,
    )
    .bind(requestId, kind, owner, actor);
}

// Push keeps its own rule for the administrator (see enqueue); Telegram and email go to the owner.
const others = (db, owner, requestId, kind, detail) =>
  noticeFor(db, owner, requestId, kind, String(detail).slice(0, 500)).slice(1);

async function scanRequest(db, token, doc, startedAt, fetcher, hasClients, retention) {
  const requestId = doc.name.split('/').at(-1);
  const owner = doc.fields?.owner?.stringValue;
  const status = doc.fields?.status?.stringValue;
  if (!owner || !status || !/^[A-Za-z0-9_-]{1,128}$/.test(requestId)) return;
  if (requestBlocked(retention, requestId, doc.fields)) return;
  if (!hasClients.has(owner) && !hasClients.has('')) return;

  const old = await db
    .prepare(
      'SELECT status, message_time, message_name FROM browser_request_state WHERE request_id = ?',
    )
    .bind(requestId)
    .first();
  let messageTime = old?.message_time ?? startedAt;
  let messageName = old?.message_name ?? '';
  const messages = await query(
    token,
    doc.name,
    {
      select: {
        fields: [{ fieldPath: 'createdAt' }, { fieldPath: 'authorUid' }, { fieldPath: 'body' }],
      },
      from: [{ collectionId: 'messages' }],
      orderBy: [byTime, byName],
      startAt: {
        values: [
          { timestampValue: messageTime },
          ...(messageName ? [{ referenceValue: messageName }] : []),
        ],
        before: !messageName,
      },
      limit: 10,
    },
    fetcher,
    'request_messages',
  );

  const changes = [];
  if (!old && Date.parse(doc.fields.createdAt?.timestampValue || '') >= Date.parse(startedAt))
    changes.push(enqueue(db, requestId, 'request', owner, ''));
  if (old && old.status !== status) {
    changes.push(enqueue(db, requestId, 'status', owner, ''));
    changes.push(...others(db, owner, requestId, 'status', status));
  }
  for (const message of messages) {
    const author = message.fields?.authorUid?.stringValue;
    if (author) {
      changes.push(enqueue(db, requestId, 'message', owner, author));
      if (author !== owner)
        changes.push(
          ...others(db, owner, requestId, 'message', message.fields?.body?.stringValue || ''),
        );
    }
    messageTime = message.fields.createdAt.timestampValue;
    messageName = message.name;
  }
  if (old && !changes.length && messageName === old.message_name) return;
  changes.push(
    db
      .prepare(
        `INSERT INTO browser_request_state (request_id, status, message_time, message_name)
     VALUES (?, ?, ?, ?) ON CONFLICT(request_id) DO UPDATE SET
     status = excluded.status, message_time = excluded.message_time, message_name = excluded.message_name`,
      )
      .bind(requestId, status, messageTime, messageName),
  );
  await db.batch(changes);
}

// The passenger's name is only for the letter: the push service gets the flight and the seat.
function pushDetail({ kind, detail }) {
  if (['aircraft', 'time', 'cancelled'].includes(kind)) {
    const { passenger: _, reference: __, to, ...about } = JSON.parse(detail);
    return JSON.stringify({ ...about, to: to && aircraftName(to) });
  }
  if (!['ticket', 'purchase'].includes(kind)) return detail;
  const { callsign, departure, arrival, seat, sold, summary, departsAt } = JSON.parse(detail);
  if (kind === 'purchase' && summary === true)
    return JSON.stringify({ summary, callsign, departure, arrival, sold, departsAt });
  return JSON.stringify({ callsign, departure, arrival, seat, sold });
}

async function sendPending(db, token, fetcher, purchaseAllowed, retention) {
  const filter = requestFilter(retention);
  const where = [
    "kind <> 'daily-reward-ready'",
    purchaseAllowed ? '' : "kind <> 'purchase'",
    filter.sql,
  ]
    .filter(Boolean)
    .join(' AND ');
  const { results } = await db
    .prepare(
      `SELECT browser_delivery.*, browser_devices.language
     FROM browser_delivery JOIN browser_devices USING (token)
     ${where ? 'WHERE ' + where : ''}
     ORDER BY id LIMIT ?`,
    )
    .bind(...filter.args, SEND_LIMIT)
    .all();
  let retryStatus;
  const stats = deliveryBatch(db, 'pwa');
  try {
    for (const item of results) {
      // A phone switched off overnight still gets the answer in the morning; an old gate change or an
      // old registration is useless.
      const response = await sendMessage(
        fetcher,
        token,
        item.token,
        {
          kind: item.kind,
          requestId: item.request_id,
          language: item.language,
          ...(item.detail ? { detail: pushDetail(item) } : {}),
        },
        item.kind === 'purchase'
          ? Math.max(
              0,
              Math.min(1800, Math.floor((JSON.parse(item.detail).departsAt - Date.now()) / 1000)),
            )
          : ['gate', 'registration'].includes(item.kind)
            ? 3600
            : DAY_SECONDS,
      ).catch(() => null);
      if (!response?.ok) {
        const status = response?.status ?? 0;
        stats.failed(status);
        const failure = response ? await response.json().catch(() => ({})) : {};
        // 400/404 mean the device token itself is invalid: drop it instead of retrying forever.
        const unregistered =
          [400, 404].includes(status) ||
          failure.error?.details?.some((detail) => detail.errorCode === 'UNREGISTERED');
        if (!unregistered && [401, 403, 429].includes(status))
          throw new Error(`Browser push sending failed (${status})`);
        if (!unregistered) {
          // Keep the delivery for the next cron, behind notifications not tried yet.
          await db
            .prepare(
              'UPDATE browser_delivery SET id = (SELECT max(id) + 1 FROM browser_delivery) WHERE id = ?',
            )
            .bind(item.id)
            .run();
          retryStatus = status;
          continue;
        }
        await db.batch([
          db.prepare('DELETE FROM browser_delivery WHERE token = ?').bind(item.token),
          db.prepare('DELETE FROM browser_devices WHERE token = ?').bind(item.token),
        ]);
        continue;
      }
      stats.accepted(
        await db.prepare('DELETE FROM browser_delivery WHERE id = ?').bind(item.id).run(),
      );
    }
    if (retryStatus !== undefined)
      throw new Error(
        `Browser push retained failed deliveries (${retryStatus || 'network error'})`,
      );
  } finally {
    await stats.flush();
  }
}

export async function runBrowserPush(
  env,
  authorize,
  fetcher = fetch,
  retention = null,
  rewardContext = null,
) {
  const telegramOn = !!env.TELEGRAM_BOT_TOKEN?.trim();
  if (!env.FCM_VAPID_PUBLIC_KEY && !telegramOn && !emailReady(env)) return;
  const db = env.DB;
  await ensureTelegramTables(db);
  await ensureGateTables(db);
  await ensureEmailTables(db);
  const lock = crypto.randomUUID();
  const now = Date.now();
  const scan = await db
    .prepare(
      `UPDATE browser_scan SET lock_until = ?, lock_id = ?
     WHERE id = 1 AND lock_until < ? RETURNING started_at, after_name`,
    )
    .bind(now + 240000, lock, now)
    .first();
  if (!scan) return;
  let scanStatus = 'failed';
  try {
    const { results } = await db
      .prepare('SELECT DISTINCT uid, is_admin FROM browser_devices')
      .all();
    const linked = telegramOn
      ? (await db.prepare('SELECT uid FROM telegram_links').all()).results
      : [];
    const mailed = (await db.prepare('SELECT uid FROM email_links').all()).results;
    // The owner hears of every ticket in Telegram, also when no passenger has a channel.
    const ownerChat = telegramOn && env.TELEGRAM_CHAT_ID?.trim();
    if (!results.length && !linked.length && !mailed.length && !ownerChat) {
      scanStatus = 'skipped';
      return;
    }
    const subscribers = new Set([
      ...results.map((row) => (row.is_admin ? '' : row.uid)),
      ...linked.map((row) => row.uid),
      ...mailed.map((row) => row.uid),
    ]);
    const token = await authorize(
      env.GOOGLE_SERVICE_ACCOUNT,
      fetcher,
      'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
    );
    if (rewardContext) rewardContext.token = token;
    // The owner Telegram request cursor is independent. With no subscribers, the
    // request/message scan cannot enqueue anything; leave its rotation cursor untouched.
    // Only the guarded path moves the existing policy read before any request work.
    // Unknown or contended state skips request scans; other notice lanes are unchanged.
    let purchasePolicy;
    if (retention) {
      purchasePolicy = await readPurchasePolicy(token, fetcher, true);
      await retention.prepare(
        purchasePolicy.retentionVersion,
        token,
        fetcher,
        purchasePolicy.retentionRetiredVersion,
      );
    }
    let next;
    if (subscribers.size && (!retention || retention.allowed)) {
      const requests = {
        select: {
          fields: [
            { fieldPath: 'createdAt' },
            { fieldPath: 'status' },
            { fieldPath: 'owner' },
            { fieldPath: 'retentionClaim' },
          ],
        },
        from: [{ collectionId: 'flightRequests' }],
      };

      const docs = await query(
        token,
        BASE,
        {
          ...requests,
          orderBy: [byName],
          ...(scan.after_name
            ? {
                startAt: { values: [{ referenceValue: scan.after_name }], before: false },
              }
            : {}),
          limit: PAGE_SIZE,
        },
        fetcher,
        'request_page',
      );
      // Only a short first page proves completeness, including legacy rows without createdAt.
      const complete = !scan.after_name && docs.length < PAGE_SIZE;
      const recent = complete
        ? [...docs].sort((a, b) =>
            (b.fields?.createdAt?.timestampValue ?? '').localeCompare(
              a.fields?.createdAt?.timestampValue ?? '',
            ),
          )
        : await query(
            token,
            BASE,
            { ...requests, orderBy: [{ ...byTime, direction: 'DESCENDING' }], limit: RECENT_SIZE },
            fetcher,
            'request_recent',
          );
      const seen = new Set(recent.map((doc) => doc.name));
      for (const doc of [...recent, ...docs.filter((doc) => !seen.has(doc.name))])
        await scanRequest(db, token, doc, scan.started_at, fetcher, subscribers, retention);
      next = docs.length === PAGE_SIZE ? docs.at(-1).name : '';
    }
    purchasePolicy ??= await readPurchasePolicy(token, fetcher);
    let partial = false;
    if (env.SKYCLUB_MANUAL_SM === 'true') {
      // A damaged wallet event must not block flight, request or existing channel delivery.
      // Keep the durable cursor unchanged at the failed event and retry on the next scan.
      try {
        await scanWalletNotices(db, token, fetcher, now, purchasePolicy.walletNoticeVersion);
      } catch {
        partial = true;
        console.warn({ event: 'wallet-notice-scan-failed' });
      }
    }
    const summaryComplete = await scanFlight(db, token, fetcher, now, purchasePolicy);
    if (next !== undefined)
      await db
        .prepare('UPDATE browser_scan SET after_name = ? WHERE id = 1 AND lock_id = ?')
        .bind(next, lock)
        .run();
    scanStatus =
      partial ||
      !summaryComplete ||
      purchasePolicy.enabled === null ||
      (retention && !retention.allowed)
        ? 'partial'
        : 'success';
    if (env.FCM_VAPID_PUBLIC_KEY)
      await sendPending(db, token, fetcher, purchasePolicy.enabled === true, retention);
    if (rewardContext) rewardContext.purchaseAllowed = purchasePolicy.enabled === true;
    return purchasePolicy.enabled === true;
  } finally {
    await db
      .prepare(
        'UPDATE browser_scan SET lock_until = 0, lock_id = NULL WHERE id = 1 AND lock_id = ?',
      )
      .bind(lock)
      .run();
    await recordScan(db, scanStatus, now);
  }
}
