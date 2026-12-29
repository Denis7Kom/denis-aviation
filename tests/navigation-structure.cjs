const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');

// DA-FR-127 / DA-FR-139 / TCS-NAV-01, TCS-NAV-02 (#376): four equal sections, «Главная» and «Справка»,
// one control for one place, the language in the header (#415),
// no second row of tabs, each section is one long page and every previous address still works.
const pages = [
  'index.html',
  'flights/index.html',
  'fleet/index.html',
  'destinations/index.html',
  'game/index.html',
  'account/index.html',
  'about/index.html',
];
const redirects = {
  'booking/index.html': '../flights/#sim-reservations',
  'tickets/index.html': '../flights/#sim-reservations',
  'skyclub/index.html': '../account/#club',
  'gallery/index.html': '../fleet/#gallery',
  'resources/index.html': '../about/#resources',
  'contact/index.html': '../about/#contact',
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
inOrder('flights/index.html', ['schedule', 'sim-reservations', 'events', 'booking']);
inOrder('fleet/index.html', ['flying', 'gallery']);
inOrder('destinations/index.html', ['airports', 'logbook']);
inOrder('game/index.html', ['simulation']);
inOrder('about/index.html', ['help', 'about', 'projects', 'resources', 'contact']);
inOrder('account/index.html', ['requests', 'overview', 'club', 'tickets', 'profile']);
const navigation = (html) => html.match(/<nav id="navigation"[\s\S]*?<\/nav>/)[0];
let first;
for (const page of pages) {
  assert.ok(existsSync(page), `${page} still exists`);
  const nav = navigation(readFileSync(page, 'utf8'));
  // DA-FR-302 / TCS-NAV-11 (#415): every control opens its own place, «Кабинет» without a menu.
  const root = page.includes('/') ? '../' : './';
  const targets = [...nav.matchAll(/<a\s[^>]*href="([^"]+)"/g)].map(([, href]) => href);
  assert.deepEqual(
    targets,
    ['flights/', 'fleet/', 'destinations/', 'game/', 'account/'].map((path) => root + path),
    `${page}: four sections and the cabinet`,
  );
  assert.doesNotMatch(nav, /<details|<button/, `${page}: no menu in the navigation`);
  const html = readFileSync(page, 'utf8');
  const header = html.slice(html.indexOf('<header'), html.indexOf('</header>'));
  const places = [...header.matchAll(/<a\s[^>]*href="([^"]+)"/g)].map(([, href]) => href);
  assert.equal(new Set(places).size, places.length, `${page}: no two controls open one page`);
  // DA-FR-304: the language in the header, the animation in the cabinet only.
  assert.deepEqual(
    [...header.matchAll(/data-lang="(\w+)"/g)].map(([, code]) => code),
    ['ru', 'en', 'it'],
  );
  assert.equal((html.match(/data-lang="ru"/g) || []).length, 1, `${page}: one language switch`);
  assert.equal(html.includes('id="motion"'), page === 'account/index.html', page);
  assert.ok(html.includes('id="help-open"'), `${page}: the button of the help page`);
  assert.ok(!html.includes('footer-links'), `${page}: no row of links at the bottom`);
  assert.match(
    html,
    />\s*ВИРТУАЛЬНАЯ АВИАЦИЯ\s*</,
    `${page}: the caption at the bottom, nothing after it`,
  );
  assert.ok(!html.includes('section-tabs'), `${page}: no second row of tabs`);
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
  for (const id of ['search-open', 'year', 'login', 'send'])
    assert.match(requests, new RegExp('id="' + id + '"'), id);
  // DA-FR-256: the form and the list share the page, nothing hides one of them.
  assert.ok(requests.indexOf('id="new-request"') < requests.indexOf('id="list-panel"'));
  assert.doesNotMatch(readFileSync('requests.css', 'utf8'), /data-view/);
}
console.log('PASS: one control for one place; sections are long pages; old addresses redirect');

// DA-FR-142 / TCS-NAV-03 (#179): the club podium continues «Мои рейсы».
const account = readFileSync('account/index.html', 'utf8');
const club = account.slice(account.indexOf('id="club"'), account.indexOf('id="tickets"'));
assert.equal((club.match(/<li style="--x: /g) || []).length, 7, 'seven tiers on the podium');
for (const tier of ['Explorer', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Elite'])
  assert.match(club, new RegExp(`<b>${tier}\\s*</b`), `${tier} on the podium`);
assert.ok(club.includes('Летайте чаще — поднимайтесь по уровням'), 'club headline');
assert.ok(readFileSync('index.html', 'utf8').includes('href="account/#club"'), 'home club tile');
assert.ok(!readFileSync('index.html', 'utf8').includes('href="skyclub/"'), 'no SkyClub menu item');
assert.ok(
  readFileSync('about/index.html', 'utf8').includes('id="resources"'),
  'resources stay in the help page',
);

// DA-FR-302: a place has one name in the header, on its page and in the search.
const named = (html) => html.match(/<h1 class="sr-only"[^>]*>([^<]+)</)[1];
assert.equal(named(account), 'Кабинет');
const entries = readFileSync('src/palette/entries.ts', 'utf8');
assert.equal(entries.match(/path: 'requests\.html/g).length, 1, 'one entry of the requests page');
for (const [file, text] of [
  ['requests.html', /<title>Полететь вместе/],
  ['account/index.html', /Полететь\s+вместе/],
  ['index.html', /Полететь вместе/],
  ['flights/index.html', /ПОЛЕТЕТЬ ВМЕСТЕ/],
])
  assert.match(readFileSync(file, 'utf8'), text, file);
