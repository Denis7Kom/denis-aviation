const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// TCS-HANGAR-03 to 05: DA-FR-316 to 319. The dialog itself is checked in a browser.
(async () => {
  const geometry = await import('../src/aircraft/geometry.js');
  const { aircraftDetail, aircraftLightLayout, airframe, wingGeometry } = geometry;
  const { fleet } = await import('../src/data/aircraft.js');
  const D = Math.PI / 180;
  // The place of a point on a stage of 94 by 51 metres at zoom 1, as in the hangar.
  const project = (point, view) => {
    const [x, y, z] = point.map((v, i) => v - view.focus[i]);
    const ca = Math.cos(view.angle * D),
      sa = Math.sin(view.angle * D),
      cp = Math.cos(view.pitch),
      sp = Math.sin(view.pitch);
    const away = -x * sa + z * ca;
    const near = 155 / (155 + away * cp - y * sp);
    return [(x * ca + z * sa) * view.zoom * near, (y * cp + away * sp) * view.zoom * near];
  };
  for (const aircraft of fleet) {
    const spec = airframe(aircraft);
    const tip = wingGeometry(aircraft).stations.at(-1);
    const y = spec.engineY || -3.25;
    const parts = {
      cockpit: [
        [0, 0, -aircraft.len / 2],
        [0, aircraft.r, -aircraft.len / 2 + 2 * aircraft.r],
      ],
      wing: [[tip[0], tip[1], tip[2]]],
      engines: [-1, 1].flatMap((s) => [
        [spec.ex + s * spec.engine, y, spec.ez],
        [spec.ex, y + s * spec.engine, spec.ez],
      ]),
      gear: [-1, 1].map((s) => [s * spec.gearX, spec.ground, spec.gearZ]),
    };
    for (const [name, points] of Object.entries(parts)) {
      const view = aircraftDetail(name, aircraft);
      assert(view.zoom > 1.5, `${aircraft.code} ${name} is a close view`);
      for (const point of points) {
        const [across, up] = project(point, view);
        assert(
          Math.abs(across) < 47 && Math.abs(up) < 25.5,
          `${aircraft.code} ${name} is on the stage: ${across.toFixed(1)}, ${up.toFixed(1)}`,
        );
      }
    }
    // The nose is at negative z and y is up, so the left hand of the pilot is at positive x.
    const lamp = (id) => aircraftLightLayout(aircraft).find((l) => l.id === id);
    assert(lamp('nav-left').point[0] > 0 && lamp('nav-left').color === '#ff4358', 'red is left');
    assert(lamp('nav-right').point[0] < 0 && lamp('nav-right').color === '#57e58a', 'green right');
  }
  const page = readFileSync('fleet/index.html', 'utf8');
  assert.match(page, /id="hangar-large-open"[^>]*aria-haspopup="dialog"/);
  // DA-FR-355: one switch holds the two views and the full screen, whose sign has a name.
  const views = page.slice(page.indexOf('class="view-switch"'), page.indexOf('class="model-wrap"'));
  assert.equal(views.match(/<button/g).length, 3, 'three controls in one switch');
  assert.match(views, /id="hangar-large-open"[^>]*aria-label="Во весь экран"/);
  const dialog = page.match(/<dialog id="hangar-large"[\s\S]*?<\/dialog>/)[0];
  for (const place of ['prev', 'next', 'close', 'model', 'tools'])
    assert(dialog.includes(`data-large-${place}`), `the dialog has ${place}`);
  for (const word of ['data-en="CLOSE"', 'data-it="CHIUDI"', 'aria-labelledby'])
    assert(dialog.includes(word), word);
  assert.match(page, /<button data-detail="wing" aria-pressed="false">/);
  console.log('PASS: close views, navigation lights and the hangar over the whole screen');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
