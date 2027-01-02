const assert = require('node:assert/strict');

(async () => {
  const { createCabinEvents, MATCH_WINDOW } = await import('../src/booking/cabin-events.js');
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const flight = crypto.randomUUID(),
    epoch = crypto.randomUUID(),
    globalRevision = crypto.randomUUID(),
    cabinEpoch = crypto.randomUUID(),
    token = crypto.randomUUID();
  const layout = resolveCabinLayout('A321');
  const now = Date.now(),
    expiresAt = now + 4 * 3600000;
  const itinerary = {
    id: flight,
    scheduled: true,
    aircraft: 'A321',
    family: layout.family,
    version: layout.version,
    departure: 'LIRN',
    arrival: 'EGLL',
    departsAt: expiresAt,
  };
  const base = {
    itinerary,
    taken: [],
    passengers: {},
    events: {
      schema: 1,
      mode: 'scheduled',
      epoch,
      globalRevision,
      token,
      cabinEpoch,
      revision: 1,
      expiresAt,
    },
  };
  const global = (revision = globalRevision, ready = true) => ({
    schema: 1,
    epoch,
    revision,
    ready,
  });
  const cabin = (data = base) => ({
    schema: 1,
    rollout: epoch,
    token: data.events.token,
    aircraft: data.itinerary.aircraft,
    family: data.itinerary.family,
    layoutVersion: data.itinerary.version,
    generation: '',
    cabinEpoch: data.events.cabinEpoch,
    revision: data.events.revision,
    ready: true,
    occupied: data.taken,
    expiresAt: { toMillis: () => data.events.expiresAt },
  });
  const snap = (value, fromCache = false, hasPendingWrites = false) => ({
    exists: () => value !== null,
    data: () => value,
    metadata: { fromCache, hasPendingWrites },
  });
  const paths = {
    global: 'bookingPublicState/current',
    cabin: 'bookingPublicCabins/' + flight,
    live: 'liveFlight/current',
  };
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  function fixture({ date = now, home = false, expiry = expiresAt } = {}) {
    let clock = date,
      sequence = 0;
    const timers = new Map(),
      listeners = new Map(),
      calls = [],
      invalid = [],
      stopped = [];
    const pending = [];
    const manager = createCabinEvents({
      subscribe: async (path, next, error) => {
        const installed = { next, error };
        listeners.set(path, installed);
        return () => {
          if (listeners.get(path) === installed) listeners.delete(path);
          stopped.push(path);
        };
      },
      refresh: (mode) => {
        calls.push(mode);
        if (mode === 'event') return new Promise((resolve) => pending.push(resolve));
      },
      invalidate: (value) => invalid.push(value),
      now: () => clock,
      setTimer(fn, delay) {
        const key = ++sequence;
        timers.set(key, { at: clock + delay, fn });
        return key;
      },
      clearTimer: (key) => timers.delete(key),
    });
    let view = {
      key: 'view-a',
      active: true,
      sdkReady: true,
      scheduled: true,
      id: flight,
      expiresAt: expiry,
      home,
    };
    const sync = (changes = {}) => {
      view = { ...view, ...changes };
      return manager.sync(view);
    };
    async function advance(ms) {
      const end = clock + ms;
      while (true) {
        const next = [...timers]
          .filter(([, v]) => v.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [key, entry] = next;
        timers.delete(key);
        clock = entry.at;
        entry.fn();
        await flush();
      }
      clock = end;
    }
    const emit = (path, value, fromCache = false, pending = false) =>
      listeners.get(path)?.next(snap(value, fromCache, pending));
    const accept = (data, mode = 'probe') => {
      const stamp = manager.begin(mode);
      assert.ok(stamp);
      const result = manager.accept(data, stamp);
      manager.release(stamp);
      if (mode === 'event') pending.shift()?.();
      return result;
    };
    return { manager, listeners, calls, invalid, stopped, sync, advance, emit, accept };
  }
  const f = fixture();
  f.sync();
  assert.equal(f.accept(base), true);
  await flush();
  assert.deepEqual([...f.listeners.keys()].sort(), [paths.global, paths.cabin].sort());
  f.emit(paths.global, global(), true);
  f.emit(paths.cabin, cabin(), true);
  await f.advance(1000);
  assert.equal(f.calls.length, 0);
  f.emit(paths.global, global());
  f.emit(paths.cabin, cabin());
  assert.equal(f.manager.owns(), true);
  await f.advance(20000);
  assert.deepEqual(f.calls, [], 'no healthy idle API refresh');
  // New occupied seat immediately anonymizes; a cache-stale HTTP response cannot restore names.
  const newer = {
    ...base,
    taken: ['12A'],
    events: { ...base.events, token: crypto.randomUUID(), revision: 2 },
  };
  f.emit(paths.cabin, cabin(newer));
  assert.deepEqual(f.invalid.at(-1), { occupancy: ['12A'], layoutChanged: false });
  assert.equal(f.manager.blocked(), true);
  await f.advance(100);
  assert.deepEqual(f.calls, ['event']);
  assert.equal(f.accept(base, 'event'), false);
  await f.advance(3099);
  assert.equal(f.calls.length, 1);
  await f.advance(1);
  assert.deepEqual(f.calls, ['event', 'event']);
  assert.equal(f.accept(newer, 'event'), true);
  assert.equal(f.manager.blocked(), false);
  await f.advance(20000);
  assert.equal(f.calls.length, 2);
  // Global privacy/price token invalidates all previously displayed names even without seat change.
  const changed = { ...newer, events: { ...newer.events, globalRevision: crypto.randomUUID() } };
  f.emit(paths.global, global(changed.events.globalRevision));
  assert.deepEqual(f.invalid.at(-1).occupancy, ['12A']);
  await f.advance(100);
  assert.equal(f.accept(changed, 'event'), true);
  // Stale regressing revision must never overwrite a later seat.
  f.emit(paths.cabin, cabin(base));
  assert.equal(f.manager.owns(), false);
  assert.equal(f.listeners.size, 0);
  await f.advance(0);
  assert.equal(f.calls.at(-1), 'fallback');
  const stale = fixture();
  stale.sync();
  assert.equal(stale.accept(base), true);
  await flush();
  stale.emit(paths.global, global());
  stale.emit(paths.cabin, cabin());
  const pending = stale.manager.begin('event');
  stale.sync({ active: false });
  assert.equal(pending.signal.aborted, true);
  assert.equal(stale.manager.accept(base, pending), false);
  assert.equal(stale.listeners.size, 0);
  await stale.advance(30000);
  assert.equal(stale.calls.length, 0);
  stale.sync({ active: true });
  await stale.advance(0);
  assert.equal(stale.calls.at(-1), 'probe');
  // Initial race: the listener may already be newer than the opening response.
  const race = fixture();
  race.sync();
  race.accept(base);
  await flush();
  race.emit(paths.global, global());
  race.emit(paths.cabin, cabin(newer));
  assert.deepEqual(race.invalid.at(-1).occupancy, ['12A']);
  await race.advance(100);
  assert.deepEqual(race.calls, ['event']);
  race.accept(newer, 'event');
  race.emit(paths.global, global(), true);
  assert.equal(
    race.manager.owns(),
    false,
    'cache/offline transition detaches established listeners',
  );
  // Near standalone uses a third live guard. Heartbeat-only events are not API work.
  const nearData = {
    ...base,
    itinerary: { ...itinerary, departsAt: now + MATCH_WINDOW - 1000 },
    events: { ...base.events, expiresAt: now + MATCH_WINDOW - 1000 },
  };
  const n = fixture({ expiry: nearData.events.expiresAt });
  n.sync();
  n.accept(nearData);
  await flush();
  assert.equal(n.listeners.size, 3);
  n.emit(paths.live, null);
  n.emit(paths.global, global());
  n.emit(paths.cabin, cabin(nearData));
  const other = crypto.randomUUID();
  for (let i = 0; i < 8; i++)
    n.emit(paths.live, {
      id: other,
      status: 'active',
      departure: 'KJFK',
      arrival: 'KLAX',
      blockOffAt: now,
      telemetryTime: now + i * 10000,
    });
  await n.advance(20000);
  assert.deepEqual(n.calls, []);
  n.emit(paths.live, {
    id: other,
    status: 'active',
    departure: 'LIRN',
    arrival: 'EGLL',
    blockOffAt: now,
  });
  assert.equal(n.manager.owns(), false);
  await n.advance(0);
  assert.deepEqual(n.calls, ['fallback']);
  const home = fixture({ home: true, expiry: nearData.events.expiresAt });
  home.sync();
  await home.advance(20000);
  assert.equal(home.manager.canProbe(), false);
  assert.equal(home.listeners.size, 0);
  assert.deepEqual(home.calls, []);
  const legacy = fixture();
  legacy.sync();
  assert.equal(legacy.accept({ ...base, events: undefined }), true);
  await legacy.advance(15000);
  assert.equal(legacy.manager.owns(), false);
  assert.equal(legacy.manager.canProbe(), false);
  await legacy.advance(105000);
  assert.equal(legacy.manager.canProbe(), true, 'bounded slow recovery only after 2 minutes');
  const bad = fixture();
  bad.sync();
  bad.accept(base);
  await flush();
  bad.emit(paths.global, global());
  bad.emit(paths.cabin, { ...cabin(), occupied: ['12A'] });
  assert.equal(bad.manager.owns(), false, 'same token with different occupancy is invalid');
  const expired = fixture({ expiry: now + 2000 });
  const short = {
    ...base,
    itinerary: { ...itinerary, departsAt: now + 2000 },
    events: { ...base.events, expiresAt: now + 2000 },
  };
  expired.sync();
  expired.accept(short);
  await flush();
  expired.emit(paths.live, null);
  expired.emit(paths.global, global());
  expired.emit(paths.cabin, cabin(short));
  await expired.advance(2001);
  assert.equal(expired.manager.owns(), false);
  assert.equal(expired.listeners.size, 0);
  console.log(
    'PASS: verified cabin events, initial race, no idle refresh, stale cache retry, privacy invalidation, near-live guard, expiry and lifecycle fallback',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
