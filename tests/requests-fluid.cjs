const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

class Surface extends EventTarget {
  constructor() {
    super();
    this.dataset = {};
    this.hidden = true;
  }
  setAttribute(name, value) {
    this[name] = value;
  }
  remove() {
    this.removed = true;
  }
}
const event = (name, data = {}) => Object.assign(new Event(name), data);

async function main() {
  const { mountRequestsFluid } = await import('../src/motion/requests-fluid.ts');
  const { fluidQuality } = await import('../src/motion/fluid.ts');
  function fixture({
    desktop = true,
    reduced = false,
    motion = true,
    light = false,
    unavailable = false,
    page = 'requests',
  } = {}) {
    const doc = new EventTarget(),
      win = new EventTarget();
    const desktopMedia = Object.assign(new EventTarget(), { matches: desktop });
    const accessMedia = Object.assign(new EventTarget(), { matches: reduced });
    const classes = new Set(light ? ['light'] : []);
    const surfaces = [],
      engines = [],
      frames = new Map();
    const stats = { attempts: 0, steps: 0, clears: 0, disposals: 0 };
    let now = 0,
      id = 0;
    doc.body = {
      dataset: { page },
      prepend(node) {
        surfaces.push(node);
      },
    };
    doc.documentElement = { classList: { contains: (name) => classes.has(name) } };
    doc.hidden = false;
    doc.createElement = () => new Surface();
    win.innerWidth = 1440;
    win.innerHeight = 900;
    win.DKAviation = { motion };
    Object.assign(globalThis, {
      document: doc,
      window: win,
      matchMedia: (q) => (q.includes('min-width') ? desktopMedia : accessMedia),
      requestAnimationFrame: (fn) => {
        frames.set(++id, fn);
        return id;
      },
      cancelAnimationFrame: (n) => frames.delete(n),
      performance: { now: () => now },
    });
    const close = mountRequestsFluid((node, w, h, quality) => {
      stats.attempts++;
      if (unavailable) throw Error('no WebGL');
      assert.equal(node['aria-hidden'], 'true');
      assert.deepEqual([w, h], [1440, 900]);
      engines.push(quality);
      return {
        step(dt, impulses, fade) {
          stats.steps++;
          assert(dt > 0 && dt <= 0.033);
          assert(impulses.length <= 8);
          assert(fade >= 0 && fade <= 1);
        },
        clear() {
          stats.clears++;
        },
        dispose() {
          stats.disposals++;
        },
      };
    });
    return {
      doc,
      win,
      desktopMedia,
      accessMedia,
      classes,
      surfaces,
      engines,
      frames,
      stats,
      close,
      move(x, y, pointerType = 'mouse') {
        win.dispatchEvent(event('pointermove', { clientX: x, clientY: y, pointerType }));
      },
      wake() {
        this.move(100, 100);
        this.move(110, 110);
      },
      frame(ms = 17) {
        now += ms;
        const batch = [...frames.values()];
        frames.clear();
        batch.forEach((fn) => fn(now));
      },
    };
  }
  for (const opts of [
    { desktop: false },
    { reduced: true },
    { motion: false },
    { light: true },
    { page: 'admin' },
  ]) {
    const f = fixture(opts);
    f.wake();
    assert.equal(f.stats.attempts, 0);
    assert.equal(f.frames.size, 0);
    f.close?.();
  }
  const f = fixture();
  f.move(100, 100, 'touch');
  f.move(120, 120, 'touch');
  assert.equal(f.stats.attempts, 0);
  f.wake();
  assert.equal(f.stats.attempts, 1);
  assert.equal(f.frames.size, 1);
  for (let i = 0; i < 60; i++) f.move(130 + i, 130);
  f.frame();
  assert.equal(f.stats.steps, 1);
  assert.equal(f.surfaces[0].hidden, false);
  assert.equal(f.engines[0], fluidQuality[1], 'startup uses medium instead of maximum tier');
  for (let i = 0; i < 60; i++) {
    f.move(200 + i, 160);
    f.frame();
  }
  assert.equal(f.stats.steps, 31, '60Hz RAF produces 30Hz solver steps without downgrading');
  assert.equal(f.stats.attempts, 1);
  for (let i = 0; i < 280; i++) f.frame();
  assert.equal(f.frames.size, 0, 'idle stops RAF');
  assert.equal(f.stats.clears, 1);
  assert.equal(f.surfaces[0].hidden, true);
  f.wake();
  f.frame();
  assert.equal(f.stats.attempts, 1, 'idle reuses one context');
  f.doc.hidden = true;
  f.doc.dispatchEvent(event('visibilitychange'));
  assert.equal(f.stats.disposals, 1);
  assert.equal(f.frames.size, 0);
  assert.equal(f.surfaces[0].removed, true);
  f.wake();
  assert.equal(f.stats.attempts, 1);
  f.doc.hidden = false;
  f.doc.dispatchEvent(event('visibilitychange'));
  f.wake();
  f.frame();
  assert.equal(f.stats.attempts, 2);
  f.win.dispatchEvent(event('pagehide', { persisted: true }));
  assert.equal(f.stats.disposals, 2);
  f.wake();
  assert.equal(f.stats.attempts, 2);
  f.win.dispatchEvent(event('pageshow', { persisted: true }));
  f.wake();
  assert.equal(f.stats.attempts, 3);
  f.win.dispatchEvent(event('resize'));
  assert.equal(f.stats.disposals, 3);
  f.wake();
  assert.equal(f.stats.attempts, 4);
  f.win.DKAviation.motion = false;
  f.doc.dispatchEvent(event('aviation:motion'));
  assert.equal(f.stats.disposals, 4);
  f.win.DKAviation.motion = true;
  f.wake();
  assert.equal(f.stats.attempts, 5);
  f.accessMedia.matches = true;
  f.accessMedia.dispatchEvent(event('change'));
  assert.equal(f.stats.disposals, 5);
  f.close();
  assert.equal(f.frames.size, 0);
  for (const ms of [8.33, 16.67, 33.33, 40]) {
    const cadence = fixture();
    cadence.wake();
    for (let i = 0; i < Math.ceil(2000 / ms); i++) {
      cadence.move(150 + i, 100);
      cadence.frame(ms);
    }
    assert(
      cadence.stats.steps >= 48 && cadence.stats.steps <= 62,
      `${ms}ms cadence: ${cadence.stats.steps}`,
    );
    assert.equal(cadence.stats.attempts, 1, 'normal capped cadence is not slow');
    cadence.close();
  }
  const delayed = fixture();
  delayed.wake();
  delayed.frame();
  delayed.move(130, 120);
  delayed.frame(300);
  for (let i = 0; i < 80; i++) {
    delayed.move(200 + i, 150);
    delayed.frame();
  }
  assert.equal(delayed.stats.attempts, 1, 'one delayed frame is not sustained slowdown');
  assert.equal(delayed.stats.disposals, 0);
  delayed.close();
  const weak = fixture();
  weak.wake();
  assert.equal(weak.engines.at(-1), fluidQuality[1]);
  for (let i = 0; i < 7; i++) weak.frame(67);
  assert.equal(weak.frames.size, 1, 'do not downgrade before eight measured steps');
  weak.frame(67);
  assert.equal(weak.frames.size, 0, 'consistently slow medium tier downgrades early');
  weak.wake();
  assert.equal(weak.engines.at(-1), fluidQuality[0]);
  for (let i = 0; i < 29; i++) weak.frame(67);
  assert.equal(weak.frames.size, 1, 'lowest tier retains the original full sample window');
  weak.frame(67);
  assert.equal(weak.frames.size, 0);
  weak.wake();
  assert.equal(weak.stats.attempts, 2, 'lowest tier also slow: disable for visit');
  weak.close();
  const bad = fixture({ unavailable: true });
  bad.wake();
  bad.wake();
  assert.equal(bad.stats.attempts, 1);
  assert.equal(bad.frames.size, 0);
  assert.equal(bad.surfaces.length, 0);
  bad.close();
  const lost = fixture();
  lost.wake();
  lost.surfaces[0].dispatchEvent(event('webglcontextlost'));
  assert.equal(lost.stats.disposals, 1);
  lost.wake();
  assert.equal(lost.stats.attempts, 1);
  lost.close();
  const leave = fixture();
  leave.wake();
  leave.win.dispatchEvent(event('pagehide', { persisted: false }));
  leave.wake();
  assert.equal(leave.stats.attempts, 1);
  const html = readFileSync('requests.html', 'utf8');
  assert.match(html, /requests-fluid\.js\?v=1&r=[a-f0-9]+/);
  assert.doesNotMatch(readFileSync('admin/index.html', 'utf8'), /requests-fluid\.js/);
  const css = readFileSync('requests.css', 'utf8');
  assert.match(css, /\.requests-page > \.requests-fluid \{[^}]*pointer-events: none;/);
  console.log(
    'PASS: request-only fluid lifecycle, desktop/motion gates, idle, visibility, navigation, quality and fallback',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
