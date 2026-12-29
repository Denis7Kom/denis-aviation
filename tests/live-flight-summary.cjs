const assert = require('node:assert/strict');

(async () => {
  const { routeProgress, flightProgress, recordedHours } =
    await import('../src/live-flight/summary.js');
  const { PHASES } = await import('../src/flight-lifecycle/phase.js');

  assert.equal(routeProgress('unknown'), null);
  assert.equal(routeProgress('nonsense'), null);
  assert.equal(routeProgress(undefined), null);
  assert.equal(routeProgress('gate'), 0);
  assert.equal(routeProgress('parked'), 1);
  const values = PHASES.slice(1).map(routeProgress);
  assert.ok(values.every((value) => value >= 0 && value <= 1));
  assert.deepEqual(
    values,
    [...values].sort((a, b) => a - b),
  );
  assert.equal(new Set(values).size, values.length);

  assert.equal(recordedHours(26678), 444);
  assert.equal(recordedHours(59), 0);
  assert.equal(recordedHours(0), 0);
  assert.equal(recordedHours(null), null);
  assert.equal(recordedHours(-1), null);
  assert.equal(recordedHours(1.5), null);

  // TCS-LIVE-07: the aircraft position decides in the air, the phase on the ground.
  assert.equal(flightProgress('cruise', 300, 100), 0.75);
  assert.equal(flightProgress(undefined, 50, 50), 0.5);
  assert.equal(flightProgress('climb', 0, 400), 0.02);
  assert.equal(flightProgress('landing', 400, 0), 0.98);
  assert.equal(flightProgress('gate', 1, 399), 0);
  assert.equal(flightProgress('parked', 399, 1), 1);
  assert.equal(flightProgress('cruise', Infinity, 100), routeProgress('cruise'));
  assert.equal(flightProgress(undefined, Infinity, Infinity), null);
  const { airportCity } = await import('../src/live-flight/city.js');
  assert.equal(airportCity('UUDD', 'ru'), 'Москва');
  assert.equal(airportCity('UUDD', 'en'), 'Moscow');
  assert.equal(airportCity('UMMS', 'ru'), 'Минск', 'a large airport outside the log');
  assert.equal(airportCity('LIRN', 'it'), 'Napoli');
  assert.equal(airportCity('UMMS', 'it'), 'Minsk');
  assert.equal(airportCity('ZZZZ', 'ru'), '');
  // TCS-LIVE-07: airports outside the pilot's log come from the full list.
  const { distanceTo, knowsAirport, learnAirports } = await import('../src/live-flight/state.js');
  const places = JSON.parse(require('node:fs').readFileSync('assets/airports.json', 'utf8'));
  const lisbon = { latitude: 38.774, longitude: -9.134 };
  assert.equal(knowsAirport('LPPR'), false, 'pick another airport outside the log');
  assert.equal(distanceTo('LPPR', lisbon), Infinity);
  learnAirports(places);
  assert(Math.abs(distanceTo('LPPR', lisbon) - 149) < 3, 'Lisbon to Porto');
  const home = require('node:fs').readFileSync('index.html', 'utf8');
  const tiles = home.slice(home.indexOf('data-flight-tiles'), home.indexOf('data-flight-manual'));
  assert.equal(tiles.split('data-telemetry=').length - 1, 3, 'the model stands under the callsign');
  const idle = home.slice(home.indexOf('data-flight-idle'), home.indexOf('data-flight-route'));
  assert.match(idle, /requests\.html#new-request/);
  assert.match(idle, /destinations\/#logbook/);

  console.log('PASS: route progress by phase and whole recorded pilot hours');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
