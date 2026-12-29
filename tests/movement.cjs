const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');

// TCS-MOV-01 to 04: movement of the blocks and its limits.
(async () => {
  const read = (file) => readFileSync(file, 'utf8');
  const { PHASES, isAirborne } = await import('../src/flight-lifecycle/phase.js');
  assert.deepEqual(PHASES.filter(isAirborne), [
    'takeoff',
    'climb',
    'cruise',
    'descent',
    'approach',
  ]);
  assert(!isAirborne(undefined), 'a card without a phase stands still');

  // Every animation of the movement layer is behind «Анимация» and reduced motion.
  const css = read('style.css');
  const layer = css.slice(css.indexOf('/* Movement that explains the blocks (#352'));
  const names = [...layer.matchAll(/@keyframes ([\w-]+)/g)].map(([, name]) => name);
  assert(names.length >= 6);
  // A registered property has one type on the whole site: the angle of the border once took the
  // name of the colour of the seats and turned them black (#364).
  const before = css.slice(0, css.indexOf(layer));
  for (const [, name] of css.matchAll(/@property (--[\w-]+)/g))
    assert(!new RegExp(name + '(?![\\w-])').test(before), name + ' is taken by another block');
  const quiet = layer.slice(0, layer.indexOf('@media (prefers-reduced-motion: no-preference)'));
  assert(!/\banimation(?:-name)?:/.test(quiet), 'no movement outside of the media query');
  for (const [, selector] of layer.matchAll(/\n\s+([^{}\n]+) \{\n\s+(?:[^{}]*\n\s+)?animation:/g))
    assert.match(selector, /^html:not\(\.motion-off\)/, selector);

  // The three latest flights of the home page lead to the same flight of the log.
  const home = read('index.html');
  const { flights } = await import('../src/data/flights.js');
  [0, 1, 2].forEach((index) => {
    const { from, to } = flights[index];
    assert(home.includes(`href="destinations/?route=${index}#logbook"`), 'link of flight ' + index);
    assert(home.includes(`${from} → ${to}`));
  });
  const lines = [...home.matchAll(/<path pathLength="1" d="([^"]+)"/g)];
  assert.equal(lines.length, 3);
  for (const [, d] of lines)
    for (const part of d.split('M').filter(Boolean)) {
      const xs = part.split('L').map((point) => Number(point.split(' ')[0]));
      xs.forEach((x, i) => assert(!i || Math.abs(x - xs[i - 1]) <= 180, 'no line across the map'));
    }

  // The library is the published one and is read on demand.
  const file = readFileSync('vendor/gsap/ScrollTrigger.min.js');
  const digest = createHash('sha256').update(file).digest('hex');
  assert(read('vendor/gsap/README.md').includes(digest), 'ScrollTrigger is unchanged');
  assert(!read('flights/index.html').includes('ScrollTrigger'));
  console.log('PASS: movement of the blocks, its switches, links and libraries');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
