// Four fixed aggregate rows at most; no identifiers, payloads, response bodies or history.
const TABLE = `CREATE TABLE IF NOT EXISTS notification_stats (
  channel TEXT PRIMARY KEY CHECK(channel IN ('pwa','telegram','email','scan')),
  day INTEGER NOT NULL, accepted INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0,
  first_at INTEGER NOT NULL, last_at INTEGER NOT NULL,
  failure_code TEXT, failure_at INTEGER, scan_status TEXT
)`;
const channels = new Set(['pwa', 'telegram', 'email']);
const states = new Set(['success', 'partial', 'failed', 'skipped']);
const dayOf = (now) => Math.floor(now / 86400000);
const validTime = (n) => Number.isSafeInteger(n) && n > 0;
const count = (n) => Number.isSafeInteger(n) && n >= 0;
export const failureCode = (status) =>
  Number.isInteger(status) && status >= 100 && status <= 599 ? String(status) : 'network';
const safeCode = (code) => /^(network|[1-5][0-9]{2})$/.test(code);

async function bestEffort(db, execute) {
  try {
    await execute();
  } catch (error) {
    // Existing deployments need no manual migration. Only initialize after a real batch or
    // scheduled sample; do not make DDL a recurring operation on idle cron or owner reads.
    if (!/no such table: notification_stats/i.test(String(error?.message))) return;
    try {
      await db.prepare(TABLE).run();
      await execute();
    } catch {
      /* Diagnostics cannot stop delivery. */
    }
  }
}

export function deliveryBatch(db, channel, clock = Date.now) {
  let day = -1,
    accepted = 0,
    failed = 0,
    firstAt = 0,
    lastAt = 0,
    failureAt = null,
    code = null;
  function touch() {
    const now = clock();
    if (day !== dayOf(now)) {
      day = dayOf(now);
      accepted = failed = 0;
      firstAt = now;
    }
    lastAt = now;
  }
  return {
    // A provider acceptance counts only if this invocation removed exactly one queued row.
    accepted(result) {
      if (result?.meta?.changes !== 1) return;
      touch();
      accepted++;
    },
    failed(status) {
      touch();
      failed++;
      failureAt = lastAt;
      code = failureCode(status);
    },
    async flush() {
      if (!channels.has(channel) || (!accepted && !failed)) return;
      await bestEffort(db, () =>
        db
          .prepare(
            `INSERT INTO notification_stats
        (channel,day,accepted,failed,first_at,last_at,failure_code,failure_at)
        VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(channel) DO UPDATE SET
        accepted=CASE WHEN excluded.day=day THEN accepted+excluded.accepted ELSE excluded.accepted END,
        failed=CASE WHEN excluded.day=day THEN failed+excluded.failed ELSE excluded.failed END,
        first_at=CASE WHEN excluded.day=day THEN min(first_at,excluded.first_at) ELSE excluded.first_at END,
        last_at=max(last_at,excluded.last_at), day=excluded.day,
        failure_code=CASE WHEN excluded.failure_at>=coalesce(failure_at,0) THEN excluded.failure_code ELSE failure_code END,
        failure_at=max(coalesce(failure_at,0),coalesce(excluded.failure_at,0))
        WHERE excluded.day>=day`,
          )
          .bind(channel, day, accepted, failed, firstAt, lastAt, code, failureAt)
          .run(),
      );
      accepted = failed = 0;
    },
  };
}

// A source scan is not a delivery run. Successful/idle scans are sampled once per 15-minute
// window (the existing cron runs every five minutes); actual source failures/partial runs are
// recorded immediately, without changing the existing lease or running a second query/scan.
export async function recordScan(db, status, now = Date.now()) {
  if (!states.has(status) || !validTime(now)) return;
  if (['success', 'skipped'].includes(status) && now % 900000 >= 300000) return;
  await bestEffort(db, () =>
    db
      .prepare(
        `INSERT INTO notification_stats
    (channel,day,first_at,last_at,scan_status) VALUES ('scan',?,?,?,?)
    ON CONFLICT(channel) DO UPDATE SET day=excluded.day, last_at=excluded.last_at,
    scan_status=excluded.scan_status WHERE excluded.last_at>=last_at AND
    (scan_status<>excluded.scan_status OR excluded.last_at-last_at>=600000)`,
      )
      .bind(dayOf(now), now, now, status)
      .run(),
  );
}

export async function readNotificationStats(db, now = Date.now()) {
  const result = { channels: {}, scan: null };
  try {
    const { results } = await db
      .prepare(
        `SELECT channel,day,accepted,failed,first_at,last_at,
      failure_code,failure_at,scan_status FROM notification_stats LIMIT 4`,
      )
      .all();
    for (const row of results) {
      if (!validTime(row.last_at) || row.last_at > now) continue;
      if (row.channel === 'scan') {
        if (states.has(row.scan_status)) result.scan = { status: row.scan_status, at: row.last_at };
      } else if (channels.has(row.channel)) {
        const today =
          row.day === dayOf(now) &&
          count(row.accepted) &&
          count(row.failed) &&
          validTime(row.first_at) &&
          row.first_at <= row.last_at;
        result.channels[row.channel] = {
          acceptedToday: today ? row.accepted : null,
          failedToday: today ? row.failed : null,
          observedSince: today ? row.first_at : null,
          lastFailure:
            safeCode(row.failure_code) && validTime(row.failure_at) && row.failure_at <= now
              ? { code: row.failure_code, at: row.failure_at }
              : null,
        };
      }
    }
  } catch {
    /* Old deployments or unavailable D1 are unknown, not zero. */
  }
  return result;
}
