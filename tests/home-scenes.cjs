const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { build } = require('esbuild');

// DA-FR-259 to 262 / TCS-HOME-04, 05: the board shows the next five flights, the scenes are drawn
// at build time and stand still without scroll-driven animation.
const home = readFileSync('index.html', 'utf8');
const css = readFileSync('home.css', 'utf8');
const place = (needle) => {
  assert.ok(home.includes(needle), needle);
  return home.indexOf(needle);
};
assert.ok(place('id="live-flight"') < place('data-departures'));
assert.ok(place('data-departures') < place('class="trip"'));
assert.ok(place('class="trip"') < place('class="fleet-scale"'));
assert.ok(place('class="fleet-scale"') < place('class="tiers-path"'));
const steps = home.match(/<ol class="trip-steps">[\s\S]*?<\/ol>/)[0];
assert.equal(steps.match(/<li>/g).length, 4);
assert.equal(steps.match(/data-it="/g).length, 8, 'heading and text in three languages');
const drawn = home.match(/class="fleet-scale"[\s\S]*?<\/svg>/)[0];
assert.equal(drawn.match(/--order/g).length, 6, 'six aircraft');
const motion = css.indexOf('@media (prefers-reduced-motion: no-preference)');
assert.ok(motion > 0 && !/animation(-name)?:/.test(css.slice(0, motion)), 'still by default');
assert.ok(!css.includes('@property'));

(async () => {
  const { outputFiles } = await build({
    entryPoints: ['src/home/upcoming.js'],
    bundle: true,
    format: 'cjs',
    write: false,
  });
  const exported = { exports: {} };
  new Function('module', 'exports', outputFiles[0].text)(exported, exported.exports);
  const { upcoming } = exported.exports;
  const flight = (id, departsAt, status = 'planned') => ({ id, departsAt, status });
  const list = [9, 3, 7, 5, 4, 8, 1].map((hour) => flight(`f${hour}`, hour));
  assert.deepEqual(
    upcoming([...list, flight('done', 6, 'completed')], 2).map(({ id }) => id),
    ['f3', 'f4', 'f5', 'f7', 'f8'],
  );
  console.log('PASS: board of five next flights and still scenes of the home page');
})();
