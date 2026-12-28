const assert = require('node:assert/strict');
const { readFileSync, statSync } = require('node:fs');
const { gzipSync } = require('node:zlib');

// TCS-GLB-01 to 03: the Earth of the globes.
(async () => {
  const { subsolarPoint } = await import('../src/globe/sun.ts');
  // Declination and the equation of time of the almanac, in degrees; noon at Greenwich.
  for (const [day, latitude, longitude] of [
    ['2026-03-20', 0, 1.9],
    ['2026-06-21', 23.4, 0.5],
    ['2026-09-23', 0, -1.9],
    ['2026-12-21', -23.4, -0.5],
    ['2026-11-03', -15, -4.1],
  ]) {
    const point = subsolarPoint(Date.parse(day + 'T12:00:00Z'));
    assert(Math.abs(point.latitude - latitude) < 0.6, `${day}: latitude ${point.latitude}`);
    assert(Math.abs(point.longitude - longitude) < 0.6, `${day}: longitude ${point.longitude}`);
  }
  const evening = subsolarPoint(Date.parse('2026-12-28T18:00:00Z'));
  assert(Math.abs(evening.longitude + 90) < 1.5, 'at 18:00 UTC the noon is at 90° W');

  const bundle = readFileSync('globe-scene.js');
  assert(gzipSync(bundle).length < 150_000, 'the library stays small');
  assert(bundle.includes('Three.js Authors'), 'the notice of the licence is kept');
  assert(!readFileSync('flights/index.html', 'utf8').includes('globe-scene'), 'read on demand');
  assert(!readFileSync('sw.js', 'utf8').includes('globe-scene'), 'not read at the installation');
  const main = readFileSync('src/main.js', 'utf8');
  const [, version] = main.match(/globe-scene\.js\?v=(\d+)/);
  assert(statSync('globe-scene.js').isFile() && Number(version) > 0);
  assert.match(main, /connection\?\.saveData/);
  assert(readFileSync('vendor/LICENSES.md', 'utf8').includes('Three.js'));
  console.log('PASS: sun over the globe, library on demand and its licence');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
