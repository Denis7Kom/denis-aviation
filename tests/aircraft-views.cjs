const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// TCS-HANGAR-01 and 02: DA-FR-306, 307.
(async () => {
  const { aircraftView, aircraftViews, buildPlane } = await import('../src/aircraft/geometry.js');
  const { fleet } = await import('../src/data/aircraft.js');
  // The same projection as in the hangar, for a stage of 94 by 51 metres at zoom 1.
  const project = (point, { angle, pitch, focus, zoom }) => {
    const [x, y, z] = point.map((v, i) => v - focus[i]);
    const across = x * Math.cos(angle) + z * Math.sin(angle);
    const away = -x * Math.sin(angle) + z * Math.cos(angle);
    const depth = away * Math.cos(pitch) - y * Math.sin(pitch);
    const size = (zoom * 155) / (155 + depth);
    return [across * size, (y * Math.cos(pitch) + away * Math.sin(pitch)) * size, depth];
  };
  for (const aircraft of fleet) {
    const faces = buildPlane(aircraft);
    const points = faces.flatMap(({ p }) => p);
    for (const name of Object.keys(aircraftViews)) {
      const view = aircraftView(name, faces);
      const label = `${aircraft.code} ${name}`;
      for (const point of points) {
        const [x, y] = project(point, view);
        assert(Math.abs(x) <= 47 && Math.abs(y) <= 24, `${label} is on the stage whole`);
      }
      const nose = project([0, 0, -aircraft.len / 2], view);
      const tail = project([0, 0, aircraft.len / 2], view);
      if (name === 'front') {
        assert(nose[2] < tail[2], `${label}: the nose is nearer`);
        assert(Math.abs(nose[0] - tail[0]) < 1e-6, `${label}: looks straight along the body`);
      } else {
        assert(nose[0] < 0 && tail[0] > 0, `${label}: the nose points left`);
        assert(Math.abs(nose[1] - tail[1]) < 1e-6, `${label}: the body is level`);
      }
    }
    const top = aircraftView('top', faces);
    assert(
      project([0, 10, 0], top)[2] < project([0, 0, 0], top)[2],
      `${aircraft.code}: the top view looks from above`,
    );
  }

  const page = readFileSync('src/pages/fleet.html', 'utf8');
  for (const name of Object.keys(aircraftViews))
    assert.match(page, new RegExp(`<button data-detail="${name}" aria-pressed="false">`));

  const references = readFileSync('docs/FLEET.md', 'utf8').split('## References of the models')[1];
  assert(references, 'FLEET.md names the references');
  for (const { code } of fleet)
    assert.match(references, new RegExp(`^\\| ${code} `, 'm'), `${code} has a reference`);
  console.log('PASS: fixed views show every aircraft whole and every model has a reference');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
