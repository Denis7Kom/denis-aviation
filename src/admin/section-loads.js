// A section asks only for its actual dependencies. The booking Worker still checks every right.
const dependencies = {
  schedule: ['schedule', 'fleet'],
  briefing: ['schedule'],
  manifest: ['manifest'],
  checklist: ['checklist'],
  routes: ['fleet'],
  vote: ['vote'],
  gates: ['schedule'],
  'flight-data': ['flight-data'],
  discount: ['discount'],
  club: ['club'],
  fleet: ['fleet'],
  log: ['fleet', 'log'],
  economy: ['economy'],
  staff: ['staff'],
};
const renewable = new Set(['schedule', 'fleet', 'manifest', 'checklist']);
export function sectionSources(section, rights, refresh = false) {
  const allowed = {
    schedule: 'schedule',
    briefing: 'schedule',
    manifest: 'passengers',
    checklist: 'checklist',
    fleet: 'fleet',
    requests: 'requests',
    economy: 'economy',
  };
  if (rights && !rights.includes(allowed[section])) return [];
  let sources = dependencies[section] ?? [];
  if (section === 'requests') sources = [rights ? 'requests-list' : 'requests-count'];
  if (section === 'schedule' && !rights) sources = [...sources, 'requests-count'];
  return refresh ? sources.filter((source) => renewable.has(source)) : sources;
}

// One flight per source and session. Invalidating a pending result makes its guarded renderer stale.
export function createSectionLoads(now = Date.now, ttl = 60_000) {
  let entries = new Map();
  const entry = (key) => {
    if (!entries.has(key))
      entries.set(key, { stamp: null, loaded: false, pending: null, invalidated: false });
    return entries.get(key);
  };
  return {
    reset() {
      entries = new Map();
    },
    invalidate(...keys) {
      for (const key of keys) {
        const previous = entries.get(key);
        entries.set(key, {
          stamp: null,
          loaded: previous?.loaded ?? false,
          pending: null,
          invalidated: true,
        });
      }
    },
    mark(key) {
      entries.set(key, { stamp: now(), loaded: true, pending: null, invalidated: false });
    },
    ensure(key, run, age = ttl) {
      const state = entry(key);
      if (state.pending) return state.pending;
      if (state.stamp !== null && now() - state.stamp < age) return Promise.resolve(true);
      const current = () => entries.get(key) === state;
      const pending = Promise.resolve()
        .then(() => current() && run(current, state.loaded, state.invalidated))
        .then((ok) => {
          if (ok === true && current()) {
            state.stamp = now();
            state.loaded = true;
            state.invalidated = false;
            return true;
          }
          return false;
        })
        .catch(() => false)
        .finally(() => {
          if (current()) state.pending = null;
        });
      state.pending = pending;
      return pending;
    },
  };
}
