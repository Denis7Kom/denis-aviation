import { metadataChanged } from './cabin-publication.js';
import { awaitsDeparture } from '../src/flight-lifecycle/phase.js';
import { readIndexedTickets } from './prebooking.js';
import { AWAITING, beforeDeparture, listed, SCHEDULE_PATH } from './schedule.js';
import { SILENCE_MS } from './tracker.js';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const valid = (flight) => typeof flight?.id === 'string' && uuid.test(flight.id);

async function manifestRows(store, byId) {
  for await (const { booking, ticket } of readIndexedTickets(store, byId)) {
    byId.get(booking.flight).push({
      reference: booking.id,
      seat: ticket.seat,
      cabin: ticket.cabin,
      passenger: ticket.passenger,
      confirmedAt: ticket.confirmedAt,
      family: ticket.family,
      version: ticket.version,
    });
  }
}

function aircraftManifest(flight, rows, current, flights, departsAt = flight.departsAt ?? 0) {
  rows.sort((a, b) => String(a.seat).localeCompare(String(b.seat), 'en', { numeric: true }));
  const identity = rows.find(({ family, version }) => family && version);
  return {
    open: beforeDeparture(flight.id, current, flights),
    flight: {
      departsAt,
      callsign: flight.callsign,
      departure: flight.departure,
      arrival: flight.arrival,
      aircraft: flight.aircraft,
      ...(identity ? { family: identity.family, version: identity.version } : {}),
      ...(flight.registration ? { registration: flight.registration } : {}),
    },
    rows: rows.map(({ family, version, ...row }) => row),
  };
}

// Read-only manifest of the current flight, or of a flight of the schedule (DA-FR-130, 194).
export async function manifest(store, currentPath = 'liveFlight/current', id = '') {
  const [current, schedule] = await Promise.all([store.get(currentPath), store.get(SCHEDULE_PATH)]);
  const flights = listed(schedule);
  const flight = id && id !== current?.id ? flights.find((item) => item.id === id) : current;
  if (!valid(flight)) return { flight: null, rows: [] };

  // A departure recognised by its route has an id of its own; the tickets keep the planned one.
  const rows = [];
  const byId = new Map([[flight.id, rows]]);
  const linked = flights.find((item) => item.flight === flight.id);
  if (linked) byId.set(linked.id, rows);
  await manifestRows(store, byId);
  return aircraftManifest(flight, rows, current, flights);
}

// A flight lost after leaving its stand remains current during the reconnection window (DA-FR-390).
export function isCurrentFlight(flight, now) {
  return (
    awaitsDeparture(flight, now) ||
    flight?.status === 'active' ||
    (flight?.status === 'uncertain' &&
      Boolean(flight.blockOffAt) &&
      !flight.blockOnAt &&
      now - flight.telemetryTime <= SILENCE_MS)
  );
}

export async function manifestOverview(store, currentPath, now) {
  const [current, schedule] = await Promise.all([store.get(currentPath), store.get(SCHEDULE_PATH)]);
  const flights = listed(schedule);
  const live = valid(current) && isCurrentFlight(current, now) ? current : null;
  const linked = valid(current)
    ? flights.find((item) => item.id === current.id || item.flight === current.id)
    : null;
  const replaced = Boolean(live) || ['completed', 'cancelled'].includes(current?.status);
  const upcoming = flights
    .filter(
      (flight) =>
        valid(flight) &&
        AWAITING.includes(flight.status) &&
        flight.departsAt >= now &&
        flight.id !== live?.id &&
        !(replaced && flight.id === linked?.id),
    )
    .sort((a, b) => a.departsAt - b.departsAt);
  const shown = live ? [live, ...upcoming] : upcoming;
  if (!shown.length) return [];

  const byId = new Map(shown.map(({ id }) => [id, []]));
  if (live && linked) byId.set(linked.id, byId.get(live.id));
  await manifestRows(store, byId);
  return shown.map((flight) => {
    const currentFlight = flight === live;
    return {
      id: flight.id,
      current: currentFlight,
      ...(currentFlight && linked ? { scheduleId: linked.id } : {}),
      ...aircraftManifest(
        flight,
        byId.get(flight.id),
        current,
        flights,
        flight.departsAt || (currentFlight ? linked?.departsAt : 0) || 0,
      ),
    };
  });
}

const hiddenPath = (id) => 'topHidden/' + id;
const identifier = /^[A-Za-z0-9_-]{1,128}$/;

// Club members with a public entry, in ranking order, with the hidden flag.
export async function passengers(store) {
  const [entries, hidden] = await Promise.all([
    store.listDocuments('publicPassengers'),
    store.listDocuments('topHidden'),
  ]);
  const hiddenIds = new Set(hidden.map((item) => item.id));
  return {
    passengers: entries
      .filter((entry) => typeof entry.nickname === 'string' && entry.nickname)
      .sort(
        (a, b) =>
          b.durationMs - a.durationMs ||
          (a.reachedAt ?? Infinity) - (b.reachedAt ?? Infinity) ||
          String(a.id).localeCompare(String(b.id)),
      )
      .map((entry) => ({
        id: entry.id,
        nickname: entry.nickname,
        tier: entry.tier,
        durationMs: entry.durationMs,
        hidden: hiddenIds.has(entry.id),
      })),
  };
}

// Hide or show one passenger in the public top three. Data is never deleted; every
// change is logged with the author and the time.
export async function setHidden(store, owner, input, now) {
  if (
    typeof input?.id !== 'string' ||
    !identifier.test(input.id) ||
    typeof input.hidden !== 'boolean'
  )
    return null;
  await store.transaction(async (tx) => {
    const [current] = await tx.get(hiddenPath(input.id));
    const log = tx.create('adminLog/' + crypto.randomUUID(), {
      action: input.hidden ? 'top-hide' : 'top-show',
      target: input.id,
      by: owner,
      at: now,
    });
    if (input.hidden === Boolean(current)) return { result: true, writes: [] };
    metadataChanged(tx);
    return {
      result: true,
      writes: [
        log,
        input.hidden
          ? tx.create(hiddenPath(input.id), { by: owner, at: now })
          : tx.delete(hiddenPath(input.id)),
      ],
    };
  });
  return { id: input.id, hidden: input.hidden };
}

const manualPath = 'liveFlightManual/current';
const clean = (value, max) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');

// Values entered by hand are public but labelled; they never carry telemetry
// (phase, speed, altitude, flight time) and are bound to the current flight id.
export async function flightManual(store, currentPath = 'liveFlight/current') {
  const [flight, manual] = await Promise.all([store.get(currentPath), store.get(manualPath)]);
  if (!flight || !manual || manual.flightId !== flight.id) return {};
  const { flightId, estimatedArrival, status, note, nextFlight, updatedAt } = manual;
  return { flightId, estimatedArrival, status, note, nextFlight, updatedAt };
}

export async function saveFlightManual(
  store,
  owner,
  input,
  now,
  currentPath = 'liveFlight/current',
) {
  const flight = await store.get(currentPath);
  if (!flight || typeof flight.id !== 'string' || !uuid.test(flight.id)) return null;
  const reset = input?.reset === true;
  const value = {
    flightId: flight.id,
    estimatedArrival: clean(input?.estimatedArrival, 5),
    status: clean(input?.status, 40),
    note: clean(input?.note, 120),
    nextFlight: clean(input?.nextFlight, 60),
  };
  if (
    !reset &&
    ((value.estimatedArrival && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.estimatedArrival)) ||
      value.status.length > 40 ||
      value.note.length > 120 ||
      value.nextFlight.length > 60)
  )
    return null;
  const empty = !value.estimatedArrival && !value.status && !value.note && !value.nextFlight;
  await store.transaction(async (tx) => {
    const [previous] = await tx.get(manualPath);
    const log = tx.create('adminLog/' + crypto.randomUUID(), {
      action: reset || empty ? 'flight-data-reset' : 'flight-data-save',
      target: flight.id,
      by: owner,
      at: now,
      previous: previous ?? null,
      next: reset || empty ? null : { ...value, updatedAt: now },
    });
    const writes = [log];
    if (reset || empty) {
      if (previous) writes.push(tx.delete(manualPath));
    } else if (previous) writes.push(tx.update(manualPath, { ...value, updatedAt: now }));
    else writes.push(tx.create(manualPath, { ...value, updatedAt: now }));
    return { result: true, writes };
  });
  return { saved: !(reset || empty), flightId: flight.id };
}

export const settingsPath = 'bookingSettings/current';
const percent = (value) => Number.isInteger(value) && value >= 0 && value <= 100;

// DA-FR-166: the owner's ticket discount; a ticket is free until another value is saved.
export function discountOf(settings) {
  return percent(settings?.discountPercent) ? settings.discountPercent : 100;
}

// Keep the virtual EUR setting separate: its legacy default is 100%, not a SkyMiles promotion.
export function skyclubDiscountOf(settings) {
  return percent(settings?.skyclubDiscountPercent) ? settings.skyclubDiscountPercent : 0;
}

export function ownerPurchaseNoticesOf(settings) {
  return settings?.ownerPurchaseNotices !== false;
}

export async function saveSettings(store, owner, input, now) {
  const legacy = Object.hasOwn(input ?? {}, 'discountPercent');
  const miles = Object.hasOwn(input ?? {}, 'skyclubDiscountPercent');
  const notices = Object.hasOwn(input ?? {}, 'ownerPurchaseNotices');
  if (
    (!legacy && !miles && !notices) ||
    (legacy && !percent(input.discountPercent)) ||
    (miles && !percent(input.skyclubDiscountPercent)) ||
    (notices && typeof input.ownerPurchaseNotices !== 'boolean')
  )
    return null;
  return store.transaction(async (tx) => {
    const [previous] = await tx.get(settingsPath);
    const value = {
      ...previous,
      ...(legacy ? { discountPercent: input.discountPercent } : {}),
      ...(miles ? { skyclubDiscountPercent: input.skyclubDiscountPercent } : {}),
      ...(notices ? { ownerPurchaseNotices: input.ownerPurchaseNotices } : {}),
      ...(notices && input.ownerPurchaseNotices && previous?.ownerPurchaseNotices === false
        ? { ownerPurchaseNoticesSince: now }
        : {}),
      updatedAt: now,
    };
    if (
      discountOf(previous) !== discountOf(value) ||
      skyclubDiscountOf(previous) !== skyclubDiscountOf(value)
    )
      metadataChanged(tx);
    const audit = (action, target) =>
      tx.create('adminLog/' + crypto.randomUUID(), {
        action,
        target: String(target),
        by: owner,
        at: now,
      });
    return {
      result: {
        discountPercent: discountOf(value),
        skyclubDiscountPercent: skyclubDiscountOf(value),
        ownerPurchaseNotices: ownerPurchaseNoticesOf(value),
      },
      writes: [
        previous ? tx.update(settingsPath, value) : tx.create(settingsPath, value),
        ...(legacy ? [audit('discount-save', value.discountPercent)] : []),
        ...(miles ? [audit('skyclub-discount-save', value.skyclubDiscountPercent)] : []),
        ...(notices ? [audit('owner-purchase-notices-save', value.ownerPurchaseNotices)] : []),
      ],
    };
  });
}
