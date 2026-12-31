const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// DA-FR-130, DA-FR-177 / TCS-ADM-02, 04: one page with a side panel; nothing but
// the title is there until the owner signs in.
const html = readFileSync('admin/index.html', 'utf8');
const main = html.slice(html.indexOf('<main'));
const ids = [
  'admin-overview',
  'admin-manifest',
  'admin-schedule',
  'admin-gates',
  'admin-flight-data',
  'admin-discount',
  'admin-requests',
  'admin-review',
  'admin-club',
];
const at = ids.map((id) => main.indexOf(`id="${id}"`));
assert.ok(
  at.every((p, i) => p > 0 && (i === 0 || p > at[i - 1])),
  'admin cards in order',
);
assert.match(main, /data-admin-tools\s+hidden/, 'hidden until the owner signs in');
assert.ok(main.indexOf('data-admin-tools') < at[1], 'every card is inside the hidden part');
// The administrator's forms are nowhere else.
for (const page of ['account/index.html', 'requests.html'])
  assert.ok(
    !/flight-gate-form|data-account-review|admin-review/.test(readFileSync(page, 'utf8')),
    page,
  );
assert.ok(!html.includes('section-tabs'), 'no tab row');
const styles = readFileSync('admin.css', 'utf8');
assert.match(
  styles,
  /#admin-manifest \.aircraft-shell,\s*#admin-manifest \.seat \.seat-art\s*\{\s*filter: none;/,
);
assert.match(html, /admin\.css\?v=manifest-flat/);
console.log('PASS: admin page order, one place for the tools of the owner');
