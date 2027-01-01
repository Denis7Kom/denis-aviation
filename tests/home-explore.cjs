const assert = require('node:assert/strict');
const fs = require('node:fs');

// DA-FR-140 / TCS-HOME-01 (mockup H, #165): after the top three the home page shows the log,
// hangar, destinations and game tiles, six gallery photos, the joint flight block and the pilot card.
const home = fs.readFileSync('index.html', 'utf8');
const main = home.slice(home.indexOf('<main'));
const at = (needle) => main.indexOf(needle);
const order = [
  'id="top-passengers"',
  'class="explore-tile explore-log"',
  'class="explore-tile explore-fleet"',
  'class="explore-tile explore-map"',
  'id="mini-radar"',
  'class="explore-photos"',
  'class="explore-tile explore-together"',
  'class="explore-pilot"',
];
order.forEach((needle, i) => {
  assert.ok(at(needle) > 0, `home has ${needle}`);
  if (i) assert.ok(at(needle) > at(order[i - 1]), `${needle} after ${order[i - 1]}`);
});
const log = main.match(/<ul class="explore-list">([\s\S]*?)<\/ul>/)[1];
assert.equal(log.match(/<li>/g).length, 3, 'three latest flights');
assert.ok(log.includes('RJFF → BIKF'), 'latest flight from the log');
const hangar = main.match(/<ul class="hangar-types">([\s\S]*?)<\/ul>/)[1];
const icons = [...hangar.matchAll(/width="(\d+)"[\s\S]*?<\/svg\s*>\s*([A-Z\d]+)/g)];
const sizes = [...new Set(icons.map(([, size]) => +size))].sort((a, b) => b - a);
const captions = (place) =>
  icons.filter(([, size]) => +size === sizes[place]).map(([, , name]) => name);
assert.equal(sizes.length, 3, 'a large, a medium and a small icon');
assert.equal(captions(0).join(' '), 'A330 A350 A380 B747 B767 B777 B787');
assert.equal(captions(1).join(' '), 'A318 A319 A320 A321 B737');
assert.equal(captions(2).join(' '), 'E170 E175 E190 E195 CRJ550ER CRJ750 CRJ900ER CRJ1000ER');
// DA-FR-261/350: the home caption catalog and interactive renderer are distinct.
const { hangarTypes } = require('../src/data/hangar-types.js');
const { fleet } = require('../src/data/aircraft.js');
const count = fleet.filter((model) => model.next === undefined).length;
assert.equal(new Set(hangarTypes.map(([name]) => name)).size, hangarTypes.length);
assert.equal(icons.length, hangarTypes.length);
const tile = main.match(/<article class="explore-tile explore-fleet">([\s\S]*?)<\/article>/)[1];
assert.match(tile, /data-en="TYPE CATALOG" data-it="CATALOGO TIPI">КАТАЛОГ ТИПОВ/);
assert.match(tile, new RegExp('data-en="' + hangarTypes.length + ' aircraft types"'));
assert.match(tile, new RegExp('data-en="Hangar: ' + count + ' 3D models →"'));
assert.match(tile, new RegExp('data-it="Hangar: ' + count + ' modelli 3D →"'));
assert.match(tile, new RegExp('В ангар: ' + count + ' 3D-моделей →'));
const models = fs.readFileSync('fleet/index.html', 'utf8');
assert.equal((models.match(/class="fleet-btn"/g) || []).length, count);
assert.match(models, /data-en="Eight 3D models\." data-it="Otto modelli 3D\.">Восемь 3D-моделей\./);
const map = main.match(/class="explore-mini-map"[\s\S]*?<\/svg>/)[0];
assert.equal(map.match(/<circle /g).length, 68, 'every airport is on the map');
assert.match(map, /class="mini-map-land"\s+d="M[\d. LMZ]{5000,}"/, 'the map has land');
const photos = main.match(/<ul class="explore-photos">([\s\S]*?)<\/ul>/)[1];
assert.equal(photos.match(/<img /g).length, 6, 'six gallery photos');
for (const src of photos.matchAll(/src="([^"]+)"/g)) assert.ok(fs.existsSync(src[1]), src[1]);
const links = [...main.matchAll(/href="([^"]*)"/g)].map(
  ([, href]) => new URL(href, 'https://example.test/'),
);
for (const [path, hash] of [
  ['/destinations/', '#logbook'],
  ['/fleet/', '#flying'],
  ['/destinations/', '#airports'],
  ['/game/', ''],
  ['/fleet/', '#gallery'],
  ['/requests.html', '#new-request'],
])
  assert.ok(
    links.some((url) => url.pathname === path && url.hash === hash),
    `home links to ${path}${hash}`,
  );
console.log('PASS: home page tiles, gallery strip, joint flight and pilot card as in mockup H');
// DA-FR-255 (#444): the pilot, the projects and the contacts are on the home page itself.
for (const id of ['about', 'projects', 'contact'])
  assert.ok(home.includes(`id="${id}"`), `home holds #${id}`);
