// A capability, not a public route. No caller-supplied Firestore path or data is accepted.
import { RETENTION_CLAIM_LIMIT } from './request-retention.js';

const validToken = (value) =>
  typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const timestamp = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/.test(value)
    ? Date.parse(value)
    : NaN;
const exactKeys = (object, keys) =>
  object !== null &&
  typeof object === 'object' &&
  !Array.isArray(object) &&
  Object.keys(object).length === keys.length &&
  keys.every((key) => Object.hasOwn(object, key));
const validIds = (ids) =>
  Array.isArray(ids) &&
  ids.length > 0 &&
  ids.length <= RETENTION_CLAIM_LIMIT &&
  ids.every((id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id)) &&
  new Set(ids).size === ids.length;

export const validRetentionAck = (input) =>
  exactKeys(input, ['version', 'token', 'claimUpdateTime']) &&
  Number.isSafeInteger(input.version) &&
  input.version > 0 &&
  validToken(input.token) &&
  Number.isFinite(timestamp(input.claimUpdateTime));

// Read raw Firestore metadata: never round/re-serialize a claim updateTime. A
// receipt is immutable; only an exact already-confirmed receipt can be replayed.
export function retentionAckDecision(doc, expectedName, input) {
  if (!validRetentionAck(input) || doc?.name !== expectedName) return 'deny';
  const fields = doc.fields;
  const state = fields?.state?.stringValue;
  const updateAt = timestamp(doc.updateTime);
  const claimAt = timestamp(fields?.claimedAt?.timestampValue);
  const requestedAt = timestamp(input.claimUpdateTime);
  const entries = fields?.entries?.arrayValue?.values;
  const ids = Array.isArray(entries)
    ? entries.map((row) => row?.mapValue?.fields?.id?.stringValue)
    : null;
  if (
    !['active', 'idle'].includes(state) ||
    fields?.version?.integerValue !== String(input.version) ||
    fields?.token?.stringValue !== input.token ||
    !validIds(ids) ||
    !Number.isFinite(updateAt) ||
    !Number.isFinite(claimAt) ||
    requestedAt < claimAt ||
    requestedAt > updateAt
  )
    return 'deny';

  const hasReceipt = Object.hasOwn(fields, 'notifierAck');
  const deletedArray = fields.deletedIds?.arrayValue;
  const deletedValues = deletedArray && (deletedArray.values ?? []);
  const deleted = Array.isArray(deletedValues)
    ? deletedValues.map((row) => row?.stringValue)
    : null;
  if (state === 'active') {
    if (
      Object.hasOwn(fields, 'retiredAt') ||
      (Object.hasOwn(fields, 'deletedIds') && (!Array.isArray(deleted) || deleted.length !== 0))
    )
      return 'deny';
  } else if (
    !hasReceipt ||
    !validIds(deleted) ||
    deleted.length !== ids.length ||
    !ids.every((id) => deleted.includes(id))
  ) {
    return 'deny';
  }
  if (hasReceipt) {
    const receipt = fields.notifierAck?.mapValue?.fields;
    const at = timestamp(receipt?.at?.timestampValue);
    if (
      !exactKeys(receipt, ['version', 'token', 'claimUpdateTime', 'at']) ||
      receipt.version?.integerValue !== String(input.version) ||
      receipt.token?.stringValue !== input.token ||
      receipt.claimUpdateTime?.stringValue !== input.claimUpdateTime ||
      !Number.isFinite(at) ||
      at < requestedAt ||
      at > updateAt
    )
      return 'deny';
    if (state === 'idle') {
      const retiredAt = timestamp(fields.retiredAt?.timestampValue);
      if (!Number.isFinite(retiredAt) || retiredAt < at || retiredAt > updateAt) return 'deny';
    }
    return 'confirmed';
  }
  // The pending receipt must still refer to the exact original active control.
  return state === 'active' && doc.updateTime === input.claimUpdateTime ? 'commit' : 'deny';
}

// This function is exercised with injected local stores, while the named
// Cloudflare entrypoint alone supplies the existing Booking service identity.
export async function acknowledgeRetention(env, input, connect) {
  if (env.REQUEST_RETENTION_ACK !== 'true' || !validRetentionAck(input))
    return { confirmed: false };
  try {
    const store = await connect(env);
    return { confirmed: (await store.acknowledgeRetention(input)) === true };
  } catch {
    // Never return token, document metadata, provider exception or credentials.
    return { confirmed: false };
  }
}
