import { resolveCabinLayout } from '../src/data/cabin-layouts.js';

// Public data is a separate, sanitized document; no reservation document becomes public.
export const PUBLIC_STATE = 'bookingPublicState/current';
export const publicCabinPath = (id) => 'bookingPublicCabins/' + id;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const validId = (id) => typeof id === 'string' && uuid.test(id);
const token = () => crypto.randomUUID();
const instant = (value) => new Date(value).getTime();

export function publicationConfig(env) {
  const epoch = env.CABIN_OCCUPANCY_EPOCH;
  return env.CABIN_OCCUPANCY_SHADOW === 'true' &&
    env.CABIN_OCCUPANCY_PUBLIC === 'true' &&
    typeof epoch === 'string' &&
    uuid.test(epoch)
    ? { epoch, legacy: env.CABIN_LAYOUT_V6 === 'false' }
    : null;
}
export function publicationContext(config) {
  return config ? { ...config, flights: new Map(), dirty: false } : null;
}
const queued = (tx, id) => {
  const state = tx.cabinPublication;
  if (!state || !uuid.test(id)) return null;
  if (!state.flights.has(id)) state.flights.set(id, {});
  return state.flights.get(id);
};
export function publishProjection(tx, id, projection) {
  const change = queued(tx, id);
  if (change) change.projection = projection;
}
export function closePublicCabin(tx, id) {
  const change = queued(tx, id);
  if (change) change.closed = true;
}
export function metadataChanged(tx) {
  if (tx.cabinPublication) tx.cabinPublication.dirty = true;
}

const visibleSignature = (flight) =>
  ['published', 'departed'].includes(flight?.status)
    ? JSON.stringify([
        flight.status,
        flight.departure,
        flight.arrival,
        flight.aircraft,
        flight.departsAt,
        flight.blockMinutes,
        flight.flight,
        flight.filedAt,
        flight.registration,
      ])
    : '';
export function liveMetadataChanged(tx, previous, next) {
  // Ignore heartbeat/airborne phase churn; only potential sale identity or
  // a transition from/to a sale can change the public booking view.
  const signature = (flight) =>
    JSON.stringify(
      flight &&
        !flight.boardingClosed &&
        (flight.status === 'planned' ||
          (flight.status === 'active' && ['gate', 'pushback'].includes(flight.phase)))
        ? [
            flight.id,
            flight.status,
            flight.callsign,
            flight.aircraft,
            flight.departure,
            flight.arrival,
            flight.departsAt,
          ]
        : null,
    );
  if (signature(previous) !== signature(next)) {
    metadataChanged(tx);
    // Standalone/live offers are not negotiated in this release. Retire a
    // scheduled projection when its canonical ID becomes the observed flight.
    if (next?.id) closePublicCabin(tx, next.id);
    if (previous?.id && previous.id !== next?.id) closePublicCabin(tx, previous.id);
  }
}
function emptyProjection(flight, legacy) {
  const layout = resolveCabinLayout(flight.aircraft, legacy ? { version: 5 } : undefined);
  return layout
    ? {
        schema: 1,
        epoch: token(),
        revision: 1,
        aircraft: flight.aircraft,
        family: layout.family,
        layoutVersion: layout.version,
        generation: '',
        ready: true,
        occupied: [],
      }
    : null;
}
export async function schedulePublication(tx, previous, next, now) {
  if (!tx.cabinPublication) return;
  const before = new Map(previous.map((flight) => [flight.id, flight]));
  const after = new Map(next.map((flight) => [flight.id, flight]));
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const old = before.get(id),
      flight = after.get(id);
    if (visibleSignature(old) === visibleSignature(flight)) continue;
    metadataChanged(tx);
    const change = queued(tx, id);
    if (!change) continue;
    if (flight?.status !== 'published' || !(flight.departsAt > now)) {
      change.closed = true;
      continue;
    }
    change.expiresAt = flight.departsAt;
    // Publication of an actually empty cabin does not bind or sell it. A previously bound
    // cabin must be reconciled explicitly, not initialized from an incomplete view.
    if (
      old?.status !== 'published' ||
      old.aircraft !== flight.aircraft ||
      old.departure !== flight.departure ||
      old.arrival !== flight.arrival
    ) {
      const [bound] = await tx.get('reservationFlights/' + id);
      if (
        !bound &&
        !(await tx.list('reservationFlights/' + id + '/seats', { limit: 1, fields: ['__name__'] }))
          .length
      ) {
        const projection = emptyProjection(flight, tx.cabinPublication.legacy);
        if (projection) {
          change.projection = projection;
          change.force = true;
        }
      }
    }
  }
}

export function validControl(value, config) {
  return Boolean(
    config &&
    value?.schema === 1 &&
    value.epoch === config.epoch &&
    typeof value.ready === 'boolean' &&
    validId(value.revision) &&
    Object.keys(value).sort().join(',') === 'epoch,ready,revision,schema',
  );
}
export async function publicationControl(tx, config, action) {
  const [previous] = await tx.get(PUBLIC_STATE);
  if (action !== 'prepare' && !validControl(previous, config))
    return { result: { ready: false }, writes: [] };
  const ready = action === 'enable';
  if (validControl(previous, config) && previous.ready === ready && action !== 'prepare')
    return { result: { ready }, writes: [] };
  const next = { schema: 1, epoch: config.epoch, revision: token(), ready };
  return {
    result: { ready },
    writes: [previous ? tx.update(PUBLIC_STATE, next) : tx.create(PUBLIC_STATE, next)],
  };
}
export function forcePublicProjection(tx, id, projection, expiresAt) {
  const change = queued(tx, id);
  if (change) Object.assign(change, { force: true, projection, expiresAt });
}
export function emptyPublicBackfill(tx, flight) {
  const projection = emptyProjection(flight, tx.cabinPublication.legacy);
  forcePublicProjection(tx, flight.id, projection, flight.departsAt);
  return Boolean(projection);
}

const publicKeys =
  'aircraft,cabinEpoch,expiresAt,family,generation,layoutVersion,occupied,ready,revision,rollout,schema,token';
function validPublic(value, config) {
  const layout = resolveCabinLayout(value?.aircraft, {
    family: value?.family,
    version: value?.layoutVersion,
  });
  const seats = layout
    ? new Set(
        layout.sections.flatMap(({ rows }) =>
          rows.flatMap(({ blocks }) => blocks.flat().map(({ id }) => id)),
        ),
      )
    : null;
  return Boolean(
    seats &&
    value &&
    layout.family === value.family &&
    layout.version === value.layoutVersion &&
    (value.generation === '' || validId(value.generation)) &&
    Array.isArray(value.occupied) &&
    new Set(value.occupied).size === value.occupied.length &&
    value.occupied.every((seat) => seats.has(seat)) &&
    value &&
    config &&
    Object.keys(value).sort().join(',') === publicKeys &&
    value.schema === 1 &&
    value.rollout === config.epoch &&
    validId(value.token) &&
    validId(value.cabinEpoch) &&
    Number.isSafeInteger(value.revision) &&
    value.revision > 0 &&
    typeof value.ready === 'boolean' &&
    Array.isArray(value.occupied) &&
    value.occupied.length <= 1000 &&
    Number.isFinite(instant(value.expiresAt)),
  );
}
const publicIdentity = (projection) => ({
  aircraft: projection.aircraft,
  family: projection.family,
  layoutVersion: projection.layoutVersion,
  generation: projection.generation,
  cabinEpoch: projection.epoch,
  revision: projection.revision,
  ready: projection.ready,
  occupied: [...projection.occupied],
});
const sameValue = (previous, next) =>
  Object.keys(next).every(
    (key) =>
      key === 'token' ||
      (key === 'expiresAt'
        ? instant(previous[key]) === instant(next[key])
        : JSON.stringify(previous[key]) === JSON.stringify(next[key])),
  );

// All queued changes are flushed inside the existing source transaction. No writes on idle
// transactions, no global fan-out and no duplicate public path per commit.
export async function flushPublication(tx, state) {
  if (!state || (!state.dirty && !state.flights.size)) return [];
  const [control] = await tx.get(PUBLIC_STATE);
  const writes = [];
  if (!validControl(control, state)) {
    // A real mutation by a differently configured writer revokes any previously
    // advertised epoch instead of keeping a stale enabled control alive.
    if (control)
      writes.push(
        tx.update(PUBLIC_STATE, { schema: 1, epoch: state.epoch, revision: token(), ready: false }),
      );
    for (const id of state.flights.keys()) {
      const path = publicCabinPath(id);
      const [previous] = await tx.get(path);
      if (previous) writes.push(tx.delete(path));
    }
    return writes;
  }
  if (state.dirty) writes.push(tx.update(PUBLIC_STATE, { ...control, revision: token() }));
  for (const [id, change] of state.flights) {
    const path = publicCabinPath(id);
    const [previous] = await tx.get(path);
    if (change.closed || change.projection === null) {
      if (previous) writes.push(tx.delete(path));
      continue;
    }
    const valid = validPublic(previous, state);
    if (!valid && !change.force) continue;
    const expiresAt = change.expiresAt ?? (valid ? instant(previous.expiresAt) : NaN);
    if (!Number.isFinite(expiresAt) || (!change.projection && !valid)) continue;
    const identity = change.projection
      ? publicIdentity(change.projection)
      : {
          aircraft: previous.aircraft,
          family: previous.family,
          layoutVersion: previous.layoutVersion,
          generation: previous.generation,
          cabinEpoch: previous.cabinEpoch,
          revision: previous.revision,
          ready: previous.ready,
          occupied: previous.occupied,
        };
    const next = {
      schema: 1,
      rollout: state.epoch,
      token: token(),
      ...identity,
      expiresAt: new Date(expiresAt),
    };
    if (!validPublic(next, state)) {
      if (previous) writes.push(tx.delete(path));
      continue;
    }
    if (valid && sameValue(previous, next)) continue;
    writes.push(previous ? tx.update(path, next) : tx.create(path, next));
  }
  return writes;
}

// The API still reads the authoritative seat locks and fare inputs. Tokens were captured
// BEFORE those reads. No negotiation for live/collector offers or stale/mismatched snapshots.
export function cabinHandshake(config, control, publicCabin, shadow, bound, itinerary, seats, now) {
  if (
    !validControl(control, config) ||
    !control.ready ||
    !validPublic(publicCabin, config) ||
    !publicCabin.ready ||
    instant(publicCabin.expiresAt) <= now ||
    publicCabin.aircraft !== itinerary.aircraft ||
    publicCabin.family !== itinerary.family ||
    publicCabin.layoutVersion !== itinerary.version ||
    publicCabin.generation !== (bound?.seatGeneration ?? '') ||
    JSON.stringify(publicCabin.occupied.toSorted()) !==
      JSON.stringify(seats.map(({ id }) => id).sort())
  )
    return null;
  if (
    bound &&
    (!shadow?.ready ||
      shadow.schema !== 1 ||
      shadow.epoch !== publicCabin.cabinEpoch ||
      shadow.revision !== publicCabin.revision ||
      shadow.generation !== publicCabin.generation ||
      shadow.family !== publicCabin.family ||
      shadow.layoutVersion !== publicCabin.layoutVersion ||
      shadow.aircraft !== publicCabin.aircraft ||
      JSON.stringify(shadow.occupied) !== JSON.stringify(publicCabin.occupied))
  )
    return null;
  if (shadow === undefined || (!bound && (seats.length || shadow))) return null;
  return {
    schema: 1,
    mode: 'scheduled',
    epoch: config.epoch,
    globalRevision: control.revision,
    token: publicCabin.token,
    cabinEpoch: publicCabin.cabinEpoch,
    revision: publicCabin.revision,
    expiresAt: instant(publicCabin.expiresAt),
  };
}
