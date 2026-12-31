const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

const count = (text, part) => text.split(part).length - 1;
const pages = {
  home: readFileSync('index.html', 'utf8'),
  booking: readFileSync('flights/index.html', 'utf8'),
};
const hooks = [
  'data-booking-status',
  'data-booking-login',
  'data-booking-form',
  'data-booking-map',
  'data-booking-ticket class=',
  'data-top-passengers',
];

for (const [name, html] of Object.entries(pages)) {
  assert.equal(count(html, 'data-booking-root'), 1, name + ': one booking block');
  for (const hook of hooks) assert.equal(count(html, hook), 1, name + ': ' + hook);
  assert.match(html, /booking-page\.js\?v=\d+/, name + ': booking script');
}
const home = pages.home;
assert.ok(home.indexOf('id="live-flight"') < home.indexOf('id="booking-block"'));
// One block: status, booking and ranking share the section; booking waits for a flight (#218).
const hub = home.slice(home.indexOf('id="live-flight"'), home.indexOf('id="site-intro"'));
assert.match(hub, /<section[^>]*id="booking-block"[^>]*\shidden/, 'no flight, no booking');
assert.ok(hub.indexOf('id="booking-block"') < hub.indexOf('id="top-passengers"'));
assert.doesNotMatch(hub, /Статус полёта|Летите вместе/);
assert.match(hub, /Бронирование рейса/);
assert.doesNotMatch(home, /Рейс прямо сейчас|data-flight-time/);
const live = readFileSync('src/live-flight/main.js', 'utf8');
assert.match(live, /Все борта на стоянке/);
assert.doesNotMatch(live, /Обновление VATSIM/);
assert.equal(count(home, 'data-live-reserve'), 1, 'one action for the current flight');
assert.doesNotMatch(
  home,
  /data-live-ticket-owned|data-live-my-ticket/,
  'no competing ticket badge or button',
);
for (const html of Object.values(pages)) {
  assert.ok(
    html.indexOf('data-booking-ticket class=') < html.indexOf('data-booking-map'),
    'ticket above cabin',
  );
}
assert.match(home, /href="#booking-block"\s+data-live-reserve/);
assert.equal(count(pages.booking, 'id="live-flight"'), 0);

// The same bundle runs on both pages: its configuration must resolve to the site root (#200).
const bundle = readFileSync('booking-page.js', 'utf8');
assert.doesNotMatch(bundle, /["'`]\.\.\/booking-config\.json/);
for (const [path, html] of [
  ['', pages.home],
  ['flights/', pages.booking],
]) {
  const siteRoot = html.match(/data-site-root="([^"]+)"/)[1];
  assert.equal(
    new URL(siteRoot + 'booking-config.json', 'https://example.test/denis-aviation/' + path)
      .pathname,
    '/denis-aviation/booking-config.json',
  );
}

// The state stands over the route line and both weather panels are expanded by default.
const card = home.slice(home.indexOf('data-flight-card'), home.indexOf('id="booking-block"'));
assert.equal(count(card, '<details class="airport-weather"'), 2);
assert.equal((card.match(/<details class="airport-weather"[^>]*\sopen/g) || []).length, 2);
assert.match(card, /<a[^>]*data-live-reserve[^>]*>/);
assert.match(live, /routeNode\.hidden \? topNode : trackNode/);
assert.match(live, /scheduled && !idleNode\.hidden \? idleNode : statusGroup/);
assert.match(live, /ticketPlace\.append\(ticketControls\)/);
assert.match(live, /renderHomeTicketAction\(reserveLink/);
assert.match(readFileSync('src/booking/main.js', 'utf8'), /зарабатывайте SkyClub Points/);

console.log('PASS: booking block on the home page matches the booking page');
