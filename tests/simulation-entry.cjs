const assert = require('node:assert/strict');
const fs = require('node:fs');

const home = fs.readFileSync('index.html', 'utf8');
const flights = fs.readFileSync('flights/index.html', 'utf8');
const style = fs.readFileSync('style.css', 'utf8');

// TCS-SIM-01 / TCS-NAV-02: the game («Игра») is the first part of Flights; old anchors resolve.
assert.equal(flights.match(/id="simulation"/g)?.length, 1, 'one #simulation section');
assert.equal(flights.match(/id="atc"/g)?.length, 1, 'old #atc anchor kept');
assert.ok(flights.includes('id="pilot-challenge"') && flights.includes('id="radar"'));
const main = flights.slice(flights.indexOf('<main'));
const order = ['simulation', 'logbook', 'flying', 'airports', 'gallery'].map((id) =>
  main.indexOf(`id="${id}"`),
);
assert.ok(
  order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])),
  'Flights order',
);

// Navigation and the home mini radar lead to the section.
const links = [...home.matchAll(/href="([^"]*)"/g)].map(
  ([, href]) => new URL(href, 'https://example.test/'),
);
assert.ok(
  links.some((url) => url.pathname === '/flights/' && url.hash === '#simulation'),
  'home links to flights/#simulation',
);
assert.equal(home.match(/id="mini-radar"/g)?.length, 1);

// TCS-HOME-02: the tile is a still picture for a screen reader and with animation off (#266).
const tile = home.match(/<article class="explore-tile explore-game"[\s\S]*?<\/article>/)[0];
assert.match(tile, /<svg\s+class="tower-scene"[^>]*aria-hidden="true"/);
assert.equal(tile.match(/class="tower-flight/g).length, 4, 'four aircraft');
assert.ok(!/role="button"|tabindex/.test(tile), 'nothing to press but the link');
assert.equal(tile.match(/<a\s/g).length, 1);
assert.match(style, /prefers-reduced-motion: reduce\) \{\s*\.tower-scene \* \{\s*animation: none;/);
assert.match(style, /\.motion-off \.scene \*,/);

// Narrow screens: the Game card comes before the playing field (#173).
assert.match(style, /\.game-side > \.game-card:first-child \{\s*order: -1;/);

console.log('PASS: Game first on Flights, old addresses, home radar tile and reduced motion');
