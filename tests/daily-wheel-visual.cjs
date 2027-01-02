const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const { dailySectors, dailyRewards, dailyRotation } =
    await import('../src/data/skyclub-daily-spin.js');
  const { dailyWedgeGeometry, renderDailyWheel } = await import('../src/account/daily-wheel.js');
  const polar = ([x, y]) => {
    const units = (Math.atan2(x - 180, 180 - y) * 200) / (2 * Math.PI);
    return (units + 200) % 200;
  };
  const endpoints = [];
  for (const [i, sector] of dailySectors.entries()) {
    const g = dailyWedgeGeometry(sector);
    const match = /^M 180 180 L ([-\d.]+) ([-\d.]+) A 176 176 0 0 1 ([-\d.]+) ([-\d.]+) Z$/.exec(
      g.path,
    );
    assert.ok(match, 'single exact clockwise arc, no artificial subdivisions');
    const first = match.slice(1, 3).map(Number),
      last = match.slice(3, 5).map(Number);
    const distance = (actual, expected) =>
      Math.min(
        Math.abs(actual - expected),
        Math.abs(actual - expected + 200),
        Math.abs(actual - expected - 200),
      );
    assert.ok(distance(polar(first), sector.start % 200) < 0.000001);
    assert.ok(distance(polar(last), sector.end % 200) < 0.000001);
    assert.ok(distance(polar([g.x, g.y]), (sector.start + sector.end) / 2) < 0.000001);
    assert.ok(Math.abs(g.rotation + dailyRotation(i) - 360) < 0.000001);
    assert.equal(g.label, sector.sm !== 500);
    endpoints.push({ first, last });
  }
  assert.equal(endpoints.length, 24);
  for (let i = 0; i < endpoints.length; i++)
    assert.deepEqual(
      endpoints[i].last,
      endpoints[(i + 1) % endpoints.length].first,
      'no angular gap or overlap',
    );

  // Minimal DOM double verifies the generated vector tree, not hand-written CSS sectors.
  const element = (tag) => ({
    tag,
    attrs: {},
    children: [],
    setAttribute(name, value) {
      this.attrs[name] = String(value);
    },
    append(...children) {
      this.children.push(...children);
    },
    replaceChildren(...children) {
      this.children = children;
    },
  });
  const doc = global.document;
  global.document = {
    createElementNS(namespace, tag) {
      assert.equal(namespace, 'http://www.w3.org/2000/svg');
      return element(tag);
    },
  };
  try {
    const rotor = element('div');
    renderDailyWheel(rotor);
    const [svg] = rotor.children;
    assert.equal(svg.tag, 'svg');
    assert.equal(svg.attrs.viewBox, '0 0 360 360');
    assert.equal(svg.attrs['aria-hidden'], 'true');
    assert.equal(svg.attrs.focusable, 'false');
    const [defs, wedges, rim, labels] = svg.children;
    assert.equal(defs.children.length, 8);
    assert.equal(wedges.children.length, 24);
    assert.equal(labels.children.length, 23);
    assert.equal(rim.tag, 'circle');
    const idByReward = new Map(dailyRewards.map(({ sm }, i) => [sm, defs.children[i].attrs.id]));
    assert.equal(new Set(idByReward.values()).size, 8);
    for (const [i, wedge] of wedges.children.entries()) {
      assert.equal(wedge.attrs['data-daily-sector'], String(i));
      assert.equal(wedge.attrs['data-sm'], String(dailySectors[i].sm));
      assert.equal(wedge.attrs.fill, 'url(#' + idByReward.get(dailySectors[i].sm) + ')');
      assert.equal(wedge.attrs.d, dailyWedgeGeometry(dailySectors[i]).path);
    }
    for (const label of labels.children) {
      const index = Number(label.attrs['data-daily-label']);
      assert.equal(label.textContent, String(dailySectors[index].sm));
      assert.notEqual(label.textContent, '500');
    }
    renderDailyWheel(rotor);
    assert.equal(rotor.children.length, 1);
    assert.notEqual(rotor.children[0].children[0].children[0].attrs.id, defs.children[0].attrs.id);
  } finally {
    global.document = doc;
  }

  const css = fs.readFileSync('style.css', 'utf8');
  for (const { sm } of dailyRewards)
    assert.match(css, new RegExp('\\.daily-color-' + sm + '\\s*\\{'));
  assert.match(css, /\.daily-spin \{[^}]*container: daily-reward \/ inline-size;/);
  assert.match(css, /@container daily-reward \(max-width: 18rem\)[\s\S]*grid-column: 2;/);
  assert.match(css, /\.daily-spin-card > div,[\s\S]*min-width: 0;[\s\S]*overflow-wrap: anywhere;/);
  assert.match(css, /@supports not \(container-type: inline-size\)[\s\S]*max-width: 360px/);
  assert.match(css, /\.daily-wheel-graphic stop\[data-daily-shade='base'\]/);
  assert.doesNotMatch(fs.readFileSync('src/account/daily-spin.js', 'utf8'), /conic-gradient/);
  console.log(
    'PASS: precise vector sector endpoints/label alignment, all 24 original sectors, unique gradient IDs, noninteractive SVG and eight distinct reward colors',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
