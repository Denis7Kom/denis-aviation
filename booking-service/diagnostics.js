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
