const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

// TCS-SPEED-05 (#478): the light view is turned on by the pace of the page alone.
const shell = readFileSync('page-shell.js', 'utf8');
const from = shell.indexOf("  const lightKey = 'dk-aviation-light';");
const to = shell.indexOf('  window.DKAviation = {');
assert.ok(from > 0 && to > from);

function open({ saved, motion = true, late = false } = {}) {
  const classes = new Set();
  const store = new Map(saved ? [['dk-aviation-light', saved]] : []);
  const state = { now: 0, next: null, events: 0, starts: {} };
  const context = vm.createContext({
    motion,
    motionKey: 'dk-aviation-motion',
    URL,
    location: { href: 'https://example.test/denis-aviation/' },
    localStorage: { getItem: () => null },
    matchMedia: () => ({ matches: false }),
    performance: {
      getEntriesByName: () => (late ? [{}] : []),
      getEntriesByType: () => [{ type: 'navigate' }],
    },
    root: {
      classList: {
        contains: (name) => classes.has(name),
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
      },
    },
    sessionStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
    },
    document: {
      dispatchEvent: () => state.events++,
      referrer: '',
      body: { dataset: { siteRoot: './' } },
    },
    CustomEvent: class {},
    requestAnimationFrame: (work) => (state.next = work),
    setTimeout: (work, _, series) => work(series),
    window: { addEventListener: (name, work) => (state.starts[name] = work) },
  });
  vm.runInContext(shell.slice(from, to), context);
  return {
    light: () => classes.has('light'),
    arc: () => classes.has('arc-entry'),
    arcVisible: () => classes.has('arc-visible'),
    ...{ store, state },
    start: (name) => state.starts[name](),
    // Frames until the page stops looking.
    run(gaps) {
      for (const gap of gaps) {
        if (!state.next) return;
        const work = state.next;
        state.next = null;
        work((state.now += gap));
      }
    },
  };
}
const frames = (gap, ms) => Array(Math.ceil(ms / gap)).fill(gap);

const quick = open();
quick.start('load');
quick.run(frames(16.7, 6000));
assert.deepEqual([quick.light(), quick.state.next], [false, null], 'a quick page stops looking');
quick.start('scroll');
quick.run(frames(16.7, 2000));
assert.equal(quick.light(), false);

const slow = open();
slow.start('load');
slow.run(frames(40, 3000));
assert.deepEqual([slow.light(), slow.store.get('dk-aviation-light')], [true, 'on']);
assert.equal(slow.state.events, 1);
assert.equal(slow.state.next, null, 'nothing is measured any more');
assert.equal(slow.arc(), false, 'stop the expensive original reveal when light view activates');
const slowLate = open({ late: true });
slowLate.start('load');
slowLate.run(frames(40, 3000));
assert.equal(slowLate.light(), true);
assert.equal(
  slowLate.arcVisible(),
  true,
  'transform-only late signature can finish despite automatic light view',
);

// Long tasks of the loading and a hidden tab are not the pace of the page.
const loading = open();
loading.start('load');
loading.run([16, 300, 16, 16, 900, ...frames(16, 300), 200, 16, 60_000, ...frames(16, 3000)]);
assert.equal(loading.light(), false);

// One slow series is not enough; slowness that comes with a scroll counts too.
const once = open();
once.start('load');
once.run([...frames(40, 640), ...frames(16, 4000)]);
assert.equal(once.light(), false);
once.start('scroll');
once.run(frames(50, 2000));
assert.equal(once.light(), true);

// The next page of the tab begins light; without motion nothing is measured.
const savedLight = open({ saved: 'on' });
assert.equal(savedLight.light(), true);
assert.equal(savedLight.arcVisible(), true, 'automatic light view is not a manual motion opt-out');
const still = open({ motion: false });
still.start('load');
assert.equal(still.state.next, null);

// What the light view does: solid panes, a still sky, fewer and smaller pictures.
const glass = readFileSync('glass.css', 'utf8');
const rules = glass.slice(glass.indexOf(':root.light'));
for (const name of ['blur', 'thick', 'strip']) assert.ok(rules.includes(`--glass-${name}: none`));
assert.match(readFileSync('home-sky.js', 'utf8'), /motion && !window\.DKAviation\.light/);
const main = readFileSync('src/main.js', 'utf8');
assert.match(main, /DKAviation\.light \? 1\.25 : 1\.75/);
assert.match(main, /DKAviation\.light \? 60 : 30/);
// The strip of the hangar moves without a new layout.
const scan = readFileSync('style.css', 'utf8').match(/@keyframes scan \{[\s\S]*?\n\}/)[0];
assert.match(scan, /transform/);
assert.doesNotMatch(scan, /top:/);
console.log('PASS: a slow page turns to the light view, a quick page stays as it is');
