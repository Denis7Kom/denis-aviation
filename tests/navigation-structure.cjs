const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');

// DA-FR-127 / TCS-NAV-01: five top-level groups, the personal menu holds the account,
// requests, language and animation controls, and every previous address still exists.
const pages = [
  'index.html',
  'flights/index.html',
  'fleet/index.html',
  'destinations/index.html',
  'gallery/index.html',
  'booking/index.html',
  'skyclub/index.html',
  'account/index.html',
  'about/index.html',
  'resources/index.html',
  'contact/index.html',
];
const navigation = (html) => html.match(/<nav id="navigation"[\s\S]*?<\/nav>/)[0];
let first;
for (const page of pages) {
  assert.ok(existsSync(page), `${page} still exists`);
  const nav = navigation(readFileSync(page, 'utf8'));
  const top = nav.match(/<details class="nav-explore/g) || [];
  assert.equal(top.length, 4, `${page}: four groups plus the home link`);
  assert.equal((nav.match(/<a href="(\.\/|\.\.\/)"/g) || []).length, 1, `${page}: one home link`);
  const cabinet = nav.slice(nav.indexOf('nav-cabinet'));
  for (const needle of [
    'id="request-status-link"',
    'data-lang="ru"',
    'data-lang="en"',
    'data-lang="it"',
    'id="motion"',
    'account/',
  ])
    assert.ok(cabinet.includes(needle), `${page}: Cabinet menu has ${needle}`);
  const header = readFileSync(page, 'utf8').match(
    /<div class="controls">[\s\S]*?<\/div><\/header>/,
  )[0];
  assert.ok(
    !header.includes('data-lang'),
    `${page}: language buttons live only in the Cabinet menu`,
  );
  assert.ok(nav.includes('#simulation'), `${page}: Simulation link`);
  const base = new URL(page, 'https://example.invalid/site/');
  const same = nav
    .replace(/href="([^"]*)"/g, (_, href) => {
      const target = new URL(href, base);
      return `href="${target.pathname}${target.hash}"`;
    })
    .replace(/aria-current="page"/g, '')
    .replace(/\s+/g, ' ');
  first ??= same;
  assert.equal(same, first, `${page}: same navigation on every page`);
}
assert.ok(existsSync('requests.html'), 'requests.html still exists');
console.log('PASS: five-section navigation with the personal menu; previous addresses exist');
