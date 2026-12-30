// TCS-HANGAR-15 to 17: noses, registrations, technical markings, antennas and the texture of the skin.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

(async () => {
  const { buildPlane } = await import('../src/aircraft/geometry.js');
  const { fleet } = await import('../src/data/aircraft.js');
  const span = (faces, axis) => {
    const all = faces.flatMap((face) => face.p.map((point) => point[axis]));
    return [Math.min(...all), Math.max(...all)];
  };
  for (const a of fleet) {
    const solid = buildPlane(a),
      nose = -a.len / 2;
    for (const face of solid)
      for (const point of face.p)
        assert(point.every(Number.isFinite), `${a.code}: every corner has a place`);

    // A registration of six characters or more on both sides; the retired models have none.
    const shown = !['A333', 'B737'].includes(a.code);
    for (const sign of [-1, 1]) {
      const marks = solid.filter(
        (face) => face.part?.marking === 'registration' && face.part.sign === sign,
      );
      assert.equal(marks.length > 40, shown, `${a.code}: registration on side ${sign}`);
      if (shown) {
        const [from, to] = span(marks, 2);
        assert(from - nose > a.len * 0.6, `${a.code}: the registration stands at the tail`);
        assert(to - from > 1 && to - from < 3.2, `${a.code}: size of the registration`);
      }
      assert(
        solid.some((face) => face.part?.marking === 'technical' && face.part.sign === sign),
        `${a.code}: technical markings on side ${sign}`,
      );
    }
    assert(
      !buildPlane(a, true).some((face) =>
        ['registration', 'technical'].includes(face.part?.marking),
      ),
      `${a.code}: no small markings in the wireframe`,
    );

    // The nose is closed and round: near the tip there are faces on every side of its middle.
    const tip = solid.filter((face) => face.p.every((point) => point[2] < nose + 0.05));
    assert(tip.length > 0, `${a.code}: the tip of the nose is closed`);
    const [left, right] = span(tip, 0);
    assert(left < -0.05 && right > 0.05, `${a.code}: the tip is round`);

    // The joints belong to the hull behind the radome and to the fin.
    const skin = solid.filter((face) => face.material > 0.04 && face.material < 0.09);
    assert(skin.length > 500, `${a.code}: skin with joints`);
    assert(span(skin, 2)[0] > nose + 0.4, `${a.code}: no joints on the radome`);
  }

  // The texture goes in the light view and without high precision.
  const renderer = readFileSync('aircraft-renderer.js', 'utf8');
  assert.match(renderer, /options\.plain \|\| !fine\s+\? 0/);
  assert.match(
    readFileSync('src/main.js', 'utf8'),
    /plain: Boolean\(window\.DKAviation\?\.light\)/,
  );
  console.log('PASS: noses, registrations, markings and skin of every aircraft');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
