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
assert.ok(home.includes('data-en="Play the full game"'));

// Reduced motion and the animation switch stop the small radar.
assert.match(
  fs.readFileSync('src/home/radar.js', 'utf8'),
  /const on = motion && visible && !document\.hidden;/,
);

// Narrow screens: the Game card comes before the playing field (#173).
assert.match(style, /\.game-side > \.game-card:first-child \{\s*order: -1;/);

console.log('PASS: Game first on Flights, old addresses, home mini radar and reduced motion');
