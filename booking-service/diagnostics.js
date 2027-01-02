import packageInfo from '../package.json' with { type: 'json' };
import { FirestoreError } from './firestore.js';

export const bookingBuild = Object.freeze({
  service: 'denis-aviation-booking',
  version: packageInfo.version,
  diagnostics: 1,
});

const codes = new Set([
  'RESOURCE_EXHAUSTED',
  'PERMISSION_DENIED',
  'UNAUTHENTICATED',
  'DEADLINE_EXCEEDED',
  'UNAVAILABLE',
  'ABORTED',
  'ALREADY_EXISTS',
  'FAILED_PRECONDITION',
  'INVALID_ARGUMENT',
  'NOT_FOUND',
  'INTERNAL',
  'REMOVAL_PENDING',
]);
const providers = new Set(['identity', 'service-auth', 'configuration']);
const stages = new Set([
  'api',
  'health',
  'connect',
  'purge',
  'request-retention-claim',
  'request-retention-delete',
  'feed',
  'track',
  'schedule',
  'credit',
  'credit-manual',
  'credit-retry',
  'miles',
  'cabin',
  'fleet',
  'log',
  'record',
  'ranking',
]);

export class ProviderError extends Error {
  constructor(provider, status = null) {
    super('Provider unavailable');
    this.provider = provider;
    this.status = status;
  }
}

// Never use Error.message, stack, cause, URLs, request data, document paths, or raw provider details.
export function describeFailure(error) {
  const firestore = error instanceof FirestoreError;
  const provider = firestore
    ? 'firestore'
    : error instanceof ProviderError && providers.has(error.provider)
      ? error.provider
      : 'unknown';
  const status =
    provider !== 'unknown' &&
    Number.isInteger(error.status) &&
    error.status >= 400 &&
    error.status <= 599
      ? error.status
      : null;
  const code = firestore && codes.has(error.code) ? error.code : null;
  return { provider, status, code };
}

export const capacityFailure = ({ provider, code, status }) =>
  provider === 'firestore' && (code === 'RESOURCE_EXHAUSTED' || status === 429);

export function reportFailure(stage, error) {
  const diagnostic = describeFailure(error);
  console.warn({
    event: 'booking-failure',
    stage: stages.has(stage) ? stage : 'unknown',
    ...diagnostic,
  });
  return diagnostic;
}

// Fixed categories only. No raw route, query string, account, flight or document identifiers.
const readRoutes = new Set([
  '/account',
  '/account/cabin',
  '/account/consent',
  '/account/daily-spin',
  '/account/ownership',
  '/account/profile',
  '/account/reconcile',
  '/account/skyclub-ranking',
  '/account/ticket/cancel',
  '/account/ticket/seat',
  '/admin/access',
  '/admin/briefing',
  '/admin/checklist',
  '/admin/credit-status',
  '/admin/economy',
  '/admin/fleet',
  '/admin/flight-data',
  '/admin/health',
  '/admin/monitoring/details',
  '/admin/monitoring/quota',
  '/admin/log',
  '/admin/manifest',
  '/admin/passengers',
  '/admin/requests',
  '/admin/request-retention/preview',
  '/admin/review',
  '/admin/routes',
  '/admin/schedule',
  '/admin/settings',
  '/admin/skyclub-wallet',
  '/admin/staff',
  '/admin/ticket/cancel',
  '/admin/top/hide',
  '/admin/vote',
  '/availability',
  '/data-removal',
  '/fleet',
  '/flight-manual',
  '/leaderboard',
  '/log',
  '/pilot-hours',
  '/quote',
  '/replay',
  '/reservations',
  '/schedule',
  '/staff/invitation',
  '/version',
  '/vote',
  '/vote/mine',
]);

export function createReadMeter(source, pathname, method) {
  const operation =
    source !== 'api'
      ? source === 'purge'
        ? 'purge'
        : 'minute'
      : readRoutes.has(pathname)
        ? `${method === 'POST' ? 'POST' : 'GET'} ${pathname}`
        : /^\/tickets\/[a-f0-9-]{36}$/.test(pathname)
          ? 'GET /tickets/:id'
          : 'other';
  const counts = new Map();
  let current = source === 'api' ? 'api' : 'connect';
  return {
    stage(value) {
      current = stages.has(value) ? value : 'unknown';
    },
    record(read) {
      let total = counts.get(current);
      if (!total) {
        total = { requests: 0, documents: 0, estimatedReads: 0, failed: 0 };
        counts.set(current, total);
      }
      for (const key of Object.keys(total)) total[key] += read[key];
    },
    report() {
      if (!counts.size) return;
      try {
        console.log({
          event: 'booking-firestore-reads',
          operation,
          stages: Object.fromEntries(counts),
        });
      } catch {
        /* Logging must never affect an API response or a maintenance run. */
      }
    },
  };
}
