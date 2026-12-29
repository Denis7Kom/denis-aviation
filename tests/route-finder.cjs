const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-RTE-01, 02: the choice of a route with where2fly (DA-FR-213, 215).
(async () => {
  const world = await bookingWorld();
  const { searchAirports } = await import('../booking-service/where2fly.js');
  const { aircraftClass } = await import('../booking-service/route-finder.js');
  const least = { departure: 'eGLL', aircraft: 'A321', shortest: '2', longest: '4' };
  const airport = (icao, input = {}) => ({ icao, name: icao, distanceNm: 1300, ...input });
  const w = world();
  w.env = { WHERE2FLY_KEY: 'top-secret' };
  let asked = [];
  let answer = [];
  w.where2fly = async (question, key) => {
    asked.push([question, key]);
    if (answer instanceof Error) throw answer;
    return answer;
  };
  const ask = (input, user = 'owner') => w.call('/admin/routes', user, { ...least, ...input });

  // TCS-RTE-01.
  assert.deepEqual((await ask()).data, { departure: 'EGLL', aircraft: 'A321', routes: [] });
  const size = ['medium_airport', 'large_airport'];
  assert.deepEqual(asked.pop(), [
    {
      ...{ departure: 'EGLL', codeletter: 'JM', airtimeMin: 2, airtimeMax: 4 },
      destinations: { continents: null, countries: null, states: null },
      ...{ destinationAirportSize: size, limit: 30 },
    },
    'top-secret',
  ]);
  const every = { controllers: true, event: true, popular: false, weather: 'fog', area: 'EU' };
  await ask({ ...every, aircraft: 'B77W', shortest: '6,5', longest: '12' });
  const [[full]] = asked.splice(0);
  assert.deepEqual(full.scores, { VATSIM_ATC: 1, VATSIM_EVENT: 1, METAR_FOGGY: 1 });
  assert.deepEqual([full.codeletter, full.airtimeMin, full.airtimeMax], ['JL', 6.5, 12]);
  assert.deepEqual(full.destinations, { continents: ['EU'], countries: null, states: null });
  await ask({ area: 'domestic', weather: 'calm' });
  const [[calm]] = asked.splice(0);
  assert.equal(calm.destinations.countries, 'Domestic');
  assert.ok(Object.values(calm.scores).every((value) => value === -1));
  for (const [input, error] of [
    [{ departure: 'ZZZZ' }, 'airport'],
    [{ departure: '__proto__' }, 'airport'],
    [{ aircraft: 'CONC' }, 'aircraft'],
    [{ shortest: '4' }, 'hours'],
    [{ longest: '21' }, 'hours'],
    [{ longest: 'long' }, 'hours'],
    [{ area: 'XX' }, 'invalid'],
    [{ weather: 'constructor' }, 'invalid'],
  ])
    assert.equal((await ask(input)).data.error, error, JSON.stringify(input));
  assert.equal((await ask({}, 'anna')).status, 403);
  assert.equal((await w.call('/admin/routes', undefined, least)).status, 401);
  assert.equal((await w.call('/admin/routes', 'owner')).status, 404);
  assert.equal(asked.length, 0, 'wrong values and other people ask nothing');
  const classes = {
    C172: 'GA',
    E170: 'JS',
    E190: 'JM',
    B752: 'JML',
    A339: 'JL',
    MD11: 'JL',
    B748: 'JXL',
  };
  for (const [type, name] of Object.entries(classes)) assert.equal(aircraftClass(type), name);

  // TCS-RTE-02.
  w.rows.set('flightLog/current', { flights: [{ departure: 'LIRN', arrival: 'EGLL' }] });
  answer = [
    airport('LGAV', {
      airtime: 3.2,
      scores: [{ reason: 'VATSIM_ATC' }, { reason: 'VATSIM_ATC' }, { reason: '<b>' }],
    }),
    airport('LIRN', { distanceNm: 880.4 }),
    airport('XXXX'),
    airport('EGLL'),
    null,
  ];
  const { routes } = (await ask()).data;
  assert.deepEqual(routes, [
    {
      ...{ airport: 'LGAV', name: 'LGAV', distance: 1300, minutes: 192 },
      ...{ reasons: ['VATSIM_ATC'], fresh: true },
    },
    { airport: 'LIRN', name: 'LIRN', distance: 880, minutes: 0, reasons: [], fresh: false },
  ]);
  const only = (await ask({ unvisited: true })).data.routes;
  assert.deepEqual(
    only.map((route) => route.airport),
    ['LGAV'],
  );

  // The real client over an answer of the network.
  const real = globalThis.fetch;
  w.where2fly = searchAirports;
  const network = async (run) => {
    const calls = [];
    globalThis.fetch = async (url, options) => {
      calls.push([String(url), options]);
      return run();
    };
    const result = await ask();
    globalThis.fetch = real;
    assert.ok(!JSON.stringify(result).includes('top-secret'));
    return { ...result, calls };
  };
  const reply = (body, status = 200) =>
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  const good = await network(() => reply({ data: { arrivals: answer } }));
  assert.equal(good.data.routes.length, 2);
  const [[url, options]] = good.calls;
  assert.equal(new URL(url).href, 'https://where2fly.today/api/search');
  assert.equal(options.headers.authorization, 'Bearer top-secret');
  assert.equal(JSON.parse(options.body).departure, 'EGLL');
  for (const [run, error] of [
    [() => reply({}, 401), 'key'],
    [() => reply({}, 403), 'key'],
    [() => reply({}, 429), 'busy'],
    [() => reply({}, 500), 'down'],
    [() => reply('<html>'), 'down'],
    [() => reply({ data: {} }), 'down'],
    [() => Promise.reject(new TypeError('network')), 'down'],
  ])
    assert.equal((await network(run)).data.error, 'where2fly-' + error);
  assert.deepEqual((await network(() => reply({}, 404))).data.routes, []);
  w.env = {};
  const closed = await network(() => reply({}));
  assert.deepEqual([closed.data.error, closed.calls.length], ['where2fly-noKey', 0]);

  // TCS-RTE-03: while where2fly is not connected, the banner and the closed form go together (#422).
  const page = require('node:fs').readFileSync('admin/index.html', 'utf8');
  const form = page.match(/<form[^>]*data-routes-form[^>]*>/)[0];
  assert.equal(page.includes('admin-off-banner'), /\sinert\b/.test(form));
  console.log('PASS: routes of where2fly are asked, filtered and its failures are told');
})();
