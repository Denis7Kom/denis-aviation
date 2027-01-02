import { CREDITS_PATH } from './tracker.js';
import { monitoringAccessToken } from './google.js';

const zone = 'America/Los_Angeles';
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const day = (time) => {
  const values = Object.fromEntries(
    dayFormat.formatToParts(time).map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
};
const MAX_DAY = 26 * 3600000;
const BUCKET = 5 * 60000;
const DELAY = 4 * 60000;
const fixedMetrics = Object.freeze({
  reads: ['read_ops_count', 50000],
  writes: ['write_ops_count', 20000],
  deletes: ['delete_ops_count', 20000],
});

// Find the actual first instant of the local calendar day, including 23/25-hour DST days.
export function pacificDay(now) {
  const today = day(now);
  const boundary = (low, high, before) => {
    while (high - low > 1) {
      const mid = Math.floor((high + low) / 2);
      if (before(mid)) low = mid;
      else high = mid;
    }
    return high;
  };
  return {
    dayStart: boundary(now - MAX_DAY, now, (time) => day(time) !== today),
    nextReset: boundary(now, now + MAX_DAY, (time) => day(time) === today),
  };
}
const unknown = (limit, state = 'unavailable') => ({
  limit,
  state,
  total: null,
  forecast: null,
  points: [],
});

export function monitoringSeries(body, bounds, end, limit) {
  if (
    !body ||
    body.nextPageToken ||
    body.executionErrors?.length ||
    !Array.isArray(body.timeSeries) ||
    body.timeSeries.length !== 1
  )
    return unknown(limit);
  const rows = body.timeSeries[0].points;
  if (!Array.isArray(rows) || !rows.length || rows.length > 300) return unknown(limit);
  const seen = new Set();
  const points = [];
  let total = 0;
  for (const point of rows) {
    const at = Date.parse(point.interval?.endTime);
    const start = Date.parse(point.interval?.startTime);
    const value = Number(point.value?.int64Value);
    if (
      !Number.isSafeInteger(at) ||
      at <= bounds.dayStart ||
      at > end ||
      !Number.isSafeInteger(start) ||
      start < bounds.dayStart ||
      at - start !== BUCKET ||
      (at - bounds.dayStart) % BUCKET !== 0 ||
      seen.has(at) ||
      typeof point.value?.int64Value !== 'string' ||
      !/^\d+$/.test(point.value.int64Value) ||
      !Number.isSafeInteger(value) ||
      value < 0 ||
      !Number.isSafeInteger(total + value)
    )
      return unknown(limit);
    seen.add(at);
    points.push({ at, value });
    total += value;
  }
  points.sort((a, b) => a.at - b.at);
  const complete = points.length === (end - bounds.dayStart) / BUCKET;
  const forecast =
    complete && end - bounds.dayStart >= 3600000
      ? Math.round((total * (bounds.nextReset - bounds.dayStart)) / (end - bounds.dayStart))
      : null;
  return {
    limit,
    state: complete ? 'observed' : 'partial',
    total,
    forecast: Number.isSafeInteger(forecast) ? forecast : null,
    points,
    asOf: points.at(-1).at,
  };
}

// The optionally authorized credential is the existing service identity with monitoring.read only.
// No API calls if this explicit feature flag is unset; no Firestore operations in either case.
export async function quotaMonitoring(
  env,
  now,
  { token = monitoringAccessToken, fetcher = fetch } = {},
) {
  const bounds = pacificDay(now);
  const end = Math.floor((now - DELAY) / BUCKET) * BUCKET;
  const metrics = Object.fromEntries(
    Object.entries(fixedMetrics).map(([name, [, limit]]) => [name, unknown(limit, 'disabled')]),
  );
  if (env.MONITORING_QUOTA_METRICS !== 'true') return { ...bounds, checkedAt: now, metrics };
  for (const key of Object.keys(metrics)) metrics[key].state = 'unavailable';
  if (!/^[a-z][a-z0-9-]{4,29}$/.test(env.FIREBASE_PROJECT ?? '') || end <= bounds.dayStart)
    return { ...bounds, checkedAt: now, metrics };
  let auth;
  try {
    auth = await token(env);
  } catch {
    return { ...bounds, checkedAt: now, metrics };
  }
  await Promise.all(
    Object.entries(fixedMetrics).map(async ([name, [metric, limit]]) => {
      const params = new URLSearchParams({
        filter: `project = "${env.FIREBASE_PROJECT}" AND resource.type = "firestore.googleapis.com/Database" AND resource.labels.database_id = "(default)" AND metric.type = "firestore.googleapis.com/document/${metric}"`,
        'interval.startTime': new Date(bounds.dayStart).toISOString(),
        'interval.endTime': new Date(end).toISOString(),
        'aggregation.alignmentPeriod': '300s',
        'aggregation.perSeriesAligner': 'ALIGN_SUM',
        'aggregation.crossSeriesReducer': 'REDUCE_SUM',
        view: 'FULL',
        pageSize: '300',
      });
      try {
        const response = await fetcher(
          `https://monitoring.googleapis.com/v3/projects/${env.FIREBASE_PROJECT}/timeSeries?${params}`,
          {
            headers: { authorization: 'Bearer ' + auth },
            signal: AbortSignal.timeout(6000),
          },
        );
        if (response.ok)
          metrics[name] = monitoringSeries(await response.json(), bounds, end, limit);
      } catch {
        /* Missing permission, provider outage or malformed data is unavailable, not zero. */
      }
    }),
  );
  return { ...bounds, checkedAt: now, metrics };
}

const auditNames = new Set([
  'top-hide',
  'top-show',
  'discount-save',
  'skyclub-discount-save',
  'owner-purchase-notices-save',
  'skyclub-adjust',
  'schedule-save',
  'schedule-end',
  'schedule-published',
  'schedule-completed',
  'schedule-cancelled',
  'schedule-draft',
  'schedule-scheduled',
  'schedule-credit-retry',
  'schedule-remove',
  'fleet-save',
  'fleet-remove',
  'staff-invite',
  'staff-remove',
  'staff-rights',
  'staff-withdraw',
  'flight-data-save',
  'flight-data-reset',
  'log-save',
  'economy-rates',
  'briefing-pilot',
  'briefing-plan',
  'ticket-cancel',
  'checklist-save',
  'staff-accept',
  'request-review',
  'request-confirmed',
  'request-declined',
  'briefing-save',
  'briefing-remove',
  'checklist-sign',
  'checklist-void',
  'vote-save',
  'vote-remove',
  'economy-save',
]);
export const safeAuditAction = (action) => (auditNames.has(action) ? action : 'other');
export async function monitoringDetails(store, now) {
  // One fixed queue read and ten records at most, from the existing indexed audit timeline.
  // Never query paid/refund histories or return a raw log document.
  const [credit] = await Promise.allSettled([store.get(CREDITS_PATH)]);
  const [audit] =
    credit.status === 'fulfilled'
      ? await Promise.allSettled([store.recentAdminAudit()])
      : [{ status: 'rejected' }];
  const credits =
    credit.status === 'fulfilled'
      ? {
          queued:
            (credit.value?.flight ? 1 : 0) +
            (Array.isArray(credit.value?.next) ? credit.value.next.length : 0),
          attempts: Number.isSafeInteger(credit.value?.attempts)
            ? Math.max(0, credit.value.attempts)
            : 0,
          retryAt:
            Number.isSafeInteger(credit.value?.retryAt) && credit.value.retryAt > now
              ? credit.value.retryAt
              : null,
        }
      : null;
  const actions =
    audit.status === 'fulfilled'
      ? audit.value
          .filter((row) => Number.isSafeInteger(row?.at) && row.at <= now)
          .map(({ action, at }) => ({ action: safeAuditAction(action), at }))
      : null;
  return { checkedAt: now, credits, actions };
}
