// DA-FR-268 to 272 / TCS-GLASS-03 (#388): glass on the controls, solid colours for those who ask.
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');

const css = readFileSync('glass.css', 'utf8');
const supports = css.indexOf('@supports (backdrop-filter');
assert.ok(supports > 0);
assert.doesNotMatch(
  css.slice(0, supports),
  /^\s*(?:-webkit-)?backdrop-filter:/m,
  'blur stands only behind @supports',
);
for (const question of ['prefers-reduced-transparency: reduce', 'prefers-contrast: more']) {
  const start = css.indexOf(`@media (${question})`);
  assert.ok(start >= 0, question);
  const answer = css.slice(start, css.indexOf('\n}\n', start));
  for (const name of ['tint', 'dense', 'shade'])
    assert.match(
      answer,
      new RegExp(`--glass-${name}: rgb\\(var\\(--[\\w-]+\\)\\);`),
      `${question}: ${name}`,
    );
  for (const name of ['blur', 'thick', 'strip'])
    assert.match(answer, new RegExp(`--glass-${name}: none;`), `${question}: ${name}`);
}
// DA-FR-159, DA-FR-307 / TCS-COLOUR-02 (#492): paper has its own opaque buttons.
const secondary = '.button:not(.primary, .text, .danger, :disabled, :where(.air-ticket *))';
assert.ok(css.includes(`${secondary},`), 'paper excluded from regular secondary glass');
assert.ok(css.includes(`${secondary}:hover {`), 'paper excluded from hover glass');
assert.doesNotMatch(css, /\.button:not\(\.primary, \.text, \.danger, :disabled\)/);
// All that springs waits for the setting of the visitor.
const still = css.slice(0, css.indexOf('@media (prefers-reduced-motion: no-preference)'));
assert.doesNotMatch(still, /^\s*(?:transition|animation)/m);

const pages = [
  'index.html',
  'requests.html',
  ...readdirSync('.', { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => `${name}/index.html`)
    .filter((file) => {
      try {
        return readFileSync(file, 'utf8').includes('id="navigation"');
      } catch {
        return false;
      }
    }),
];
assert.ok(pages.length > 8);
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  assert.match(html, /glass\.css\?v=\d+/, page);
  assert.match(html, /glass\.js\?v=\d+/, page);
}

(async () => {
  const { bend } = await import('../src/glass/lens.ts');
  // A pane of the size of the menu.
  const [width, height, radius] = [390, 50, 25];
  assert.deepEqual(bend(195, 25, width, height, radius), [0, 0], 'flat in the middle');
  assert.deepEqual(bend(0.5, 0.5, width, height, radius), [0, 0], 'nothing outside the corner');
  const top = bend(195, 1, width, height, radius);
  const bottom = bend(195, 49, width, height, radius);
  assert.ok(top[1] > 0.5 && bottom[1] < -0.5, 'the rim takes the picture from inside');
  assert.ok(bend(1, 25, width, height, radius)[0] > 0.5);
  assert.ok(bend(389, 25, width, height, radius)[0] < -0.5);
  for (let x = 0; x < width; x += 7)
    for (let y = 0; y < height; y += 3)
      assert.ok(Math.hypot(...bend(x, y, width, height, radius)) <= 1);
  console.log('PASS: glass on the controls');
})();
