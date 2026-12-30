// TCS-HANGAR-07 to 09: the choice of the hangar, the paint of real aircraft and the place of the wing.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const page = readFileSync('src/pages/fleet.html', 'utf8');
(async () => {
  const { buildPlane, fuselageSection } = await import('../src/aircraft/geometry.js');
  const { letterMarks, liveryMarks } = await import('../src/aircraft/livery-marks.js');
  const { fleet, hangarIndex } = await import('../src/data/aircraft.js');

  // The flight log refers to models by number: old numbers stay, new ones are appended.
  assert.deepEqual(
    fleet.map(({ code }) => code),
    ['B77W', 'A339', 'A333', 'A35K', 'B737', 'A321', 'A332', 'B738', 'E190', 'CRJ7'],
  );
  const shown = [
    ...page.matchAll(/data-aircraft="(\d+)"[\s\S]*?<span>(\d+)<\/span>[\s\S]*?\/ (\w+)</g),
  ];
  assert.deepEqual(
    shown.map(([, index]) => Number(index)).sort(),
    fleet.flatMap(({ next }, index) => (next ? [] : [index])),
    'every model of the hangar has a button, a replaced one has none',
  );
  shown.forEach(([, index, number, code], place) => {
    assert.equal(code, fleet[index].code);
    assert.equal(number, `0${place + 1}`, 'numbers follow the order on the page');
  });
  for (const [asked, opened] of [
    [0, 0],
    [2, 6],
    [4, 7],
    [9, 9],
    [10, 0],
    [NaN, 0],
  ])
    assert.equal(hangarIndex(asked), opened, `choice ${asked}`);

  for (const [name, [width, height, runs]] of Object.entries({ ...liveryMarks, ...letterMarks }))
    for (const run of runs.split(';')) {
      const steps = run.split(',').map((step) => step.split(' ').map(Number));
      assert(steps.length > 1, `${name}: a run has two edges or more`);
      let edge = [0, 0, 0];
      steps.forEach((step, i) => {
        edge = edge.map((v, k) => v + step[k]);
        assert(i === 0 || step[0] > 0, `${name}: bands go down`);
        assert(edge[0] >= 0 && edge[0] <= height, `${name}: ${edge}`);
        assert(edge[1] >= 0 && edge[1] <= edge[2] && edge[2] <= width, `${name}: ${edge}`);
      });
    }

  const area = ({ p: [a, b, c] }) => {
    const [u, v] = [b, c].map((q) => q.map((x, i) => x - a[i]));
    return Math.hypot(
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    );
  };
  const faces = Object.fromEntries(fleet.map((a) => [a.code, buildPlane(a)]));
  for (const [code, colours] of Object.entries({
    A339: ['0,146,90', '24,28,30'],
    A35K: ['242,244,246'],
    A332: ['192,43,50', '26,66,126'],
    B738: ['70,150,44', '206,35,48'],
    E190: ['0,104,64', '205,32,44'],
    CRJ7: ['20,45,98', '200,32,52'],
  })) {
    const a = fleet.find((item) => item.code === code);
    const paint = faces[code].filter((face) => face.part?.kind === 'paint');
    for (const side of [-1, 1])
      for (const colour of colours)
        assert(
          faces[code].some(
            (face) =>
              face.color.join(',') === colour &&
              Math.sign(face.p.reduce((s, q) => s + q[0], 0)) === side,
          ),
          `${code}: ${colour} on side ${side}`,
        );
    assert(paint.length && !buildPlane(a, true).some((face) => face.part?.kind === 'paint'), code);
    // Paint of the hull never sinks into the skin and never floats over it. The skin is made of flat
    // panels, so the middle of one lies some millimetres inside the ideal curve.
    for (const face of paint) {
      const middle = face.p[0].map((_, i) => face.p.reduce((s, q) => s + q[i], 0) / face.p.length);
      const { radius, center, vertical } = fuselageSection(a, middle[2]);
      const gap = Math.hypot(middle[0], (middle[1] - center) / vertical) - radius;
      // The fin and the cowlings have a skin of their own.
      const beside = Math.abs(middle[0]) > radius * 0.6 && gap < 0.3;
      if (a.code.startsWith('B73') || !beside || area(face) < 1e-4) continue;
      assert(gap > -0.012 && gap < 0.06, `${code}: paint ${gap.toFixed(4)} m from the skin`);
    }
  }

  for (const a of fleet) {
    const cargo = faces[a.code].filter((face) => face.part?.marking === 'cargo');
    assert(
      cargo.length && cargo.every((face) => face.part.sign < 0),
      `${a.code}: right-hand cargo doors`,
    );
  }

  // Distance between the wheels of the nose and the main gear, in metres.
  const wheelbase = (code) => {
    const middle = (kind) => {
      const z = faces[code]
        .filter((f) => f.part?.kind === kind)
        .flatMap((f) => f.p.map((q) => q[2]));
      return (Math.min(...z) + Math.max(...z)) / 2;
    };
    return middle('mainGear') - middle('noseGear');
  };
  assert(Math.abs(wheelbase('B77W') - 31.2) < 0.8, `B777-300ER: ${wheelbase('B77W')}`);
  assert(wheelbase('A332') < wheelbase('A339') - 2.5, 'the A330-200 is shorter ahead of the wing');
  console.log(
    'PASS: hangar choice, letters, paint of real aircraft and wheelbase',
    wheelbase('B77W').toFixed(2),
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
