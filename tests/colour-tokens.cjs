// DA-FR-306, 308 / TCS-COLOUR-01, TCS-FIT-01 (#417): one palette, no colour outside it, no name without a value.
const assert = require('node:assert/strict');
const { readFileSync, readdirSync, statSync } = require('node:fs');

const files = [
  ...readdirSync('.').filter((name) => name.endsWith('.css')),
  'src/palette/palette.css',
];
const read = (file) => readFileSync(file, 'utf8');
const clean = (css) => css.replace(/\/\*[^]*?\*\//g, '');
const style = read('style.css');
const start = style.indexOf('/* Palette (DA-DS');
assert.ok(start >= 0, 'style.css holds the palette');
const block = clean(style.slice(start, style.indexOf('}', start) + 1));
const palette = new Map(
  [...block.matchAll(/--([a-z0-9-]+): (\d+ \d+ \d+);/g)].map(([, name, value]) => [name, value]),
);
assert.ok(palette.size > 0);
assert.equal(new Set(palette.values()).size, palette.size, 'one value has one name');
for (const [name, value] of palette)
  assert.ok(
    value.split(' ').every((part) => Number(part) <= 255),
    name,
  );

const used = new Set();
for (const file of files) {
  const whole = clean(read(file));
  const css = file === 'style.css' ? whole.replace(block, '') : whole;
  // Only values are read: a selector such as #faq is not a colour.
  for (const [, property, value] of css.matchAll(/([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g)) {
    assert.doesNotMatch(
      value.replace(/url\([^)]*\)/g, ''),
      /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\(\s*[\d.]/i,
      `${file}: ${property}: ${value} is not in the palette`,
    );
    assert.ok(
      !palette.has(property.replace(/^--/, '')),
      `${file} gives ${property} a second value`,
    );
  }
  for (const [text, name] of css.matchAll(/rgb\(\s*var\(--([\w-]+)\)/g)) {
    assert.ok(palette.has(name), `${file}: ${text} has no value`);
    used.add(name);
  }
  // Channels alone are not a colour: "color: var(--blue-73)" would be dropped by the browser.
  for (const [text, name] of css.matchAll(/(?<!rgb\(\s*)var\(--([\w-]+)\)/g))
    assert.ok(!palette.has(name), `${file}: ${text} needs rgb() around it`);
}
assert.deepEqual(
  [...palette.keys()].filter((name) => !used.has(name)),
  [],
  'every colour of the palette is used',
);
// A phone: nothing jumps while the scripts load, nothing is wider than the screen or under a menu.
assert.doesNotMatch(
  style,
  /html:not\(\.navigation-ready\) (?:body > header|\.header-inner)/,
  'the header does not wait for scripts',
);
assert.match(style, /\.globe-hint \{\s*position: static;\s*width: fit-content;/);
assert.match(style, /scroll-padding-bottom: calc\(92px/);
assert.match(read('site-guide.css'), /html:has\(\.guide-invite\) \{\s*scroll-padding-bottom/);
console.log(`PASS: ${palette.size} colours of the palette, none outside it`);
// The search carries its own colours: the page asks for the copy that is kept offline.
assert.equal(
  read('page-shell.js').match(/palette\.js\?v=\w+/)[0],
  read('sw.js').match(/palette\.js\?v=\w+/)[0],
);
// DA-FR-397 / TCS-VIEW-02 (#479): one still sky behind every page, light and kept offline, and text
// straight on it is not paler than the muted ink.
const sky = style.match(/\nbody::before \{[^}]*\}/)[0];
assert.match(sky, /position: fixed/);
assert.match(sky, /url\('assets\/podium-sky\.webp'\)/);
assert.doesNotMatch(sky, /animation|filter/);
assert.ok(statSync('assets/podium-sky.webp').size < 25_000);
assert.match(read('sw.js'), /assets\/podium-sky\.webp/);
assert.match(
  style,
  /@media \(forced-colors: active\), \(prefers-contrast: more\) \{\s*body::before \{\s*display: none/,
);
for (const name of ['.muted', '.num', '.footnote', '.globe-label', '.footer-inner', '.back-top'])
  assert.match(
    style.slice(style.indexOf(`\n${name} {`)).split('}')[0],
    /[^-]color: var\(--muted\);/,
    `${name} is readable on the sky`,
  );
// DA-FR-398 / TCS-VIEW-03 (#479): light waves that only slide, none on a weak device or without motion.
for (const name of ['far', 'near']) {
  assert.ok(statSync(`assets/wave-${name}.svg`).size < 6_000);
  assert.ok(read('sw.js').includes(`./assets/wave-${name}.svg`));
}
assert.match(
  style,
  /html:not\(\.motion-off, \.light\)::before,\s*html:not\(\.motion-off, \.light\)::after/,
);
const waves = style.slice(
  style.indexOf('@keyframes wave-drift'),
  style.indexOf('@keyframes wave-rise'),
);
assert.match(waves, /transform: translate3d/);
assert.doesNotMatch(waves, /background|filter|left|right/);
