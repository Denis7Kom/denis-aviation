// Read-only foundation for terminal request retention. Activation of deletion is intentionally absent.
export const REQUEST_RETENTION_AGE = 30 * 24 * 60 * 60 * 1000;
export const REQUEST_RETENTION_TERMINAL = ['declined', 'completed', 'cancelled'];
export const RETENTION_COUNT_LIMIT = 101;
export const RETENTION_SAMPLE_LIMIT = 20;

// A server timestamp is required; document updateTime is independently checked because an old
// browser could have changed the status without changing statusChangedAt.
const timestamp = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/.test(value)
    ? Date.parse(value)
    : NaN;
export function retentionEligible(row, cutoff) {
  return (
    REQUEST_RETENTION_TERMINAL.includes(row?.status) &&
    timestamp(row.statusChangedAt) < cutoff &&
    timestamp(row.updateTime) < cutoff &&
    row.claimed === false
  );
}

export async function requestRetentionPreview(store, now) {
  const cutoff = now - REQUEST_RETENTION_AGE;
  const { count, rows } = await store.requestRetentionCandidates(new Date(cutoff));
  if (
    !Number.isSafeInteger(count) ||
    count < 0 ||
    count > RETENTION_COUNT_LIMIT ||
    !Array.isArray(rows) ||
    rows.length > RETENTION_SAMPLE_LIMIT ||
    rows.length !== Math.min(count, RETENTION_SAMPLE_LIMIT)
  )
    throw new Error('Retention preview unavailable');
  const verified = rows.filter((row) => retentionEligible(row, cutoff)).length;
  return {
    configured: true,
    checkedAt: now,
    cutoff,
    candidates: count,
    countCapped: count === RETENTION_COUNT_LIMIT,
    sampleLimit: RETENTION_SAMPLE_LIMIT,
    sampled: rows.length,
    verified,
    excluded: rows.length - verified,
    complete: count <= RETENTION_SAMPLE_LIMIT,
  };
}
