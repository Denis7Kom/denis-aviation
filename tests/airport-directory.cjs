const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

(async () => {
  const source = fs.readFileSync('airport-place-labels.js', 'utf8');
  const catalogue = {};
  vm.runInNewContext(source, catalogue);
  const data = catalogue.DA_AIRPORT_PLACES;
  const coordinate = JSON.parse(
    fs.readFileSync('booking-service/airport-coordinates.json', 'utf8'),
  );
  assert(source.includes(coordinate.source), 'same pinned data snapshot');
  assert.deepEqual(Object.keys(data).sort(), Object.keys(coordinate.airports).sort());
  assert.equal(Object.keys(data).length, 10350);
  for (const [code, [name, iata]] of Object.entries(data)) {
    assert(/^[A-Z]{4}$/.test(code));
    assert(typeof name === 'string' && name.trim() && !/[\x00-\x1f\x7f]/.test(name));
    assert(iata === undefined || /^[A-Z]{3}$/.test(iata));
  }
  globalThis.DA_AIRPORT_PLACES = data;
  const { airportCity, airportIata } = await import('../src/live-flight/city.js');
  const { placeName } = await import('../src/data/airframe-words.js');
  assert.equal(airportCity('LEAL', 'ru'), 'Аликанте');
  assert.equal(airportCity('LEAL', 'en'), 'Alicante');
  assert.equal(airportCity('LEAL', 'it'), 'Alicante');
  assert.equal(airportIata('LEAL'), 'ALC');
  assert.equal(airportCity('UUEE', 'ru'), 'Москва');
  assert.equal(airportCity('EGLL', 'en'), 'London');
  assert.equal(placeName('ZZZZ', 'ru'), 'ZZZZ');
  assert.equal(airportIata('ZZZZ'), '');
  for (const code of Object.keys(data)) assert(airportCity(code, 'ru'), code);
  const { publicPageFiles, requestPath } = await import('../src/pages/routes.mjs');
  const keys = new Set();
  const eager = new Set([
    'index.html',
    'flights/index.html',
    'fleet/index.html',
    'destinations/index.html',
    'account/index.html',
    'admin/index.html',
  ]);
  for (const page of [...publicPageFiles, requestPath]) {
    const html = fs.readFileSync(page, 'utf8');
    const matches = [...html.matchAll(/airport-place-labels\.js\?v=1&r=[a-f0-9]+/g)];
    assert.equal(matches.length, eager.has(page) ? 1 : 0, page + ': only immediate consumers');
    const revision = html.match(/data-airport-revision="([a-f0-9]{16})"/)[1];
    keys.add('airport-place-labels.js?v=1&r=' + revision);
    if (matches.length) {
      assert(matches[0].index < html.indexOf('page-shell.js?'), page + ': loads before consumers');
      assert.equal(matches[0][0], 'airport-place-labels.js?v=1&r=' + revision);
    }
  }
  assert.equal(keys.size, 1, 'one shared URL');
  for (const file of [
    'booking-page.js',
    'account-page.js',
    'schedule-page.js',
    'home-board.js',
    'admin-page.js',
  ]) {
    assert(
      !fs.readFileSync(file, 'utf8').includes('DA_AIRPORT_PLACES = Object.freeze'),
      file + ': do not bundle catalogue',
    );
  }
  console.log(
    'PASS: 10,350 airport names, valid optional IATA, curated overrides and one shared script',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
