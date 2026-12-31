import { accountSummary } from './loyalty.js';
import { openingWallet, walletPath } from './skyclub-wallet.js';
import { skyclubProgress, skyclubReward } from '../src/data/skyclub-economy.js';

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

const periods = { all: 0, month: 7, year: 4 };
const metrics = ['hours', 'flights', 'xp'];
const scope = (period, iso) => (period === 'all' ? 'all' : iso.slice(0, periods[period]));
const numberKey = (number) => String(number).padStart(16, '0');

function metricTotals(journeys) {
  return journeys.reduce(
    (total, item) => ({
      hours: total.hours + item.durationMs,
      flights: total.flights + 1,
      xp: total.xp + (item.reward?.xp ?? skyclubReward(item.durationMs).xp),
      reachedAt: Math.max(total.reachedAt, item.blockOnAt ?? 0),
    }),
    { hours: 0, flights: 0, xp: 0, reachedAt: 0 },
  );
}

function metricsOf(journeys, now) {
  const credited = journeys.filter(({ status }) => status === 'credited');
  const stamp = new Date(now).toISOString();
  const values = {};
  const rank = {};
  for (const period of Object.keys(periods)) {
    const prefix = scope(period, stamp);
    const totals = metricTotals(
      credited.filter(
        (item) =>
          period === 'all' || scope(period, new Date(item.blockOnAt).toISOString()) === prefix,
      ),
    );
    values[period] = { ...totals, prefix };
    if (!totals.flights) continue;
    for (const metric of metrics)
      rank[period + metric] =
        prefix +
        ':' +
        numberKey(Number.MAX_SAFE_INTEGER - totals[metric]) +
        ':' +
        numberKey(totals.reachedAt);
  }
  return { values, ...rank };
}

export async function skyclubRanking(store, search, now) {
  const period = search.get('period') ?? 'all';
  const metric = search.get('metric') ?? 'hours';
  if (!Object.hasOwn(periods, period) || !metrics.includes(metric)) throw new Error('invalid');
  const prefix = scope(period, new Date(now).toISOString());
  const entries = await store.rankedDocuments(period + metric, prefix + ':', 3);
  const guards = entries.length
    ? await store.getAll([
        ...entries.map(({ id }) => 'topHidden/' + id),
        ...entries.map(({ id }) => 'reservationUsers/' + id),
      ])
    : [];
  return {
    version: 2,
    period,
    metric,
    passengers: entries.flatMap((entry, index) => {
      if (
        guards[index] ||
        guards[index + entries.length]?.removing ||
        !entry.values?.[period] ||
        entry.values[period].prefix !== prefix
      )
        return [];
      const totals = entry.values[period];
      return [
        {
          nickname: entry.nickname,
          tier: entry.status,
          level: entry.level,
          durationMs: totals.hours,
          completedFlights: totals.flights,
          ...(metric === 'xp' ? { xp: totals.xp } : {}),
        },
      ];
    }),
  };
}

// The authoritative account mutation marks its existing private account document in the same
// transaction. A ranking failure must never roll back an earned journey.
export function rankingDirtyWrite(tx, uid, owner) {
  const root = `reservationUsers/${uid}`;
  const data = { ...owner, rankingDirty: true, rankingAttemptAt: 0 };
  return owner ? tx.update(root, data) : tx.create(root, data);
}

// Read both inputs and the derived output inside the same transaction. The dirty marker is
// cleared only after that consistent snapshot is written. Never modify a removal lease.
export async function refreshPublicEntry(store, uid, now = Date.now()) {
  const root = `reservationUsers/${uid}`;
  const path = `publicPassengers/${uid}`;
  return store.transaction(async (tx) => {
    const [owner, profile, current] = await tx.get(root, root + '/profile/current', path);
    const journeys = owner?.removing || !profile ? [] : await tx.list(root + '/journeys');
    const next = publicEntry(owner?.removing ? null : profile, journeys);
    if (next && profile.skyclubRanking === true) {
      const [wallet, hidden] = await tx.get(walletPath(uid), 'topHidden/' + uid);
      if (!hidden) {
        const { level, status } = skyclubProgress((wallet ?? openingWallet(journeys)).xp);
        Object.assign(next, { level, status, ...metricsOf(journeys, now) });
      }
    }
    const same = next && current && JSON.stringify(current) === JSON.stringify(next);
    const writes = [];
    if (!next && current) writes.push(tx.delete(path));
    else if (next && !same) writes.push(current ? tx.update(path, next) : tx.create(path, next));
    if (owner?.rankingDirty && !owner.removing)
      writes.push(tx.update(root, { ...owner, rankingDirty: false, rankingAttemptAt: 0 }));
    return { result: Boolean(writes.length), writes };
  });
}

// An indexed, bounded retry (no scan of all accounts). A failing entry moves behind other pending
// entries; retries are idempotent and unrelated account removals may proceed independently.
export async function retryDirtyRankings(store, now, limit = 3) {
  const pending = (await store.findDocuments('reservationUsers', 'rankingDirty', [true]))
    .filter(({ removing }) => !removing)
    .sort(
      (a, b) => (a.rankingAttemptAt ?? 0) - (b.rankingAttemptAt ?? 0) || a.id.localeCompare(b.id),
    )
    .slice(0, limit);
  let failures = 0;
  for (const { id } of pending) {
    try {
      await refreshPublicEntry(store, id, now);
    } catch {
      failures++;
      try {
        const root = `reservationUsers/${id}`;
        await store.transaction(async (tx) => {
          const [owner] = await tx.get(root);
          return {
            result: null,
            writes:
              owner?.rankingDirty && !owner.removing
                ? [tx.update(root, { ...owner, rankingAttemptAt: now })]
                : [],
          };
        });
      } catch {
        /* the original dirty marker remains pending */
      }
    }
  }
  if (failures) throw new Error('Ranking refresh pending');
  return pending.length;
}
