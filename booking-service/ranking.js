import { accountSummary } from './loyalty.js';

const TOP = 3;

// Public ranking entry of one passenger, or null when they must not be listed:
// a nickname and at least one credited journey are required. `reachedAt` is the
// block-on time of the credited journey that completed the total, used for ties.
export function publicEntry(profile, journeys) {
  const nickname = typeof profile?.nickname === 'string' ? profile.nickname.trim() : '';
  const credited = journeys.filter((item) => item.status === 'credited');
  if (!nickname || !credited.length) return null;
  const summary = accountSummary(journeys);
  if (!(summary.durationMs > 0)) return null;
  return {
    nickname,
    tier: summary.tier,
    durationMs: summary.durationMs,
    reachedAt: credited.reduce((latest, item) => Math.max(latest, item.blockOnAt ?? 0), 0),
  };
}

// Top passengers: more hours first; equal hours, whoever reached them first; then the
// account identifier so the order is always the same. Only public fields are returned.
export function rankTop(entries, limit = TOP) {
  return entries
    .filter(
      (entry) =>
        typeof entry?.nickname === 'string' &&
        entry.nickname &&
        typeof entry.tier === 'string' &&
        Number.isFinite(entry.durationMs) &&
        entry.durationMs > 0,
    )
    .sort(
      (a, b) =>
        b.durationMs - a.durationMs ||
        (a.reachedAt ?? Infinity) - (b.reachedAt ?? Infinity) ||
        String(a.id).localeCompare(String(b.id)),
    )
    .slice(0, limit)
    .map(({ nickname, tier, durationMs }) => ({ nickname, tier, durationMs }));
}

// Recompute one passenger's stored entry from their profile and credited journeys.
export async function refreshPublicEntry(store, uid) {
  const root = `reservationUsers/${uid}`;
  const path = `publicPassengers/${uid}`;
  const owner = await store.get(root);
  const [profile, journeys] = owner?.removing
    ? [null, []]
    : await Promise.all([
        store.get(root + '/profile/current'),
        store.listDocuments(root + '/journeys'),
      ]);
  const next = publicEntry(profile, journeys);
  await store.transaction(async (tx) => {
    const [current] = await tx.get(path);
    if (!next) return { result: false, writes: current ? [tx.delete(path)] : [] };
    const same =
      current &&
      ['nickname', 'tier', 'durationMs', 'reachedAt'].every((key) => current[key] === next[key]);
    if (same) return { result: false, writes: [] };
    return { result: true, writes: [current ? tx.update(path, next) : tx.create(path, next)] };
  });
}
