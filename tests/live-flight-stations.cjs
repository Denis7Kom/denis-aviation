const assert = require('node:assert/strict');

// TCS-LIVE-10: controllers on air and ATIS of an airport.
(async () => {
  const { airportAtis, airportControllers } = await import('../src/live-flight/stations.js');
  const station = (callsign, frequency, facility) => ({
    callsign,
    frequency,
    facility,
    name: 'Do not publish',
  });
  const atis = (callsign, atis_code, text_atis) => ({
    callsign,
    atis_code,
    text_atis,
    frequency: '125.805',
  });
  const feed = {
    controllers: [
      station('EDDM_NH_APP', '128.030', 5),
      station('EDDM_S_TWR', '120.500', 4),
      station('EDDM__TWR', '118.700', 4),
      station('EDDM_1_GND', '121.780', 3),
      station('EDDM_2_GND', '121.780', 3),
      station('EDDM_CTR', '131.225', 6),
      station('EDDM_OBS', '199.998', 0),
      station('EDDM_DEL', '199.998', 2),
      station('JFK_TWR', '119.100', 4),
      station('JFK_DEP', '135.900', 5),
      station('SY_TWR', '120.500', 4),
      station('EYVI_TWR', '118.205', 4),
      {},
      null,
    ],
    atis: [
      atis('EDDM_A_ATIS', 'P', ['EDDM ARR', ' P ']),
      atis('EDDM_D_ATIS', 'D', ['EDDM DEP D']),
      atis('EYVI_ATIS', null, ['EYVI ATIS', '1120Z']),
      atis('LIRF_ATIS', 'K', null),
      null,
    ],
  };
  assert.deepEqual(airportControllers(feed, 'EDDM'), [
    { position: 'GND', frequency: '121.780' },
    { position: 'TWR', frequency: '118.700' },
    { position: 'TWR', frequency: '120.500' },
    { position: 'APP', frequency: '128.030' },
  ]);
  assert.deepEqual(airportControllers(feed, 'KJFK'), [
    { position: 'TWR', frequency: '119.100' },
    { position: 'DEP', frequency: '135.900' },
  ]);
  assert.deepEqual(airportControllers(feed, 'YSSY'), [{ position: 'TWR', frequency: '120.500' }]);
  assert.deepEqual(airportControllers(feed, 'LIRF'), []);
  assert.deepEqual(airportControllers(null, 'LIRF'), []);
  assert.deepEqual(airportControllers(feed, null), []);

  assert.deepEqual(airportAtis(feed, 'EDDM', true), {
    code: 'P',
    frequency: '125.805',
    text: 'EDDM ARR P',
  });
  assert.equal(airportAtis(feed, 'EDDM', false).code, 'D');
  assert.deepEqual(airportAtis(feed, 'EYVI', true), {
    code: '',
    frequency: '125.805',
    text: 'EYVI ATIS 1120Z',
  });
  assert.equal(airportAtis(feed, 'LIRF', true), null, 'no text');
  assert.equal(airportAtis({}, 'LIRF', true), null);
  console.log('PASS: controllers on air and ATIS of an airport');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
