'use strict';
// TCS-SPEED-03, 04: DA-FR-300, 301.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

const css = readFileSync('style.css', 'utf8');
const faces = css.match(/@font-face \{[^}]*\}/g).filter((face) => face.includes('url('));
const covers = (face, code) =>
  face
    .match(/unicode-range:([^;]*);/)[1]
    .split(',')
    .map((range) => range.trim().slice(2).split('-'))
    .some(([from, to = from]) => parseInt(from, 16) <= code && code <= parseInt(to, 16));

for (const face of faces) {
  const [, file] = face.match(/url\('([^']+)'\)/);
  assert.equal(readFileSync(file).subarray(0, 4).toString(), 'wOF2', file);
}
// Letters of the three languages of the site, the number sign and the arrow of a route.
for (const [family, weights] of [
  ['Manrope', ['200 800']],
  ['IBM Plex Mono', ['400', '500']],
])
  for (const weight of weights)
    for (const letter of 'AzЖяЁàèù’«»№€')
      assert(
        faces.some(
          (face) =>
            face.includes(`'${family}'`) &&
            face.includes(`font-weight: ${weight};`) &&
            covers(face, letter.codePointAt(0)),
        ),
        `${family} ${weight} has ${letter}`,
      );

for (const page of ['', 'flights/', 'fleet/', 'destinations/', 'game/', 'about/', 'account/']) {
  const [head] = readFileSync(page + 'index.html', 'utf8').split('</head>');
  const styles = head.match(/<link[^>]*rel="(?:stylesheet|preload|preconnect)"[^>]*>/g);
  assert(styles.length > 2);
  assert(!styles.some((link) => /href="(https?:)?\/\//.test(link)), page + ' waits for no host');
}
const flights = readFileSync('flights/index.html', 'utf8');
assert.match(flights, /id="schedule"[^>]*data-await-flights[^>]*data-await-vote/);
assert.match(css, /#schedule\[data-await-flights\] \.vote\s*\{\s*display: none;/);
assert.match(
  readFileSync('src/schedule/main.js', 'utf8'),
  /render\(\);\s*\/\/[^\n]*\n\s*root\.removeAttribute\('data-await-flights'\)/,
);
assert.match(
  readFileSync('src/vote/main.js', 'utf8'),
  /await refresh\(\);\s*root\.closest\('section'\)\.removeAttribute\('data-await-vote'\)/,
);

console.log('PASS: own fonts for three languages, no foreign style before the first text');
