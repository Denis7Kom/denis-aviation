const assert = require('node:assert/strict');
const { existsSync, readFileSync, statSync } = require('node:fs');

// DA-FR-263 to 267 / TCS-TOUCH-01, TCS-SEC-03: touch layouts, lighter photos and the script policy.
const pages = ['', 'flights/', 'fleet/', 'destinations/', 'game/', 'about/', 'account/', 'admin/'];
for (const file of [...pages.map((path) => `${path}index.html`), 'requests.html']) {
  const html = readFileSync(file, 'utf8');
  const [, policy] = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/);
  assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<script'), `${file}: order`);
  const rules = Object.fromEntries(
    policy.split('; ').map((rule) => [rule.split(' ')[0], rule.split(' ').slice(1)]),
  );
  assert.deepEqual(rules['script-src'], [
    "'self'",
    new URL('https://www.gstatic.com').origin,
    new URL('https://apis.google.com').origin,
  ]);
  assert.deepEqual(rules['object-src'], ["'none'"]);
  // The policy stops scripts written into the page, so the page must have none.
  for (const [, attributes] of html.matchAll(/<script\b([^>]*)>/g))
    assert.match(attributes, /\bsrc=|type="application\/json"/, `${file}: ${attributes}`);
  assert.match(html, /touch\.css\?v=/, file);
  for (const [, small] of html.matchAll(/srcset="(?:\.\.?\/)?(assets\/small\/[^ ]+) 960w/g)) {
    assert.ok(existsSync(small), small);
    assert.ok(statSync(small).size < 110_000, `${small} is light`);
  }
}
const css = readFileSync('touch.css', 'utf8');
for (const [, query] of css.matchAll(/@media ([^{]+)\{/g))
  assert.match(query, /hover: none/, 'a mouse keeps its layout');
assert.match(css, /--text-min: 12px/);
assert.match(css, /max-width: 640px/);
assert.match(css, /min-width: 641px/);
console.log('PASS: touch layouts, lighter photos, scripts only from the site and Google');

// Every style of a page is stored for work without network under the same address.
const worker = readFileSync('sw.js', 'utf8');
for (const [, style] of readFileSync('index.html', 'utf8').matchAll(
  /rel="stylesheet"\s+href="(?:\.\/)?([\w-]+\.css\?v=[^"]+)"/g,
))
  if (!style.startsWith('style.css'))
    assert.ok(worker.includes(`'./${style.split('&r=')[0]}'`), style);

const shared = readFileSync('style.css', 'utf8');
assert.match(shared, /\.hero \.signature \{\s*grid-column: 1 \/ -1;/);
assert.match(shared, /\.hero-bottom \{\s*bottom: calc\(92px \+ env\(safe-area-inset-bottom\)\);/);

// The approved compact whitespace is limited to widths that already use narrow layouts.
const compact = shared.slice(shared.indexOf('/* Compact vertical rhythm'));
assert.match(compact, /@media \(max-width: 950px\)/);
assert.match(compact, /padding-block: clamp\(36px, 5\.75vw, 44px\)/);
assert.match(compact, /\.home-explore \.explore-grid/);
assert.match(compact, /#how-to-buy \.help-links[\s\S]*min-height: 44px/);
assert.match(compact, /@media \(max-width: 760px\)[\s\S]*\.club-podium[\s\S]*gap: 12px/);
assert.doesNotMatch(
  compact,
  /display:\s*none|visibility:\s*hidden|opacity:\s*0|font-size|\.admin-|\.booking-/,
);
const requestsCss = readFileSync('requests.css', 'utf8');
const compactRequests = requestsCss.slice(
  requestsCss.indexOf('/* Compact the mobile request form'),
);
assert.match(compactRequests, /@media \(max-width: 950px\)/);
assert.match(compactRequests, /\.form-card form[\s\S]*gap: 14px 16px/);
assert.match(compactRequests, /min-height: 44px/);
assert.match(requestsCss, /min-height: 48px/);
assert.doesNotMatch(compactRequests, /display:\s*none|visibility:\s*hidden|opacity:\s*0|font-size/);
