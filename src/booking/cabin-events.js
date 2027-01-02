import { resolveCabinLayout } from '../data/cabin-layouts.js';

// The producer keeps these documents public, anonymous and bounded to scheduled sales.
const GLOBAL = 'bookingPublicState/current';
const CABINS = 'bookingPublicCabins/';
const LIVE = 'liveFlight/current';
export const MATCH_WINDOW = 3 * 3600000;
const PROBE_DELAY = 120000;
const CACHE_WAIT = 3100;
const JOIN_TIMEOUT = 8000;
const MAX_TIMER = 2147483000;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const id = (value) => typeof value === 'string' && uuid.test(value);
const number = (value) => Number.isSafeInteger(value) && value > 0;
const stable = (values) => [...values].sort().join(',');
const seatIds = (layout) =>
  new Set(
    layout.sections.flatMap(({ rows }) =>
      rows.flatMap(({ blocks }) => blocks.flat().map(({ id }) => id)),
    ),
  );
function occupied(layout, values) {
  if (!layout || !Array.isArray(values)) return false;
  const seats = seatIds(layout);
  return (
    values.length <= seats.size &&
    new Set(values).size === values.length &&
    values.every((value) => seats.has(value))
  );
}
function handshake(data, now) {
  const events = data?.events,
    itinerary = data?.itinerary;
  if (
    !id(itinerary?.id) ||
    itinerary.scheduled !== true ||
    !events ||
    events.schema !== 1 ||
    events.mode !== 'scheduled' ||
    !id(events.epoch) ||
    !id(events.globalRevision) ||
    !id(events.token) ||
    !id(events.cabinEpoch) ||
    !number(events.revision) ||
    !number(events.expiresAt) ||
    events.expiresAt <= now ||
    events.expiresAt !== itinerary.departsAt ||
    !occupied(resolveCabinLayout(itinerary.aircraft, itinerary), data.taken)
  )
    return null;
  return {
    ...events,
    id: itinerary.id,
    aircraft: itinerary.aircraft,
    family: itinerary.family,
    layoutVersion: itinerary.version,
    departure: itinerary.departure,
    arrival: itinerary.arrival,
    taken: stable(data.taken),
  };
}
function cabinOf(data, epoch, now) {
  if (
    !data ||
    Object.keys(data).sort().join(',') !==
      'aircraft,cabinEpoch,expiresAt,family,generation,layoutVersion,occupied,ready,revision,rollout,schema,token' ||
    data.schema !== 1 ||
    data.ready !== true ||
    data.rollout !== epoch ||
    !id(data.token) ||
    !id(data.cabinEpoch) ||
    !number(data.revision) ||
    !(data.generation === '' || id(data.generation))
  )
    return null;
  const expiresAt = data.expiresAt?.toMillis?.();
  const layout = resolveCabinLayout(data.aircraft, {
    family: data.family,
    version: data.layoutVersion,
  });
  if (
    !number(expiresAt) ||
    expiresAt <= now ||
    !layout ||
    layout.family !== data.family ||
    layout.version !== data.layoutVersion ||
    !occupied(layout, data.occupied)
  )
    return null;
  return { ...data, expiresAt };
}
function matches(expected, global, cabin) {
  return global?.revision === expected.globalRevision && cabinMatches(expected, cabin);
}
function cabinMatches(expected, cabin) {
  return (
    cabin?.token === expected.token &&
    cabin.cabinEpoch === expected.cabinEpoch &&
    cabin.revision === expected.revision &&
    cabin.aircraft === expected.aircraft &&
    cabin.family === expected.family &&
    cabin.layoutVersion === expected.layoutVersion &&
    cabin.expiresAt === expected.expiresAt &&
    stable(cabin.occupied) === expected.taken
  );
}
const confirmed = (snap) =>
  snap?.metadata?.fromCache === false && snap.metadata.hasPendingWrites === false;
const near = (expected, now) => expected.expiresAt - now <= MATCH_WINDOW;

// Only a server-confirmed same-id or plausible off-block alias is relevant. Telemetry-only
// changes for unrelated flights never trigger availability, nor do we subscribe far in advance.
function liveSafe(snapshot, expected) {
  if (!snapshot.exists()) return true;
  const live = snapshot.data();
  if (!id(live?.id) || typeof live.status !== 'string') return false;
  if (live.id === expected.id) return false;
  if (!live.blockOffAt) return true;
  if (
    !number(live.blockOffAt) ||
    typeof live.departure !== 'string' ||
    typeof live.arrival !== 'string'
  )
    return false;
  return !(
    live.departure === expected.departure &&
    (live.divertedFrom || live.arrival) === expected.arrival &&
    Math.abs(live.blockOffAt - expected.expiresAt) <= MATCH_WINDOW
  );
}

/**
 * Own exactly one visible view. The SDK and booking HTTP API are injected so the
 * race, stale cache, and cleanup contract can be tested without a live project.
 */
export function createCabinEvents({
  subscribe,
  refresh,
  invalidate,
  now = Date.now,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) {
  let view = null,
    session = null,
    serial = 0,
    probeAfter = 0,
    probeTimer,
    fallbackTimer,
    reconcile = false;
  const requests = new Set();
  const online = () => Boolean(view?.active);
  const eligible = () =>
    online() &&
    view.sdkReady &&
    view.scheduled &&
    id(view.id) &&
    number(view.expiresAt) &&
    view.expiresAt > now() &&
    !(view.home && near(view, now()));
  const current = (s) => session === s && view?.key === s.key && online();
  const cancel = (handle) => {
    if (handle != null) clearTimer(handle);
  };
  function stop(backoff = false) {
    serial++;
    for (const controller of requests) controller.abort();
    requests.clear();
    cancel(probeTimer);
    probeTimer = null;
    cancel(fallbackTimer);
    fallbackTimer = null;
    const s = session;
    session = null;
    if (s) {
      for (const timer of [s.joinTimer, s.boundary, s.refreshTimer, s.retryTimer]) cancel(timer);
      for (const unsubscribe of s.ends.values()) unsubscribe();
    }
    probeAfter = backoff ? now() + PROBE_DELAY : 0;
    return Boolean(s);
  }
  function scheduleProbe() {
    if (!eligible() || session || probeTimer != null || now() < probeAfter) return;
    probeTimer = setTimer(() => {
      probeTimer = null;
      if (eligible() && !session && now() >= probeAfter) refresh('probe');
    }, 0);
  }
  function requestFallback() {
    if (!online() || fallbackTimer != null) return;
    fallbackTimer = setTimer(() => {
      fallbackTimer = null;
      if (online()) refresh('fallback');
    }, 0);
  }
  function fallback(s) {
    if (!current(s)) return;
    stop(true);
    reconcile = true;
    invalidate({ occupancy: null, layoutChanged: false });
    // A canceled event response cannot overwrite a later plain response.
    requestFallback();
  }
  function deadline(s) {
    cancel(s.joinTimer);
    s.joinTimer = setTimer(() => {
      if (current(s) && !readyDocs(s)) fallback(s);
    }, JOIN_TIMEOUT);
  }
  function readyDocs(s) {
    return Boolean(s.global && s.cabin && (!s.guardRequired || s.guardConfirmed));
  }
  function attach(s, path, receive) {
    const marker = {};
    s.listeners.set(path, marker);
    const valid = () =>
      current(s) && s.listeners.get(path) === marker && (path !== LIVE || s.guardRequired);
    Promise.resolve()
      .then(() =>
        subscribe(
          path,
          (snap) => {
            if (!valid()) return;
            if (!confirmed(snap)) {
              if (s.established || (path === LIVE && s.guardConfirmed)) fallback(s);
              return;
            }
            receive(snap);
          },
          () => {
            if (valid()) fallback(s);
          },
        ),
      )
      .then((unsubscribe) => {
        if (typeof unsubscribe !== 'function') {
          if (valid()) fallback(s);
          return;
        }
        if (valid()) s.ends.set(path, unsubscribe);
        else unsubscribe();
      })
      .catch(() => {
        if (valid()) fallback(s);
      });
  }
  function boundaries(s) {
    cancel(s.boundary);
    if (!current(s)) return;
    const expires = s.expected.expiresAt;
    if (expires <= now()) {
      fallback(s);
      return;
    }
    if (!near(s.expected, now()) && s.guardRequired) {
      s.listeners.delete(LIVE);
      s.ends.get(LIVE)?.();
      s.ends.delete(LIVE);
      s.guardRequired = false;
      s.guardConfirmed = false;
    }
    if (near(s.expected, now())) {
      if (view.home) {
        fallback(s);
        return;
      }
      if (!s.guardRequired) {
        s.guardRequired = true;
        s.guardConfirmed = false;
        deadline(s);
        attach(s, LIVE, (snap) => {
          if (!liveSafe(snap, s.expected)) {
            fallback(s);
            return;
          }
          s.guardConfirmed = true;
          evaluate(s);
        });
      }
    }
    const next = s.guardRequired ? expires : expires - MATCH_WINDOW;
    s.boundary = setTimer(() => boundaries(s), Math.min(MAX_TIMER, Math.max(1, next - now() + 1)));
  }
  function queue(s, wait = 100) {
    if (!current(s) || s.refreshing || s.refreshTimer != null || s.retryTimer != null) return;
    s.refreshTimer = setTimer(() => {
      s.refreshTimer = null;
      if (!current(s) || s.retryTimer != null) return;
      s.refreshing = true;
      const attempt = s.attempts;
      Promise.resolve(refresh('event'))
        .catch(() => fallback(s))
        .finally(() => {
          if (current(s)) {
            s.refreshing = false;
            if (s.attempts === attempt) {
              fallback(s);
              return;
            }
            evaluate(s);
          }
        });
    }, wait);
  }
  function evaluate(s) {
    if (!current(s)) return;
    if (s.cabin && s.cabin.token === s.expected.token && !cabinMatches(s.expected, s.cabin)) {
      fallback(s);
      return;
    }
    if (
      s.cabin &&
      s.cabin.cabinEpoch === s.expected.cabinEpoch &&
      s.cabin.revision < s.expected.revision
    ) {
      fallback(s);
      return;
    }
    if (readyDocs(s)) {
      cancel(s.joinTimer);
      s.joinTimer = null;
      if (matches(s.expected, s.global, s.cabin)) {
        s.established = true;
        return;
      }
    }
    const globalChanged = s.global && s.global.revision !== s.expected.globalRevision;
    const cabinChanged = s.cabin && s.cabin.token !== s.expected.token;
    if (!globalChanged && !cabinChanged) return;
    const signature = (s.global?.revision ?? '') + ':' + (s.cabin?.token ?? '');
    if (signature !== s.invalidated) {
      s.invalidated = signature;
      reconcile = true;
      const sameLayout =
        s.cabin &&
        s.cabin.aircraft === s.expected.aircraft &&
        s.cabin.family === s.expected.family &&
        s.cabin.layoutVersion === s.expected.layoutVersion;
      invalidate({
        occupancy: sameLayout ? s.cabin.occupied : null,
        layoutChanged: Boolean(s.cabin && !sameLayout),
      });
    }
    if (readyDocs(s)) queue(s);
  }
  function start(expected) {
    const s = (session = {
      key: view.key,
      expected,
      ends: new Map(),
      listeners: new Map(),
      global: null,
      cabin: null,
      guardRequired: false,
      guardConfirmed: false,
      established: false,
      refreshing: false,
      retries: 0,
      attempts: 0,
      invalidated: '',
    });
    deadline(s);
    boundaries(s);
    if (!current(s)) return;
    attach(s, GLOBAL, (snap) => {
      const value = snap.exists() ? snap.data() : null;
      if (
        !value ||
        Object.keys(value).sort().join(',') !== 'epoch,ready,revision,schema' ||
        value.schema !== 1 ||
        value.epoch !== s.expected.epoch ||
        value.ready !== true ||
        !id(value.revision)
      ) {
        fallback(s);
        return;
      }
      s.global = value;
      evaluate(s);
    });
    attach(s, CABINS + expected.id, (snap) => {
      const value = snap.exists() ? cabinOf(snap.data(), s.expected.epoch, now()) : null;
      if (!value) {
        fallback(s);
        return;
      }
      if (s.cabin && s.cabin.cabinEpoch === value.cabinEpoch && value.revision < s.cabin.revision) {
        fallback(s);
        return;
      }
      s.cabin = value;
      evaluate(s);
    });
  }
  return {
    sync(next) {
      const changed = view?.key !== next.key;
      const wasActive = Boolean(view?.active);
      if (changed) {
        stop();
        reconcile = false;
      }
      view = next;
      if (!eligible()) {
        const dropped =
          session || requests.size || probeTimer != null || fallbackTimer != null ? stop() : false;
        if (dropped) reconcile = true;
        if (online() && reconcile && (dropped || !wasActive)) requestFallback();
        return dropped;
      }
      if (session) boundaries(session);
      else scheduleProbe();
      return false;
    },
    owns: () => Boolean(session),
    blocked: () => reconcile,
    canProbe: () => eligible() && !session && now() >= probeAfter,
    begin(mode) {
      if ((mode !== 'probe' && mode !== 'event') || !eligible()) return null;
      probeAfter = now() + PROBE_DELAY;
      if (mode === 'event' && session) session.attempts++;
      const controller = new AbortController();
      requests.add(controller);
      return { key: view.key, serial, session, controller, signal: controller.signal };
    },
    release(stamp) {
      if (stamp?.controller) requests.delete(stamp.controller);
    },
    accept(data, stamp) {
      if (!stamp) {
        reconcile = false;
        return true;
      }
      if (stamp.key !== view?.key || stamp.serial !== serial) return false;
      const expected = handshake(data, now());
      if (!expected || expected.id !== view.id || !eligible()) {
        stop(true);
        reconcile = false;
        return true;
      }
      const s = session;
      if (s && stamp.session === s) {
        if (!readyDocs(s) || !matches(expected, s.global, s.cabin)) {
          if (s.retries >= 1) {
            fallback(s);
            return false;
          }
          s.retries++;
          cancel(s.refreshTimer);
          s.refreshTimer = null;
          cancel(s.retryTimer);
          s.retryTimer = setTimer(() => {
            s.retryTimer = null;
            if (current(s)) {
              s.refreshing = false;
              queue(s, 0);
            }
          }, CACHE_WAIT);
          return false;
        }
        // New expiry/layout accepted atomically from the authoritative API.
        if (expected.epoch !== s.expected.epoch) {
          fallback(s);
          return false;
        }
        s.expected = expected;
        s.retries = 0;
        s.invalidated = '';
        s.established = true;
        cancel(s.retryTimer);
        s.retryTimer = null;
        reconcile = false;
        boundaries(s);
        return true;
      }
      reconcile = false;
      start(expected);
      return true;
    },
    failure(stamp) {
      if (stamp?.serial !== serial) return;
      if (session) fallback(session);
      else {
        stop(true);
        reconcile = true;
      }
    },
    reset() {
      stop();
      view = null;
      reconcile = false;
    },
  };
}
