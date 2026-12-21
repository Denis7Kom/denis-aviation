const assert = require('node:assert/strict');
const fs = require('node:fs');

const home = fs.readFileSync('index.html', 'utf8');
const flights = fs.readFileSync('flights/index.html', 'utf8');
const style = fs.readFileSync('style.css', 'utf8');

// TCS-SIM-01: the game is the «Симуляция» section; the old address still resolves.
assert.equal(flights.match(/id="simulation"/g)?.length, 1, 'one #simulation section');
assert.equal(flights.match(/id="atc"/g)?.length, 1, 'old #atc anchor kept');
assert.ok(flights.includes('id="pilot-challenge"') && flights.includes('id="radar"'));

// Navigation and the home mini radar lead to the section.
const links = [...home.matchAll(/href="([^"]*)"/g)].map(
  ([, href]) => new URL(href, 'https://example.test/'),
);
assert.ok(
  links.some((url) => url.pathname === '/flights/' && url.hash === '#simulation'),
  'home links to flights/#simulation',
);
assert.equal(home.match(/id="mini-radar"/g)?.length, 1);
assert.ok(home.includes('data-en="Play"'));

// Reduced motion stops the sweep.
assert.match(
  style,
  /prefers-reduced-motion: reduce\) \{\s*\.mini-radar-sweep \{\s*animation: none/,
);

console.log('PASS: Simulation section, old address, home mini radar and reduced motion');
