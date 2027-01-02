// Closed vocabulary only: never forward Google messages, metadata or unknown strings.
// https://cloud.google.com/php/docs/reference/common-protos/latest/Api.ErrorReason
export const googleErrorReasons = Object.freeze([
  'IAM_PERMISSION_DENIED',
  'ACCESS_TOKEN_SCOPE_INSUFFICIENT',
  'SERVICE_DISABLED',
  'ACCESS_TOKEN_EXPIRED',
  'ACCESS_TOKEN_TYPE_UNSUPPORTED',
  'CREDENTIALS_MISSING',
  'ACCOUNT_STATE_INVALID',
  'USER_PROJECT_DENIED',
  'CONSUMER_INVALID',
  'RESOURCE_PROJECT_INVALID',
  'CONSUMER_SUSPENDED',
  'SECURITY_POLICY_VIOLATED',
  'ORG_RESTRICTION_VIOLATION',
  'BILLING_DISABLED',
  'RATE_LIMIT_EXCEEDED',
  'RESOURCE_QUOTA_EXCEEDED',
]);
// These are local classifications of documented message forms, not ErrorInfo values.
export const googleMessageReasons = Object.freeze([
  'BILLING_CHECK_FAILED',
  'BILLING_ACCOUNT_DISABLED',
  'IAM_PERMISSION_DENIED',
  'ACCESS_TOKEN_SCOPE_INSUFFICIENT',
  'SERVICE_DISABLED',
]);
export const googleStatuses = Object.freeze([
  'INVALID_ARGUMENT',
  'UNAUTHENTICATED',
  'PERMISSION_DENIED',
  'NOT_FOUND',
  'RESOURCE_EXHAUSTED',
  'FAILED_PRECONDITION',
  'DEADLINE_EXCEEDED',
  'ABORTED',
  'OUT_OF_RANGE',
  'UNIMPLEMENTED',
  'INTERNAL',
  'UNAVAILABLE',
  'DATA_LOSS',
  'UNKNOWN',
]);
export const metricKinds = Object.freeze([
  'METRIC_KIND_UNSPECIFIED',
  'GAUGE',
  'DELTA',
  'CUMULATIVE',
]);
export const metricValueTypes = Object.freeze([
  'VALUE_TYPE_UNSPECIFIED',
  'BOOL',
  'INT64',
  'DOUBLE',
  'STRING',
  'DISTRIBUTION',
  'MONEY',
]);
export const httpCode = (status) =>
  Number.isInteger(status) && status >= 100 && status <= 599 ? status : null;
