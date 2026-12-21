const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');

// DA-FR-127 / DA-FR-139 / TCS-NAV-01, TCS-NAV-02 (mockup E, #162): four plain section links,
// the Cabinet menu holds the account, requests, tickets, profile, language and animation controls,
// no second row of tabs, each section is one long page and every previous address still works.
const pages = [
  'index.html',
  'flights/index.html',
  'tickets/index.html',
  'account/index.html',
  'about/index.html',
];
const redirects = {
  'booking/index.html': '../tickets/#sim-reservations',
  'skyclub/index.html': '../account/#club',
  'fleet/index.html': '../flights/#flying',
  'destinations/index.html': '../flights/#airports',
  'gallery/index.html': '../flights/#gallery',
  'resources/index.html': '../about/#resources',
  'contact/index.html': '../about/#contact',
  'privacy/index.html': '../about/#privacy',
};
for (const [page, target] of Object.entries(redirects)) {
  const html = readFileSync(page, 'utf8');
  assert.ok(html.includes(`url=${target}"`), `${page}: redirects to ${target}`);
  assert.ok(html.includes(`<a href="${target}">`), `${page}: plain link for no-script browsers`);
}
const inOrder = (page, list) => {
  const main = readFileSync(page, 'utf8').split('<main')[1];
  const at = list.map((id) => main.indexOf(`id="${id}"`));
  assert.ok(
    at.every((position, i) => position > 0 && (i === 0 || position > at[i - 1])),
    `${page}: parts in order ${list.join(', ')}`,
  );
};
inOrder('flights/index.html', ['simulation', 'logbook', 'flying', 'airports', 'gallery']);
inOrder('tickets/index.html', ['sim-reservations']);
inOrder('account/index.html', ['club', 'overview']);
inOrder('about/index.html', ['about', 'resources', 'contact', 'privacy']);
inOrder('account/index.html', ['overview', 'requests', 'tickets', 'profile']);
const navigation = (html) => html.match(/<nav id="navigation"[\s\S]*?<\/nav>/)[0];
let first;
for (const page of pages) {
  assert.ok(existsSync(page), `${page} still exists`);
  const nav = navigation(readFileSync(page, 'utf8'));
  const top = nav.match(/<details class="nav-explore/g) || [];
  assert.equal(top.length, 1, `${page}: only the Cabinet is a dropdown`);
  assert.equal((nav.match(/<a href="(\.\/|\.\.\/)"/g) || []).length, 1, `${page}: one home link`);
  for (const target of ['flights/', 'tickets/', 'about/'])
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
  assert.ok(!html.includes('section-tabs'), `${page}: no second row of tabs`);
  assert.ok(headerEnd > 0, `${page}: header`);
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
{
  // TCS-REQ-UI-01: the requests page has the header and menu of the site.
  const requests = readFileSync('requests.html', 'utf8');
  const home = readFileSync('index.html', 'utf8');
  const menu = (html) =>
    [
      ...html
        .slice(html.indexOf('<nav id="navigation"'), html.indexOf('</nav>'))
        .matchAll(/href="([^"]+)"/g),
    ].map(([, href]) => href);
  assert.deepEqual(menu(requests), menu(home));
  assert.equal(requests.split('<header').length - 1, 1);
  assert.equal(requests.split('<main').length - 1, 1);
  assert.doesNotMatch(requests, /request-site-nav|<!-- site-/);
  for (const id of ['motion', 'menu', 'year', 'login', 'send'])
    assert.match(requests, new RegExp('id="' + id + '"'), id);
}
console.log(
  'PASS: four-link navigation with the Cabinet menu; sections are long pages; old addresses redirect',
);

// DA-FR-142 / TCS-NAV-03 (#179): «Билеты» in the menu; the club podium is the first block of «Кабинет».
const account = readFileSync('account/index.html', 'utf8');
const club = account.slice(account.indexOf('id="club"'), account.indexOf('id="overview"'));
assert.equal((club.match(/<li style="--step: \d"/g) || []).length, 7, 'seven tiers on the podium');
for (const tier of ['Explorer', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Elite'])
  assert.match(club, new RegExp(`<b>${tier}\\s*</b`), `${tier} on the podium`);
assert.ok(club.includes('Летайте чаще — поднимайтесь по уровням'), 'club headline');
assert.ok(readFileSync('index.html', 'utf8').includes('href="account/#club"'), 'home club tile');
assert.ok(!readFileSync('index.html', 'utf8').includes('href="skyclub/"'), 'no SkyClub menu item');
assert.ok(
  readFileSync('about/index.html', 'utf8').includes('id="resources"'),
  'resources stay in About',
);
