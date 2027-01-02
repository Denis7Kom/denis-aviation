import { CREDITS_PATH } from './tracker.js';
import { monitoringAccessToken } from './google.js';
import { ProviderError } from './diagnostics.js';
import {
  googleErrorReasons,
  googleStatuses,
  metricKinds,
  metricValueTypes,
  httpCode,
} from '../src/data/monitoring-diagnostics.js';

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

const MAX_DIAGNOSTIC = 300;
const capped = (n) => Math.min(MAX_DIAGNOSTIC + 1, n);
const diagnosticTime = (value) => (typeof value === 'string' ? Date.parse(value) : NaN);
const diagnostic = (reason, status = null, extra = {}) => ({
  reason,
  status: httpCode(status),
  ...extra,
});

// Legacy 403 responses may omit ErrorInfo. Inspect only documented, anchored forms
// of short messages in memory and return our fixed classification, never the text.
// https://cloud.google.com/monitoring/api/troubleshooting#403_permission_denied_for_project_access_and_billing
function legacyDenialReason(status, error, providerStatus, providerReason) {
  if (
    status !== 403 ||
    providerStatus !== 'PERMISSION_DENIED' ||
    providerReason ||
    (error?.code != null && error.code !== 403) ||
    typeof error?.message !== 'string' ||
    error.message.length > 2048
  )
    return null;
  const message = error.message.trim();
  if (/^Billing check failed for project(?: |: )\S/.test(message)) return 'BILLING_CHECK_FAILED';
  if (/^Billing account disabled(?:[.:]|$)/.test(message)) return 'BILLING_ACCOUNT_DISABLED';
  if (
    /^Permission (?:'monitoring\.timeSeries\.list'|"monitoring\.timeSeries\.list"|monitoring\.timeSeries\.list) denied on resource(?:[ .:]|$)/.test(
      message,
    )
  )
    return 'IAM_PERMISSION_DENIED';
  if (/^Request had insufficient authentication scopes(?:[.]|$)/.test(message))
    return 'ACCESS_TOKEN_SCOPE_INSUFFICIENT';
  if (
    /^(?:Cloud )?Monitoring API has not been used in project \S[^\r\n]{0,400} before or it is disabled(?:[.]|$)/.test(
      message,
    )
  )
    return 'SERVICE_DISABLED';
  return null;
}

// Only exact canonical codes are returned. Google ErrorInfo metadata can contain
// identity, resource or billing information; even under owner auth never copy it.
function providerDiagnostic(status, body) {
  const error = body?.error;
  const providerStatus = googleStatuses.includes(error?.status) ? error.status : null;
  const providerReason = Array.isArray(error?.details)
    ? (error.details
        .slice(0, 16)
        .find(
          (detail) =>
            detail?.['@type'] === 'type.googleapis.com/google.rpc.ErrorInfo' &&
            detail.domain === 'googleapis.com' &&
            googleErrorReasons.includes(detail.reason),
        )?.reason ?? null)
    : null;
  const messageReason = legacyDenialReason(status, error, providerStatus, providerReason);
  return diagnostic('http_error', status, {
    providerStatus,
    providerReason,
    ...(messageReason ? { messageReason } : {}),
  });
}

// Count/sample only the response already received, and emit no timestamps, labels,
// metric identity, page tokens, raw errors or numeric point values. 301 means at
// least 301; the sample never inspects more than 300 points and series.
function responseShape(body, bounds, end) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const series = Array.isArray(body.timeSeries) ? body.timeSeries : [];
  const kinds = new Set(),
    valueTypes = new Set();
  const intervals = {
    fiveMinute: 0,
    instant: 0,
    otherLength: 0,
    missingStart: 0,
    invalid: 0,
    unalignedEnd: 0,
    outsideWindow: 0,
    duplicateEnd: 0,
  };
  let pointCount = 0,
    sampledPoints = 0,
    malformedSeries = 0;
  for (const row of series.slice(0, MAX_DIAGNOSTIC)) {
    kinds.add(metricKinds.includes(row?.metricKind) ? row.metricKind : 'UNKNOWN');
    valueTypes.add(metricValueTypes.includes(row?.valueType) ? row.valueType : 'UNKNOWN');
    if (!Array.isArray(row?.points)) {
      malformedSeries++;
      continue;
    }
    pointCount = capped(pointCount + row.points.length);
    const seen = new Set();
    for (const point of row.points.slice(0, MAX_DIAGNOSTIC - sampledPoints)) {
      sampledPoints++;
      const at = diagnosticTime(point?.interval?.endTime),
        start = diagnosticTime(point?.interval?.startTime);
      if (!Number.isSafeInteger(at)) {
        intervals.invalid++;
        continue;
      }
      if (point?.interval?.startTime == null) intervals.missingStart++;
      else if (!Number.isSafeInteger(start) || start > at) intervals.invalid++;
      else if (at - start === BUCKET) intervals.fiveMinute++;
      else if (at === start) intervals.instant++;
      else intervals.otherLength++;
      if ((at - bounds.dayStart) % BUCKET !== 0) intervals.unalignedEnd++;
      if (
        at <= bounds.dayStart ||
        at > end ||
        (Number.isSafeInteger(start) && start < bounds.dayStart)
      )
        intervals.outsideWindow++;
      if (seen.has(at)) intervals.duplicateEnd++;
      seen.add(at);
    }
  }
  return {
    seriesCount:
      body.timeSeries === undefined
        ? 0
        : Array.isArray(body.timeSeries)
          ? capped(series.length)
          : null,
    pointCount,
    sampledPoints,
    truncated: series.length > MAX_DIAGNOSTIC || pointCount > sampledPoints,
    malformedSeries,
    metricKinds: [...kinds].sort(),
    valueTypes: [...valueTypes].sort(),
    intervals,
    paginated: Boolean(body.nextPageToken),
    executionErrors: Array.isArray(body.executionErrors)
      ? capped(body.executionErrors.length)
      : body.executionErrors == null
        ? 0
        : null,
  };
}
function seriesDiagnostic(body, bounds, end, result, status) {
  const shape = responseShape(body, bounds, end);
  let reason = 'invalid_shape';
  if (shape) {
    if (shape.paginated) reason = 'pagination';
    else if (shape.executionErrors) reason = 'execution_errors';
    else if (shape.executionErrors === null || shape.seriesCount === null) reason = 'invalid_shape';
    else if (shape.seriesCount === 0) reason = 'no_data';
    else if (shape.seriesCount !== 1) reason = 'multiple_series';
    else if (shape.malformedSeries || shape.truncated) reason = 'invalid_points';
    else if (shape.pointCount === 0) reason = 'no_data';
    else if (result.state === 'observed') reason = 'observed';
    else if (result.state === 'partial') reason = 'partial_buckets';
    else reason = 'invalid_points';
  }
  return diagnostic(reason, status, { shape });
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
  const failAll = (reason, status = null) => {
    for (const key of Object.keys(metrics))
      metrics[key] = {
        ...metrics[key],
        state: 'unavailable',
        diagnostic: diagnostic(reason, status),
      };
    return { ...bounds, checkedAt: now, metrics };
  };
  if (!/^[a-z][a-z0-9-]{4,29}$/.test(env.FIREBASE_PROJECT ?? '')) return failAll('invalid_project');
  if (end <= bounds.dayStart) return failAll('window_wait');
  failAll('transport_error');
  let auth;
  try {
    auth = await token(env);
  } catch (error) {
    return failAll('token_error', error instanceof ProviderError ? error.status : null);
  }
  if (typeof auth !== 'string' || !auth) return failAll('token_error');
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
        let body;
        try {
          body = await response.json();
        } catch {
          metrics[name].diagnostic = diagnostic(
            response.ok ? 'invalid_json' : 'http_error',
            response.status,
          );
          return;
        }
        if (!response.ok) {
          metrics[name].diagnostic = providerDiagnostic(response.status, body);
          return;
        }
        // Preserve the established strict data parser; diagnostics cannot make invalid observations valid.
        let result = unknown(limit);
        try {
          result = monitoringSeries(body, bounds, end, limit);
        } catch {
          /* malformed successful response */
        }
        metrics[name] = {
          ...result,
          diagnostic: seriesDiagnostic(body, bounds, end, result, response.status),
        };
      } catch {
        /* Transport failure is unavailable, not zero; don't expose the exception. */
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
