// Terminal request retention preview and private claim foundation. No deletion exists here.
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

// Phase 3A: the producer only. Consumers must acknowledge this exact private batch
// before any subsequent phase can remove even one message or request.
export const RETENTION_CLAIM_LIMIT = 10;
export const RETENTION_CLAIM_PAGE = 20;
const controlPath = 'requestRetention/current';
const markerPath = 'bookingSettings/current';
const validId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id);
const validCursor = (cursor) =>
  cursor && validId(cursor.id) && Number.isFinite(timestamp(cursor.statusChangedAt));

export async function claimTerminalRequests(store, now, enabled) {
  if (!enabled) return { state: 'disabled', claimed: 0 };
  const cutoff = now - REQUEST_RETENTION_AGE;
  const token = crypto.randomUUID();
  return store.transaction(async (tx) => {
    const [control, settings] = await tx.get(controlPath, markerPath);
    const version = settings?.requestRetentionVersion ?? 0;
    if (
      !Number.isSafeInteger(version) ||
      version < 0 ||
      version >= Number.MAX_SAFE_INTEGER ||
      (control ? control.version !== version : version !== 0) ||
      (control && !['idle', 'active'].includes(control.state)) ||
      (control?.cursor != null && !validCursor(control.cursor))
    )
      throw new Error('Retention control unavailable');
    if (control?.state === 'active')
      return { result: { state: 'pending', claimed: 0 }, writes: [] };
    // A nonzero idle generation must retain evidence of a complete, acknowledged
    // retirement. The future deletion phase must set these fields atomically.
    // Otherwise an advanced marker could strand a notifier with a lost ACK response.
    if (version > 0) {
      const entries = control.entries;
      const deleted = control.deletedIds;
      const ack = control.notifierAck;
      if (
        typeof control.token !== 'string' ||
        !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(control.token) ||
        !Array.isArray(entries) ||
        !entries.length ||
        entries.length > RETENTION_CLAIM_LIMIT ||
        !entries.every((entry) => validId(entry?.id)) ||
        new Set(entries.map((entry) => entry.id)).size !== entries.length ||
        !Array.isArray(deleted) ||
        deleted.length !== entries.length ||
        new Set(deleted).size !== deleted.length ||
        !entries.every((entry) => deleted.includes(entry.id)) ||
        ack?.version !== version ||
        ack?.token !== control.token ||
        !Number.isFinite(timestamp(ack.at)) ||
        !Number.isFinite(timestamp(control.retiredAt)) ||
        timestamp(control.retiredAt) < timestamp(ack.at)
      )
        throw new Error('Retention retirement unavailable');
    }
    const rows = await tx.retentionClaimPage(new Date(cutoff), control?.cursor ?? null);
    if (
      !Array.isArray(rows) ||
      rows.length > RETENTION_CLAIM_PAGE ||
      rows.some((row) => !validCursor(row))
    )
      throw new Error('Retention candidate page unavailable');
    const entries = [];
    let considered = 0;
    for (const row of rows) {
      considered++;
      if (retentionEligible(row, cutoff))
        entries.push({
          id: row.id,
          status: row.status,
          statusChangedAt: row.statusChangedAt,
          updateTime: row.updateTime,
        });
      if (entries.length === RETENTION_CLAIM_LIMIT) break;
    }
    const last = rows[considered - 1];
    const cursor =
      last && (considered < rows.length || rows.length === RETENTION_CLAIM_PAGE)
        ? { id: last.id, statusChangedAt: last.statusChangedAt }
        : null;
    const save = (data) => (control ? tx.update : tx.create)(controlPath, data);
    if (!entries.length) {
      return {
        result: { state: 'idle', claimed: 0 },
        writes:
          cursor || control?.cursor
            ? [
                control
                  ? tx.patch(controlPath, { cursor })
                  : save({ state: 'idle', version, cursor }),
              ]
            : [],
      };
    }
    const nextVersion = version + 1;
    return {
      result: { state: 'claimed', claimed: entries.length },
      writes: [
        ...entries.map((entry) => ({
          ...tx.patch('flightRequests/' + entry.id, { retentionClaim: token }),
          // Compare exact raw updateTime, not only the decoded status/timestamp.
          currentDocument: { updateTime: entry.updateTime },
        })),
        tx.withServerTime(
          save({
            state: 'active',
            version: nextVersion,
            token,
            cursor,
            entries,
            cutoff: new Date(cutoff),
          }),
          'claimedAt',
        ),
        (settings ? tx.patch : tx.create)(markerPath, { requestRetentionVersion: nextVersion }),
      ],
    };
  });
}
