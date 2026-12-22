const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// DA-FR-130 / TCS-ADM-02 (mockup I, #171): one page of cards in the order requests, flight data,
// tickets and manifest, top three and club; owner-only cards start hidden.
const html = readFileSync('admin/index.html', 'utf8');
const main = html.slice(html.indexOf('<main'));
const ids = [
  'admin-overview',
  'admin-requests',
  'admin-flight-data',
  'admin-gates',
  'admin-discount',
  'admin-manifest',
  'admin-club',
];
const at = ids.map((id) => main.indexOf(`id="${id}"`));
assert.ok(
  at.every((p, i) => p > 0 && (i === 0 || p > at[i - 1])),
  'admin cards in the order of mockup I',
);
for (const attr of [
  'data-admin-requests',
  'data-admin-flight-data',
  'data-admin-manifest',
  'data-admin-club',
])
  assert.match(main, new RegExp(`${attr}\\s+hidden`), `${attr} hidden until the owner signs in`);
assert.ok(!html.includes('section-tabs'), 'no tab row');
console.log('PASS: admin panel cards in the order of mockup I, owner-only cards hidden');
