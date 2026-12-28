const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// TCS-NET-01: the airports of the log and the routes between them.
(async () => {
  const { network, routesOf } = await import('../src/flight-log/routes.ts');
  const { flights } = await import('../src/data/flights.js');
  const { airports, links } = network(
    routesOf(
      [
        { from: 'LIRF', to: 'KJFK', demo: true },
        { from: 'KATL', to: 'PHNL' },
        { from: 'KLAX', to: 'PHNL', demo: true },
      ],
      [
        { departure: 'KJFK', arrival: 'LIRF' },
        { departure: 'LIRF', arrival: 'KJFK' },
        { departure: 'LIRF', arrival: '' },
        { departure: 'LIRF', arrival: 'LIRF' },
        { departure: 'LIRF', arrival: 'EGLL' },
      ],
    ),
  );
  assert.deepEqual(
    links.map(({ from, to, sample, flights: count, index }) => [from, to, sample, count, index]),
    [
      ['LIRF', 'KJFK', false, 2, 0],
      ['KATL', 'PHNL', false, 1, 1],
      ['KLAX', 'PHNL', true, 0, 2],
      ['LIRF', 'EGLL', false, 1, null],
    ],
  );
  assert.deepEqual(
    airports.map(({ code, routes }) => code + routes),
    ['LIRF2', 'PHNL2', 'EGLL1', 'KATL1', 'KJFK1', 'KLAX1'],
  );
  assert.deepEqual(network([]), { airports: [], links: [] });

  // The flights of the section: the examples are never shown as flown.
  const own = network(routesOf(flights, []));
  assert.deepEqual(
    own.links.filter(({ sample }) => !sample).map(({ from, to }) => from + to),
    ['RJFFBIKF', 'KATLPHNL', 'VHHHZSPD'],
  );
  assert(readFileSync('vendor/LICENSES.md', 'utf8').includes('d3-force'));
  console.log('PASS: network of the airports of the log');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
