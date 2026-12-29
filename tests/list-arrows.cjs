const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// TCS-NAV-07 (#348): the Cabinet button is as wide as its content without the help of <details>,
// and no list keeps the arrow of the browser, which sticks to the edge of the field.
const css = readFileSync('style.css', 'utf8');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
  selectors: selector
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/,(?![^(]*\))/)
    .map((s) => s.trim()),
  body,
}));
const button = rules
  .filter(({ selectors }) => selectors.join() === '.nav-cabinet summary')
  .map(({ body }) => body)
  .join('');
assert.match(button, /width: fit-content/);
assert.match(button, /margin-left: auto/);
assert.ok(Number(button.match(/padding: 0 (\d+)px 0 5px/)[1]) >= 14, 'room after the name');

for (const list of [
  '.admin-cards select',
  '.passenger-account form select',
  '.example-flights select',
  '.booking-email .request-form select',
  '.network-country select',
  '.sim-select select',
])
  assert.ok(
    rules.some(
      ({ selectors, body }) => selectors.includes(list) && /[^-]appearance: none/.test(body),
    ),
    `${list}: own arrow`,
  );
const shared = rules.find(({ selectors }) => selectors[0] === '.admin-cards select').body;
assert.match(shared, /background-position: right 16px center/);
assert.match(shared, /padding-inline-end: 44px/);
console.log('PASS: the Cabinet button keeps its width and list arrows keep their distance');
