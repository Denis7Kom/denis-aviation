// TCS-HANGAR-10 to 12: doors that open, two aircraft in one scale and the skin of the 737 nose.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { functionSource } = require('./helpers/application.cjs');
(async () => {
  const geometry = await import('../src/aircraft/geometry.js');
  const { airframe, buildPlane, comparisonLayout, fuselageSection, smoothStep } = geometry;
  const { fleet } = await import('../src/data/aircraft.js');
  const context = { Math, D: Math.PI / 180, fanAngle: 0, gearPosition: 1, flapPosition: 0 };
  vm.createContext(Object.assign(context, { smoothStep, doorPosition: 0 }));
  vm.runInContext(functionSource('articulatedPoint'), context);
  const move = (p, part, a, open) => {
    context.doorPosition = open;
    return context.articulatedPoint(p, part, a);
  };

  for (const a of fleet) {
    const spec = airframe(a),
      doors = buildPlane(a).filter((face) => face.part?.kind === 'door'),
      ways = new Set(doors.map(({ part }) => `${part.sign} ${part.pivot[1]} ${part.move}`)),
      moves = new Set(doors.map(({ part }) => part.move));
    assert(ways.size >= 3, `${a.code}: passenger doors on both sides and cargo doors`);
    assert(moves.has('slide') && moves.has(a.code.startsWith('B73') ? 'inward' : 'upward'), a.code);
    assert.equal(moves.has('stairs'), a.code === 'CRJ7', `${a.code}: only the CRJ700 has stairs`);
    assert(
      doors.every(({ part }) => ['slide', 'stairs'].includes(part.move) || part.sign < 0),
      `${a.code}: cargo doors on the right`,
    );
    // The leaf takes the paint of the hull with it, and small exits have no leaf.
    assert(
      doors.some(({ part }) => part.marking === 'exit'),
      `${a.code}: the glass moves with the door`,
    );
    for (const i of spec.exits || [])
      assert(
        doors.every((face) =>
          face.p.every((q) => Math.abs(q[2] + a.len / 2 - spec.doors[i]) > 0.38),
        ),
        `${a.code}: exit ${i} stays shut`,
      );
    for (const { p, part } of doors)
      for (const q of p) {
        move(q, part, a, 0).forEach((v, i) =>
          assert(Math.abs(v - q[i]) < 1e-9, 'a shut door fits'),
        );
        const open = move(q, part, a, 1);
        if (part.move === 'slide') {
          assert(Math.abs(open[0]) > Math.abs(q[0]) + 0.3, `${a.code}: the leaf is outside`);
          assert(open[2] < q[2] - 0.8, `${a.code}: the leaf has cleared the doorway`);
        }
        if (part.move === 'inward')
          assert(Math.abs(open[0]) <= Math.abs(part.pivot[0]) + 0.2, `${a.code}: opens inward`);
        if (part.move === 'stairs')
          assert(open[1] > spec.ground, 'the stairs end above the ground');
      }
    assert(
      buildPlane(a, true).some((face) => face.part?.kind === 'door'),
      `${a.code}: the wireframe has doors too`,
    );
  }
  const renderer = readFileSync('aircraft-renderer.js', 'utf8');
  assert.equal(renderer.match(/'door',/g).length, 3, 'every way of drawing moves the doors');

  // Two aircraft: one scale, no overlap, the larger of two ways to divide the stage.
  for (const [width, height] of [
    [1440, 567],
    [768, 480],
    [375, 280],
    [375, 427],
  ])
    for (const sizes of [
      [
        [58.8, 17],
        [63.7, 17],
      ],
      [
        [31, 7],
        [73.9, 18],
      ],
      [
        [60, 60],
        [64, 64],
      ],
    ]) {
      const { stacked, scale, centres } = comparisonLayout({ width, height, sizes });
      const boxes = centres.map(([x, y], i) => {
        const [w, h] = sizes[i].map((v) => v * scale);
        return [x * width - w / 2, x * width + w / 2, y * height - h / 2, y * height + h / 2];
      });
      for (const [left, right, top, bottom] of boxes)
        assert(left >= 0 && right <= width && top >= 0 && bottom <= height, 'whole on the stage');
      assert(stacked ? boxes[0][3] < boxes[1][2] : boxes[0][1] < boxes[1][0], 'beside each other');
    }
  const page = readFileSync('src/pages/fleet.html', 'utf8');
  assert.match(page, /<label class="aircraft-select"[\s\S]*?<select id="compare-with"/);
  assert.match(page, /<table class="comparison" id="comparison" hidden>\s*<caption/);

  // Below the windscreen and behind the cockpit the skin of the 737 bends without folds.
  const boeing = fleet.find(({ code }) => code === 'B738'),
    step = 0.05;
  let fold = 0;
  for (let angle = 0.3; angle < 0.6; angle += 0.02)
    for (let d = 1.2; d < 5; d += step) {
      const [before, here, after] = [-step, 0, step].map(
        (e) => fuselageSection(boeing, d + e - boeing.len / 2, angle)[0],
      );
      fold = Math.max(fold, Math.abs(before - 2 * here + after));
    }
  // The skin before this change bent by 0.057 m here.
  assert(fold < 0.04, `a fold of ${fold.toFixed(4)} m in the nose of the 737`);
  console.log('PASS: doors, comparison and the nose of the 737, largest bend', fold.toFixed(4));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
