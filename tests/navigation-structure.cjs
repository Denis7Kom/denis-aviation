const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');

// DA-FR-127 / TCS-NAV-01 (mockup E): four plain section links, the Cabinet menu holds the account,
// requests, tickets, profile, language and animation controls, a second row of section tabs,
// and every previous address still exists.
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
  assert.equal(top.length, 1, `${page}: only the Cabinet is a dropdown`);
  assert.equal((nav.match(/<a href="(\.\/|\.\.\/)"/g) || []).length, 1, `${page}: one home link`);
  for (const target of ['flights/', 'skyclub/', 'about/'])
    assert.ok(
      nav.includes(`href="${page.includes('/') ? '../' : './'}${target}"`),
      `${page}: link to ${target}`,
    );
  const cabinet = nav.slice(nav.indexOf('nav-cabinet'));
  for (const needle of [
    'id="request-status-link"',
    'data-lang="ru"',
    'data-lang="en"',
    'data-lang="it"',
    'id="motion"',
    'account/',
    '#tickets',
    '#profile',
  ])
    assert.ok(cabinet.includes(needle), `${page}: Cabinet menu has ${needle}`);
  const html = readFileSync(page, 'utf8');
  const headerEnd = html.indexOf('</header>');
  const tabs = html.slice(0, headerEnd).match(/<nav class="section-tabs"[\s\S]*$/);
  if (page !== 'index.html') assert.ok(tabs, `${page}: second row of section tabs`);
  assert.ok(
    (html.match(/data-lang="ru"/g) || []).length === 1,
    `${page}: language buttons live only in the Cabinet menu`,
  );
  const base = new URL(page, 'https://example.invalid/site/');
  const same = nav
    .replace(/href="([^"]*)"/g, (_, href) => {
      const target = new URL(href, base);
      return `href="${target.pathname}${target.hash}"`;
    })
    .replace(/aria-current="page"/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ >/g, '>');
  first ??= same;
  assert.equal(same, first, `${page}: same navigation on every page`);
}
assert.ok(existsSync('requests.html'), 'requests.html still exists');
assert.ok(readFileSync('flights/index.html', 'utf8').includes('#simulation'), 'Simulation tab');
console.log(
  'PASS: four-link navigation with the Cabinet menu and section tabs; previous addresses exist',
);
