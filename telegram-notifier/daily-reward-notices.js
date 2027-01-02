// A low-priority, bounded reminder only for yesterday's daily-reward participants.
// This tail runs after ordinary queues; the notifier remains a Firestore reader.
import { BASE, sendMessage } from './browser-push.js';
import { sendDailyRewardTelegram } from './passenger-telegram.js';
import { ensureNoticeTable, known, OWNER_CHAT } from './notices.js';
import { measureQuery, measureBatch } from './read-metrics.js';
import { deliveryBatch } from './notification-stats.js';

const KIND = 'daily-reward-ready';
const PREFIX = KIND + ':';
const PAGE = 20;
const SEND = 2;
const DAY_MS = 86400000;
const LEASE_MS = 120000;
const TIMEOUT = 6000;
const validUid = (uid) => typeof uid === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(uid);
const utcDay = (now) => new Date(now).toISOString().slice(0, 10);
const firebase = 'https://firestore.googleapis.com/v1/' + BASE;
const initialized = new WeakSet();
const channelConfig = [
  {
    name: 'pwa',
    queue: 'browser_delivery',
    links: 'browser_devices',
    address: 'token',
    optIn: ' AND is_admin=0',
  },
  {
    name: 'telegram',
    queue: 'telegram_delivery',
    links: 'telegram_links',
    address: 'uid',
    optIn: '',
  },
];
const eligibleChannels = (env) =>
  channelConfig.filter(({ name }) =>
    name === 'pwa' ? Boolean(env.FCM_VAPID_PUBLIC_KEY) : Boolean(env.TELEGRAM_BOT_TOKEN?.trim()),
  );
const guard =
  'EXISTS (SELECT 1 FROM daily_reward_scan WHERE id=1 AND day=? AND lock_id=? AND after_name=? AND lock_until>=?)';
const receipt = async (day, uid) => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${day}:${uid}`));
  return (
    PREFIX +
    day +
    ':' +
    [...new Uint8Array(bytes)].map((n) => n.toString(16).padStart(2, '0')).join('')
  );
};

async function ensure(db) {
  if (initialized.has(db)) return;
  await ensureNoticeTable(db);
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS daily_reward_scan (
      id INTEGER PRIMARY KEY CHECK(id=1), day TEXT NOT NULL DEFAULT '',
      after_name TEXT NOT NULL DEFAULT '', complete INTEGER NOT NULL DEFAULT 0,
      lock_id TEXT, lock_until INTEGER NOT NULL DEFAULT 0
    )`),
    db.prepare('INSERT OR IGNORE INTO daily_reward_scan(id) VALUES(1)'),
  ]);
  initialized.add(db);
}

// Only existing opt-in PWA devices or linked Telegram accounts count. Owner chat
// and email subscribers alone do not enable this reminder.
async function subscribers(db, channels) {
  const rows = await Promise.all(
    channels.map(({ links, optIn }) =>
      db.prepare(`SELECT DISTINCT uid FROM ${links} WHERE 1=1${optIn}`).all(),
    ),
  );
  return new Set(rows.flatMap(({ results }) => results.map(({ uid }) => uid).filter(validUid)));
}
const candidateUid = (name) => {
  if (typeof name !== 'string' || !name.startsWith(BASE + '/')) return null;
  const path = name.slice(BASE.length + 1).split('/');
  return path.length === 4 &&
    path[0] === 'reservationUsers' &&
    validUid(path[1]) &&
    path[2] === 'wallet' &&
    path[3] === 'current'
    ? path[1]
    : null;
};
const walletName = (name) =>
  typeof name === 'string' &&
  name.startsWith(BASE + '/') &&
  name.length <= BASE.length + 1300 &&
  /\/wallet\/[^/]+$/.test(name) &&
  name.slice(BASE.length + 1).split('/').length % 2 === 0 &&
  name
    .slice(BASE.length + 1)
    .split('/')
    .every((part) => part.length > 0);
const spinDay = (doc) => doc?.fields?.lastDailySpin?.mapValue?.fields?.day?.stringValue;

async function scanPage(db, token, fetcher, day, yesterday, position, lock, channels, opted, now) {
  if (position.complete === 1) return;
  if (position.after_name && !walletName(position.after_name))
    throw Error('Reminder cursor invalid');
  const query = {
    select: { fields: [{ fieldPath: 'lastDailySpin.day' }] },
    from: [{ collectionId: 'wallet', allDescendants: true }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'lastDailySpin.day' },
        op: 'EQUAL',
        value: { stringValue: yesterday },
      },
    },
    orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
    ...(position.after_name
      ? { startAt: { values: [{ referenceValue: position.after_name }], before: false } }
      : {}),
    limit: PAGE,
  };
  const rows = await measureQuery(fetcher, 'daily_reward_candidates', async () => {
    const response = await fetcher(firebase + ':runQuery', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: query }),
      signal: AbortSignal.timeout(TIMEOUT),
      redirect: 'error',
    });
    if (!response.ok) throw Error('Reminder candidate query unavailable');
    return response.json();
  });
  if (!Array.isArray(rows) || rows.some((row) => row?.error || (!row?.document && !row?.readTime)))
    throw Error('Reminder candidate page invalid');
  const docs = rows.flatMap(({ document }) => (document ? [document] : []));
  if (docs.length > PAGE) throw Error('Reminder candidate page too large');
  let after = position.after_name;
  const statements = [];
  const args = [day, lock, position.after_name, now()];
  for (const doc of docs) {
    if (!walletName(doc.name) || doc.name <= after || spinDay(doc) !== yesterday)
      throw Error('Reminder candidate invalid');
    after = doc.name;
    const uid = candidateUid(doc.name);
    if (!uid || !opted.has(uid)) continue;
    const id = await receipt(day, uid);
    if (await known(db, id)) continue;
    const links = channels
      .map(({ links: table, optIn }) => `EXISTS (SELECT 1 FROM ${table} WHERE uid=?${optIn})`)
      .join(' OR ');
    const detail = JSON.stringify({ day, retry: 0 });
    // Receipt and fanout share one transaction and the same lease/cursor proof.
    statements.push(
      db
        .prepare(`INSERT INTO sent_notices(id,at) SELECT ?,? WHERE ${guard} AND (${links})`)
        .bind(id, now(), ...args, ...channels.map(() => uid)),
    );
    for (const { queue, links: table, address, optIn } of channels)
      statements.push(
        db
          .prepare(
            `INSERT INTO ${queue}(${address},request_id,kind,detail)
        SELECT ${address},?,?,? FROM ${table} WHERE uid=?${optIn} AND ${guard}`,
          )
          .bind(id, KIND, detail, uid, ...args),
      );
  }
  if (utcDay(now()) !== day) return;
  const complete = docs.length < PAGE;
  statements.push(
    db
      .prepare(
        `UPDATE daily_reward_scan SET after_name=?,complete=? WHERE id=1 AND day=? AND lock_id=? AND after_name=? AND lock_until>=?`,
      )
      .bind(complete ? '' : after, complete ? 1 : 0, ...args),
  );
  const committed = await db.batch(statements);
  if (committed?.at(-1)?.meta?.changes !== 1) throw Error('Reminder scan lease lost');
}

async function prune(db, day, channels) {
  const prefix = PREFIX + day + ':';
  // Bounded, kind-specific cleanup; no unrelated receipts or notices affected.
  await db.batch([
    db
      .prepare(
        `DELETE FROM sent_notices WHERE id IN (SELECT id FROM sent_notices WHERE id>=? AND id<? AND id<? LIMIT 100)`,
      )
      .bind(PREFIX, KIND + ';', prefix),
    ...channels.map(({ queue }) =>
      db
        .prepare(
          `DELETE FROM ${queue} WHERE id IN (SELECT id FROM ${queue} WHERE kind=? AND request_id<? LIMIT 100)`,
        )
        .bind(KIND, prefix),
    ),
  ]);
}

async function pending(db, channel, env, day, purchaseAllowed) {
  // Normal operational rows keep their existing FIFO limits. Never consume a
  // provider slot while a linked ordinary notice for this channel is waiting.
  const { queue, links, address, name } = channel;
  const purchase = purchaseAllowed ? '' : " AND d.kind<>'purchase'";
  const ordinary =
    name === 'pwa'
      ? db
          .prepare(
            `SELECT 1 AS pending FROM ${queue} d JOIN ${links} l USING(${address}) WHERE d.kind<>?${purchase} LIMIT 1`,
          )
          .bind(KIND)
      : db
          .prepare(
            `SELECT 1 AS pending FROM ${queue} d LEFT JOIN ${links} l USING(uid) WHERE d.kind<>?${purchase} AND (l.uid IS NOT NULL OR (d.uid=? AND ?<>'')) LIMIT 1`,
          )
          .bind(KIND, OWNER_CHAT, env.TELEGRAM_CHAT_ID?.trim() || '');
  if (await ordinary.first()) return [];
  const select = name === 'pwa' ? 'd.*,l.uid,l.language' : 'd.*,l.chat_id,t.language';
  const lang = name === 'telegram' ? ' LEFT JOIN telegram_languages t USING(uid)' : '';
  const { results } = await db
    .prepare(
      `SELECT ${select} FROM ${queue} d JOIN ${links} l USING(${address})${lang}
    WHERE d.kind=? AND d.request_id LIKE ?${channel.optIn} ORDER BY d.id LIMIT ?`,
    )
    .bind(KIND, PREFIX + day + ':%', SEND)
    .all();
  return results.map((item) => ({ ...item, channel }));
}

// One masked batch of the exact two documents per pending recipient, shared
// by that recipient's selected channels/devices in this invocation. Root may
// legitimately be absent, but a missing wallet or removal marker never sends.
async function eligible(token, fetcher, uid, yesterday) {
  const root = BASE + '/reservationUsers/' + uid;
  const wallet = root + '/wallet/current';
  const rows = await measureBatch(fetcher, 'daily_reward_check', async () => {
    const response = await fetcher(firebase + ':batchGet', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        documents: [root, wallet],
        mask: { fieldPaths: ['lastDailySpin.day', 'removing'] },
      }),
      signal: AbortSignal.timeout(TIMEOUT),
      redirect: 'error',
    });
    if (!response.ok) throw Error('Reminder recipient check unavailable');
    const text = await response.text();
    return text.trim().startsWith('[')
      ? JSON.parse(text)
      : text
          .trim()
          .split('\n')
          .filter(Boolean)
          .map((line) => JSON.parse(line));
  });
  if (!Array.isArray(rows) || rows.length !== 2) throw Error('Reminder recipient check invalid');
  const values = new Map();
  for (const row of rows) {
    const name = row?.found?.name ?? row?.missing;
    if (![root, wallet].includes(name) || values.has(name) || (row.found && row.missing))
      throw Error('Reminder recipient check invalid');
    values.set(name, row.found ?? null);
  }
  const removing = values.get(root)?.fields?.removing;
  return (
    (!removing || removing.booleanValue === false) && spinDay(values.get(wallet)) === yesterday
  );
}

function parseDetail(item, day) {
  try {
    const data = JSON.parse(item.detail);
    return data?.day === day && [0, 1].includes(data.retry) && Object.keys(data).length === 2
      ? data
      : null;
  } catch {
    return null;
  }
}
const activeLease =
  'EXISTS (SELECT 1 FROM daily_reward_scan WHERE id=1 AND day=? AND lock_id=? AND lock_until>=?)';
const claimRow = (db, item, day, lock, now) => {
  const { queue, links, address, name } = item.channel;
  const link = name === 'pwa' ? 'l.uid=? AND l.token=?' : 'l.uid=? AND l.chat_id=?';
  return db
    .prepare(
      `DELETE FROM ${queue} WHERE id=? AND kind=? AND request_id=? AND ${address}=?
    AND EXISTS (SELECT 1 FROM ${links} l WHERE ${link}${item.channel.optIn}) AND ${activeLease}`,
    )
    .bind(
      item.id,
      KIND,
      item.request_id,
      item[address],
      item.uid,
      name === 'pwa' ? item.token : item.chat_id,
      day,
      lock,
      now(),
    )
    .run();
};
async function retryRow(db, item, day, lock, now) {
  const { queue, links, address, name } = item.channel;
  const link = name === 'pwa' ? 'uid=? AND token=?' : 'uid=? AND chat_id=?';
  await db
    .prepare(
      `INSERT INTO ${queue}(${address},request_id,kind,detail) SELECT ${address},?,?,? FROM ${links} WHERE ${link}${item.channel.optIn} AND ${activeLease}`,
    )
    .bind(
      item.request_id,
      KIND,
      JSON.stringify({ day, retry: 1 }),
      item.uid,
      name === 'pwa' ? item.token : item.chat_id,
      day,
      lock,
      now(),
    )
    .run();
}

async function sendGroup(env, token, fetcher, day, yesterday, group, now, stats, lock) {
  const db = env.DB;
  if (utcDay(now()) !== day) return;
  // The actual dispatch is irreversible. Validate once immediately before the
  // grouped parallel sends; even then provider/device delivery can race a new spin.
  let ready = false;
  try {
    ready = await eligible(token, fetcher, group[0].uid, yesterday);
  } catch {
    /* Fail closed. Optional reminder is dropped rather than busy-retried on unknown data. */
  }
  await Promise.all(
    group.map(async (item) => {
      if (utcDay(now()) !== day) return;
      const claimed = await claimRow(db, item, day, lock, now);
      if (claimed?.meta?.changes !== 1 || !ready || utcDay(now()) !== day) return;
      // At-most-one ambiguous attempt: consume row before provider call. Only a
      // definite 429 rejection may retry once, and must revalidate on next cron.
      const ttl = Math.max(0, Math.floor((Date.parse(day) + DAY_MS - now()) / 1000));
      if (!ttl) return;
      let response;
      try {
        response =
          item.channel.name === 'pwa'
            ? await sendMessage(
                fetcher,
                token,
                item.token,
                {
                  kind: KIND,
                  requestId: day,
                  language: item.language,
                  detail: JSON.stringify({ day }),
                },
                ttl,
                'low',
              )
            : await sendDailyRewardTelegram(env, fetcher, item.chat_id, item.language ?? 'ru');
      } catch {
        /* A lost response must not enqueue a duplicate reminder. */
      }
      const counter = stats[item.channel.name];
      if (response?.ok) counter.accepted(claimed);
      else {
        counter.failed(response?.status ?? 0);
        if (
          response?.status === 429 &&
          parseDetail(item, day)?.retry === 0 &&
          utcDay(now()) === day
        )
          await retryRow(db, item, day, lock, now);
      }
    }),
  );
}

export async function runDailyRewardNotices(env, context, fetcher = fetch, now = Date.now) {
  if (
    env.SKYCLUB_DAILY_REWARD_REMINDER !== 'true' ||
    !context?.token ||
    typeof context.purchaseAllowed !== 'boolean' ||
    !env.DB
  )
    return;
  const channels = eligibleChannels(env);
  if (!channels.length) return;
  const db = env.DB;
  const opted = await subscribers(db, channels);
  if (!opted.size) return;
  const day = utcDay(now());
  const yesterday = utcDay(Date.parse(day) - DAY_MS);
  await ensure(db);
  const lock = crypto.randomUUID();
  const position = await db
    .prepare(
      `UPDATE daily_reward_scan SET lock_id=?,lock_until=? WHERE id=1 AND lock_until<? RETURNING day,after_name,complete`,
    )
    .bind(lock, now() + LEASE_MS, now())
    .first();
  if (!position) return;
  try {
    if (position.day !== day) {
      const reset = await db
        .prepare(
          "UPDATE daily_reward_scan SET day=?,after_name='',complete=0 WHERE id=1 AND lock_id=?",
        )
        .bind(day, lock)
        .run();
      if (reset.meta.changes !== 1) return;
      Object.assign(position, { day, after_name: '', complete: 0 });
    }
    await prune(db, day, channels);
    // A failed optional candidate page does not block already queued reminders.
    try {
      await scanPage(
        db,
        context.token,
        fetcher,
        day,
        yesterday,
        position,
        lock,
        channels,
        opted,
        now,
      );
    } catch {
      console.warn({ event: 'daily-reward-scan-unavailable' });
    }
    if (utcDay(now()) !== day) return;
    const items = (
      await Promise.all(channels.map((c) => pending(db, c, env, day, context.purchaseAllowed)))
    ).flat();
    const groups = new Map();
    for (const item of items) {
      if (
        !validUid(item.uid) ||
        !parseDetail(item, day) ||
        item.request_id !== (await receipt(day, item.uid))
      ) {
        // Never send malformed/reassigned data; delete only this scoped row.
        await db
          .prepare(`DELETE FROM ${item.channel.queue} WHERE id=? AND kind=?`)
          .bind(item.id, KIND)
          .run();
        continue;
      }
      if (!groups.has(item.uid)) groups.set(item.uid, []);
      groups.get(item.uid).push(item);
    }
    const stats = Object.fromEntries(
      channels.map(({ name }) => [name, deliveryBatch(db, name, now)]),
    );
    try {
      for (const group of groups.values()) {
        if (utcDay(now()) !== day) break;
        await sendGroup(env, context.token, fetcher, day, yesterday, group, now, stats, lock);
      }
    } finally {
      await Promise.all(Object.values(stats).map((counter) => counter.flush()));
    }
  } finally {
    await db
      .prepare('UPDATE daily_reward_scan SET lock_id=NULL,lock_until=0 WHERE id=1 AND lock_id=?')
      .bind(lock)
      .run();
  }
}
