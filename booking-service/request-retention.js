// Terminal request retention preview, private claim and separately gated deletion.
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
const validToken = (token) =>
  typeof token === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(token);
const marker = (settings, field) =>
  settings && Object.hasOwn(settings, field) ? settings[field] : 0;
const validCursor = (cursor) =>
  cursor && validId(cursor.id) && Number.isFinite(timestamp(cursor.statusChangedAt));

export async function claimTerminalRequests(store, now, enabled) {
  if (!enabled) return { state: 'disabled', claimed: 0 };
  const cutoff = now - REQUEST_RETENTION_AGE;
  const token = crypto.randomUUID();
  return store.transaction(async (tx) => {
    const [control, settings] = await tx.get(controlPath, markerPath);
    const version = marker(settings, 'requestRetentionVersion');
    const retiredVersion = marker(settings, 'requestRetentionRetiredVersion');
    if (
      !Number.isSafeInteger(version) ||
      version < 0 ||
      version >= Number.MAX_SAFE_INTEGER ||
      !Number.isSafeInteger(retiredVersion) ||
      retiredVersion < 0 ||
      retiredVersion > version ||
      (control?.state === 'active' && retiredVersion !== version - 1) ||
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
        !validToken(control.token) ||
        settings.requestRetentionRetiredVersion !== version ||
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
        !Number.isFinite(timestamp(ack.claimUpdateTime)) ||
        timestamp(ack.claimUpdateTime) > timestamp(ack.at) ||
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

// Phase 4 is independent and requires the operator's separately verified optional
// Functions FCM quiescence. It never uses the preview count or a guessed timestamp.
export const RETENTION_MESSAGE_LIMIT = 100;
export async function deleteClaimedRequests(store, now, enabled, functionsQuiesced) {
  if (enabled !== true || functionsQuiesced !== true)
    return { state: 'disabled', messages: 0, parents: 0 };
  if (!Number.isSafeInteger(now) || now < REQUEST_RETENTION_AGE)
    throw Error('Retention deletion time unavailable');
  // Bound returned message documents and query attempts across transaction retries.
  let messageBudget = RETENTION_MESSAGE_LIMIT;
  let queryBudget = RETENTION_CLAIM_LIMIT;
  return store.transaction(async (tx) => {
    const [control, settings] = await tx.get(controlPath, markerPath);
    const version = marker(settings, 'requestRetentionVersion');
    const retiredVersion = marker(settings, 'requestRetentionRetiredVersion');
    if (
      !Number.isSafeInteger(version) ||
      version < 0 ||
      !Number.isSafeInteger(retiredVersion) ||
      retiredVersion < 0 ||
      (control ? control.version !== version : version !== 0) ||
      (control && !['idle', 'active'].includes(control.state)) ||
      (control?.state === 'active'
        ? version < 1 || retiredVersion !== version - 1
        : retiredVersion !== version)
    )
      throw Error('Retention deletion control unavailable');
    const empty = (state) => ({ result: { state, messages: 0, parents: 0 }, writes: [] });
    if (control?.state !== 'active') return empty('idle');
    if (!Object.hasOwn(control, 'notifierAck')) return empty('pending');
    const cutoff = timestamp(control.cutoff);
    const claimedAt = timestamp(control.claimedAt);
    const ack = control.notifierAck;
    const ackAt = timestamp(ack?.at);
    const claimUpdateAt = timestamp(ack?.claimUpdateTime);
    const entries = control.entries;
    // No earlier phase could delete a parent. An active batch must keep all original
    // parents until one transaction observes ALL their child collections empty.
    if (
      !validToken(control.token) ||
      ack?.version !== version ||
      ack?.token !== control.token ||
      !Number.isFinite(cutoff) ||
      cutoff > now - REQUEST_RETENTION_AGE ||
      !Number.isFinite(claimedAt) ||
      claimedAt < cutoff ||
      claimedAt > now ||
      !Number.isFinite(claimUpdateAt) ||
      claimUpdateAt < claimedAt ||
      claimUpdateAt > ackAt ||
      !Number.isFinite(ackAt) ||
      ackAt < claimedAt ||
      ackAt > now ||
      Object.hasOwn(control, 'retiredAt') ||
      (Object.hasOwn(control, 'deletedIds') &&
        (!Array.isArray(control.deletedIds) || control.deletedIds.length !== 0)) ||
      !Array.isArray(entries) ||
      !entries.length ||
      entries.length > RETENTION_CLAIM_LIMIT ||
      !entries.every(
        (entry) => validId(entry?.id) && retentionEligible({ ...entry, claimed: false }, cutoff),
      ) ||
      new Set(entries.map((entry) => entry.id)).size !== entries.length
    )
      throw Error('Retention deletion receipt unavailable');

    const ids = entries.map((entry) => entry.id);
    const parents = await tx.retentionParents(ids);
    if (
      !Array.isArray(parents) ||
      parents.length !== entries.length ||
      parents.some((parent, index) => {
        const entry = entries[index];
        return (
          !parent ||
          parent.id !== entry.id ||
          parent.status !== entry.status ||
          parent.statusChangedAt !== entry.statusChangedAt ||
          parent.claim !== control.token ||
          // The notifier records the exact pre-ACK control updateTime from the same
          // atomic claim commit. Any post-claim write/recreation must fail closed.
          parent.updateTime !== ack.claimUpdateTime ||
          !Number.isFinite(timestamp(parent.createTime)) ||
          timestamp(parent.createTime) > timestamp(entry.updateTime)
        );
      })
    )
      throw Error('Retention deletion parent changed');

    const writes = [];
    let checked = 0;
    for (const id of ids) {
      if (!messageBudget || !queryBudget) break;
      queryBudget--;
      const page = await tx.retentionMessages(id, messageBudget);
      if (
        !Array.isArray(page) ||
        page.length > messageBudget ||
        page.some(
          (message) =>
            typeof message?.id !== 'string' ||
            !message.id ||
            message.id.includes('/') ||
            !Number.isFinite(timestamp(message.updateTime)),
        ) ||
        new Set(page.map((message) => message.id)).size !== page.length
      )
        throw Error('Retention deletion message page unavailable');
      checked++;
      messageBudget -= page.length;
      for (const message of page)
        writes.push({
          ...tx.delete('flightRequests/' + id + '/messages/' + message.id),
          currentDocument: { updateTime: message.updateTime },
        });
    }
    // Even a short nonempty page is not an empty observation. Resume next daily
    // invocation after its transactional removal. This also prevents a parent ID
    // being recreated before the rest of the batch and retirement are atomic.
    if (writes.length || checked !== ids.length)
      return { result: { state: 'partial', messages: writes.length, parents: 0 }, writes };
    return {
      result: { state: 'retired', messages: 0, parents: ids.length },
      writes: [
        ...parents.map((parent) => ({
          ...tx.delete('flightRequests/' + parent.id),
          currentDocument: { updateTime: parent.updateTime },
        })),
        tx.withServerTime(tx.patch(controlPath, { state: 'idle', deletedIds: ids }), 'retiredAt'),
        tx.patch(markerPath, { requestRetentionRetiredVersion: version }),
      ],
    };
  });
}
