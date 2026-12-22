import { accountSummary, tiers } from './loyalty.js';

const TOP = 3;

// Public ranking entry of one passenger, or null when they must not be listed:
// a nickname and at least one credited journey are required. `reachedAt` is the
// block-on time of the credited journey that brought the current tier, used for ties.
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
    reachedAt: tierReachedAt(credited, summary.tier),
  };
}

const tierRank = (name) => tiers.findIndex(([tier]) => tier === name);

function tierReachedAt(credited, tier) {
  const needed = tiers[tierRank(tier)][1] * 3600_000;
  let total = 0;
  let reached = 0;
  for (const item of credited.toSorted((a, b) => (a.blockOnAt ?? 0) - (b.blockOnAt ?? 0))) {
    total += item.durationMs;
    reached = item.blockOnAt ?? 0;
    if (total >= needed) break;
  }
  return reached;
}

// Order of the ranking (DA-FR-115): the higher tier first; in one tier, whoever reached it
// first; then more hours and the account identifier, so the order is always the same.
export function compareEntries(a, b) {
  return (
    tierRank(b.tier) - tierRank(a.tier) ||
    (a.reachedAt ?? Infinity) - (b.reachedAt ?? Infinity) ||
    b.durationMs - a.durationMs ||
    String(a.id).localeCompare(String(b.id))
  );
}

// Top passengers in ranking order. Only public fields are returned.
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
    .sort(compareEntries)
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
