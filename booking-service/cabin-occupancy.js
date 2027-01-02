import { publicationContext, publishProjection, flushPublication } from './cabin-publication.js';
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';

// Private, non-authoritative projection. No client or availability endpoint consumes it.
// A missing/invalid snapshot is unavailable, never an empty cabin.
export const occupancyPath = (id) => 'cabinOccupancy/' + id;
export const occupancyEnabled = (env) => env.CABIN_OCCUPANCY_SHADOW === 'true';

// Only this narrow transaction context is extended. Disabled stores are unchanged.
export function withCabinOccupancy(store, enabled, config = null) {
  if (!enabled) return store;
  return {
    ...store,
    transaction(run) {
      return store.transaction(async (tx) => {
        const state = publicationContext(config);
        const context = { ...tx, cabinOccupancy: true, cabinPublication: state };
        const outcome = await run(context);
        const publication = await flushPublication(context, state);
        return { ...outcome, writes: [...(outcome.writes ?? []), ...publication] };
      });
    },
  };
}

const generation = (bound) => bound?.seatGeneration ?? '';
const identity = (bound) => ({
  aircraft: bound.aircraft,
  family: bound.family,
  layoutVersion: bound.version,
  generation: generation(bound),
});
function validSeats(bound, seats) {
  if (!bound || !Array.isArray(seats) || new Set(seats).size !== seats.length) return false;
  const layout = resolveCabinLayout(bound.aircraft, bound);
  if (!layout || layout.family !== bound.family || layout.version !== bound.version) return false;
  const valid = new Set(
    layout.sections.flatMap(({ rows }) =>
      rows.flatMap(({ blocks }) => blocks.flat().map(({ id }) => id)),
    ),
  );
  return seats.length <= valid.size && seats.every((seat) => valid.has(seat));
}
function matches(snapshot, bound, ready = true) {
  return Boolean(
    snapshot &&
    bound &&
    Object.keys(snapshot).sort().join(',') ===
      'aircraft,epoch,family,generation,layoutVersion,occupied,ready,revision,schema' &&
    snapshot.schema === 1 &&
    snapshot.ready === ready &&
    typeof snapshot.epoch === 'string' &&
    /^[a-f0-9-]{36}$/.test(snapshot.epoch) &&
    Number.isSafeInteger(snapshot.revision) &&
    snapshot.revision > 0 &&
    snapshot.revision < Number.MAX_SAFE_INTEGER &&
    Object.entries(identity(bound)).every(([key, value]) => snapshot[key] === value) &&
    validSeats(bound, snapshot.occupied),
  );
}
const projection = (bound, occupied, previous, ready = true) => ({
  schema: 1,
  epoch: previous?.epoch ?? crypto.randomUUID(),
  revision: (previous?.revision ?? 0) + 1,
  ...identity(bound),
  ready,
  occupied: [...occupied].sort(),
});
const discard = (tx, path, previous) => {
  publishProjection(tx, path.split('/').at(-1), null);
  return previous ? [tx.delete(path)] : [];
};

// One compact document read/write for an initialized cabin. A missing existing projection
// is not recreated from one incremental seat event (that would silently lose older locks).
export async function occupancyDelta(tx, id, bound, add = [], remove = [], initial = false) {
  if (!tx.cabinOccupancy) return [];
  const path = occupancyPath(id);
  const [previous] = await tx.get(path);
  if (initial) {
    if (previous || !validSeats(bound, add) || remove.length) return discard(tx, path, previous);
    const next = projection(bound, add, null);
    publishProjection(tx, id, next);
    return [tx.create(path, next)];
  }
  if (!matches(previous, bound) || bound.replacing) return discard(tx, path, previous);
  const occupied = new Set(previous.occupied);
  if (remove.some((seat) => !occupied.has(seat)) || add.some((seat) => occupied.has(seat)))
    return discard(tx, path, previous);
  for (const seat of remove) occupied.delete(seat);
  for (const seat of add) occupied.add(seat);
  if (!validSeats(bound, [...occupied])) return discard(tx, path, previous);
  const next = projection(bound, occupied, previous);
  publishProjection(tx, id, next);
  return [tx.patch(path, { occupied: next.occupied, revision: next.revision })];
}

// Full replacement uses the already-read sales and actual generated locks; no extra seat scan.
export async function occupancyReplace(tx, id, before, after, occupied, ready = true) {
  if (!tx.cabinOccupancy) return [];
  const path = occupancyPath(id);
  const [previous] = await tx.get(path);
  if (!matches(previous, before) || !validSeats(after, occupied))
    return discard(tx, path, previous);
  const next = projection(after, occupied, previous, ready);
  publishProjection(tx, id, next);
  return [tx.update(path, next)];
}

// A frozen generation accumulates only actual newly-created locks in each existing job transaction.
// Account erasure deletes the projection atomically, so a missing frozen document never becomes ready.
export async function occupancyBatch(tx, id, bound, job, added, finished) {
  if (!tx.cabinOccupancy) return [];
  const path = occupancyPath(id);
  const [previous] = await tx.get(path);
  const next = { ...bound, ...job.layout };
  if (!matches(previous, next, false)) return discard(tx, path, previous);
  const seats = [...previous.occupied, ...added];
  if (!validSeats(next, seats)) return discard(tx, path, previous);
  const value = projection(next, seats, previous, finished);
  publishProjection(tx, id, value);
  return [tx.patch(path, { occupied: value.occupied, revision: value.revision, ready: finished })];
}

export async function occupancyForget(tx, id) {
  if (!tx.cabinOccupancy) return [];
  const path = occupancyPath(id);
  const [previous] = await tx.get(path);
  return discard(tx, path, previous);
}

// Explicit owner-selected reconciliation only. Every lock counts, including anonymized ones.
export async function backfillOccupancy(tx, id, bound, seats) {
  const path = occupancyPath(id);
  const [previous] = await tx.get(path);
  const occupied = seats.map(({ id }) => id);
  if (!bound || bound.replacing || !validSeats(bound, occupied))
    return { result: { ready: false }, writes: discard(tx, path, previous) };
  const parity =
    matches(previous, bound) &&
    previous.occupied.toSorted().join(',') === occupied.toSorted().join(',');
  if (parity) {
    publishProjection(tx, id, previous);
    return {
      result: { ready: true, count: occupied.length, parity },
      writes: [],
      projection: previous,
    };
  }
  const value = projection(bound, occupied, null);
  publishProjection(tx, id, value);
  return {
    projection: value,
    result: { ready: true, count: occupied.length, parity },
    writes: [previous ? tx.update(path, value) : tx.create(path, value)],
  };
}
