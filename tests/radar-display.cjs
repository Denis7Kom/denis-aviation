const assert = require('node:assert/strict');
const fs = require('node:fs');

// TCS-SIM-01 / DA-FR-005, DA-FR-129, DA-FR-254 (#678). The simulation scope
// uses its own pixel budget; the instrument and other surfaces are unchanged.
(async () => {
  const { radarBitmap, radarFonts } = await import('../src/game/radar-display.js');
  assert.deepEqual(radarBitmap(403.25, 504.125, 1), { width: 403, height: 504 });
  assert.deepEqual(radarBitmap(403.25, 504.125, 2), { width: 807, height: 1008 });
  assert.deepEqual(radarBitmap(350, 250, 3), { width: 1050, height: 750 });
  assert.deepEqual(radarBitmap(300, 240, 3, true), { width: 900, height: 720 });
  assert.deepEqual(radarBitmap(0, 0, 2), { width: 1, height: 1 });
  assert.deepEqual(radarBitmap(300, 200, NaN), { width: 300, height: 200 });
  for (const light of [false, true]) {
    const budget = light ? 750_000 : 1_500_000;
    for (const [w, h] of [
      [280, 200],
      [490, 612.5],
      [1000, 1000],
      [8000, 50],
      [50, 8000],
    ]) {
      for (const dpr of [1, 1.25, 1.5, 2, 3, 5]) {
        const size = radarBitmap(w, h, dpr, light);
        assert.ok(size.width >= 1 && size.height >= 1);
        assert.ok(size.width <= 4096 && size.height <= 4096);
        assert.ok(size.width * size.height <= budget);
        assert.ok(Math.abs(size.width / w - size.height / h) <= 1 / w + 1 / h);
      }
    }
  }
  assert.deepEqual(radarFonts(210, 60), { scale: 9, traffic: 9, footer: 10 });
  assert.deepEqual(radarFonts(320, 100), { scale: 10, traffic: 10, footer: 10 });
  assert.deepEqual(radarFonts(570, 160), { scale: 10, traffic: 12, footer: 10 });

  const main = fs.readFileSync('src/main.js', 'utf8');
  assert.match(main, /if \(id === 'radar'\) \{\s*const bitmap = radarBitmap/);
  assert.match(main, /DKAviation\.light \? 1\.25 : 1\.75/);
  assert.match(main, /s\.el\.width \/ s\.w, 0, 0, s\.el\.height \/ s\.h/);
  assert.match(
    main,
    /const rect = radar\.el\.getBoundingClientRect\(\),\s*x = \(\(e\.clientX - rect\.left\) \* radar\.w\) \/ rect\.width/,
  );
  assert.match(main, /DKAviation\.light \? 60 : 30/);
  assert.match(main, /watchResolution/);
  console.log('PASS: radar native pixels, light pixel budget, exact transforms and legible labels');
})();
