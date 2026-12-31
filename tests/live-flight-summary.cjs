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
  // DA-FR-106/146/173/189/221: two known airports outside the flown-airport log.
  const { placeName } = await import('../src/data/airframe-words.js');
  const { voteRows } = await import('../src/data/vote-words.js');
  const { passFacts } = await import('../src/booking/boarding-pass.js');
  const { airports } = await import('../src/data/airports.js');
  assert(
    !airports.some(([code]) => ['LEMG', 'GMMX'].includes(code)),
    'do not invent flown airports',
  );
  for (const [language, malaga, marrakech] of [
    ['ru', 'Малага', 'Марракеш'],
    ['en', 'Málaga', 'Marrakech'],
    ['it', 'Malaga', 'Marrakech'],
  ]) {
    assert.equal(airportCity('LEMG', language), malaga);
    assert.equal(airportCity('GMMX', language), marrakech);
    assert.equal(placeName('LEMG', language), malaga + ' (LEMG)');
    assert.equal(placeName('GMMX', language), marrakech + ' (GMMX)');
    assert.deepEqual(
      voteRows(
        {
          options: [
            { airport: 'LEMG', votes: 2 },
            { airport: 'GMMX', votes: 1 },
          ],
          closed: false,
        },
        language,
      ).map(({ place }) => place),
      [malaga + ' (LEMG)', marrakech + ' (GMMX)'],
    );
    const pass = passFacts(
      {
        id: 'fixture',
        reference: 'a1b2c3d4-0000-4000-8000-000000000001',
        callsign: 'TEST',
        aircraft: 'A321',
        departure: 'LEMG',
        arrival: 'GMMX',
        seat: '12A',
        cabin: 'economy',
        passenger: 'Test Passenger',
        filedMinutes: 120,
        totalCents: 0,
        confirmedAt: Date.UTC(2026, 11, 31),
      },
      language,
    );
    assert.deepEqual([pass.from, pass.to], [malaga, marrakech]);
    assert.equal(placeName('ZZZZ', language), 'ZZZZ');
  }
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
