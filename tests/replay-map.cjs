const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { gzipSync } = require('node:zlib');

// TCS-RPL-05: the track on the map of the replay and its library.
(async () => {
  const { bounds, course, flown, parts } = await import('../src/replay/route.ts');
  const { moment, readTrack } = await import('../src/replay/track.js');
  const made = (...points) =>
    readTrack({ start: 0, points: points.map((point) => point.join()).join(';') });
  const flight = made(
    [0, 0, 179000, 0, 10, 3],
    [60, 0, 179500, 0, 150, 4],
    [120, 0, -180000, 35000, 450, 6],
    [900, 0, -178000, 35000, 450, 6],
    [960, 0, -177000, 0, 0, 10],
  );
  const { known, gaps } = parts(flight);
  assert.deepEqual(
    known.map(({ first, way }) => [first, way.length]),
    [
      [0, 3],
      [3, 2],
    ],
  );
  const across = [
    [180, 0],
    [182, 0],
  ];
  assert.deepEqual(gaps, [across], 'the way goes on over the 180th meridian');
  assert.deepEqual(bounds(flight), [
    [179, 0],
    [183, 0],
  ]);
  const at = (seconds) => flown(flight, known, moment(flight, seconds));
  assert.deepEqual(at(30), [
    [
      [179, 0],
      [179.25, 0],
    ],
  ]);
  assert.equal(at(500).length, 1, 'a part without data is not flown');
  assert.deepEqual(at(500)[0].at(-1), [180, 0]);
  assert.equal(at(960).length, 2);
  assert(Math.abs(course(flight, moment(flight, 30)) - 90) < 1e-9);
  const north = made([0, 10000, 5000, 0, 1, 3], [60, 11000, 5000, 0, 1, 3]);
  assert.equal(course(north, moment(north, 0)), 0);
  assert.equal(course(made([0, 1, 1, 0, 0, 3]), { index: 0 }), null);

  const bundle = readFileSync('replay-map.js', 'utf8');
  assert(gzipSync(bundle).length < 310_000);
  assert(bundle.includes('3-Clause BSD'), 'the notice of the licence is kept');
  for (const page of ['account/index.html', 'admin/index.html', 'sw.js'])
    assert(
      !/replay-map|maplibre/.test(readFileSync(page, 'utf8')),
      page + ' does not read the map',
    );
  const { version } = JSON.parse(readFileSync('node_modules/maplibre-gl/package.json', 'utf8'));
  assert(
    bundle.includes('maplibre-gl-worker.js?v=' + version),
    'the worker is of the same version',
  );
  assert(
    readFileSync('vendor/maplibre-gl/LICENSES.txt', 'utf8').includes(`maplibre-gl ${version}`),
  );
  console.log('PASS: track on the map of the replay, library on demand and its licence');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
