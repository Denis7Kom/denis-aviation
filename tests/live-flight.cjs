const assert = require('node:assert/strict');

(async () => {
  const { OWNER_CID, observeNetwork } = await import('../src/live-flight/state.js');
  const { radioFrequencies } = await import('../src/live-flight/sources.js');
  const { decodeMetar } = await import('../src/live-flight/weather.js');
  const { weatherWords } = await import('../src/live-flight/weather-words.js');
  const { recordedPilotMinutes } = await import('../src/live-flight/pilot-time.js');
  const { airports } = await import('../src/data/airports.js');
  const now = Date.parse('2026-02-01T00:15:00Z');
  const stamp = (value) => new Date(value).toISOString();
  const origin = airports.find(([code]) => code === 'UUEE');
  const destination = airports.find(([code]) => code === 'LIRF');
  const pilot = {
    cid: OWNER_CID,
    name: 'Do not publish',
    callsign: 'TEST01',
    last_updated: stamp(now),
    logon_time: stamp(now - 3600_000),
    latitude: origin[6],
    longitude: origin[7],
    altitude: 650,
    groundspeed: 0,
    heading: 120,
    flight_plan: {
      departure: 'UUEE',
      arrival: 'LIRF',
      aircraft_short: 'B77W',
      route: 'TEST1 TEST2',
      enroute_time: '0425',
    },
  };
  const payload = (pilots, time = now) => ({ general: { update_timestamp: stamp(time) }, pilots });
  const observation = (overrides = {}, when = now) =>
    observeNetwork(
      payload([{ ...pilot, ...overrides, last_updated: stamp(when) }], when),
      OWNER_CID,
      when,
    );

  assert.equal(observeNetwork(null, OWNER_CID, now).status, 'unavailable');
  assert.equal(
    observeNetwork(payload([{ name: 'Incomplete' }]), OWNER_CID, now).status,
    'unavailable',
  );
  assert.equal(observeNetwork(payload([{ ...pilot, cid: 42 }]), OWNER_CID, now).status, 'offline');
  assert.equal(observeNetwork(payload([], now - 95_000), OWNER_CID, now).status, 'stale');
  assert.equal(
    observeNetwork(payload([{ ...pilot, last_updated: stamp(now - 95_000) }]), OWNER_CID, now)
      .status,
    'stale',
  );
  assert.equal(observeNetwork(payload([], now + 60_000), OWNER_CID, now).status, 'unavailable');
  assert.equal(observeNetwork(payload([pilot, pilot]), OWNER_CID, now).status, 'unavailable');
  const live = observation();
  assert.equal(live.status, 'live');
  assert.equal(live.data.filedDuration, 265);
  assert(!Object.hasOwn(live.data, 'name') && !Object.hasOwn(live.data, 'cid'));
  const incomplete = observation({ flight_plan: null, groundspeed: '150', heading: 900 });
  assert.equal(incomplete.status, 'live');
  assert.equal(incomplete.data.arrival, null);
  assert.equal(incomplete.data.speed, null);
  assert.equal(incomplete.data.heading, null);

  const transceivers = [
    { frequency: 122_800_000 },
    { frequency: 125_250_000 },
    { frequency: 122_800_000 },
    { frequency: '122800000' },
    { frequency: 6 },
  ];
  const clients = [{ callsign: 'TEST01', transceivers }];
  assert.deepEqual(radioFrequencies(clients, live.data), [122_800_000, 125_250_000]);
  assert.deepEqual(radioFrequencies([...clients, ...clients], live.data), []);
  const duplicateCallsign = observeNetwork(payload([pilot, { ...pilot, cid: 42 }]), OWNER_CID, now);
  assert.deepEqual(radioFrequencies(clients, duplicateCallsign.data), []);
  const controllerMatch = observeNetwork(
    { ...payload([pilot]), controllers: [{ callsign: pilot.callsign }] },
    OWNER_CID,
    now,
  );
  assert.deepEqual(radioFrequencies(clients, controllerMatch.data), []);

  const current = decodeMetar(
    'METAR LIRF 312355Z 27015KT 2000 TSRA BKN030 M02/M05 Q1004 RMK SN',
    'LIRF',
    now,
  );
  assert.deepEqual(current, {
    status: 'current',
    time: Date.parse('2026-01-31T23:55:00Z'),
    temperature: -2,
    condition: 'storm',
    precipitation: 'rain',
    wind: { from: 270, speed: 8, gust: null },
    visibility: 2000,
    cloudBase: 914,
    pressure: 1004,
  });
  // TCS-WX-01: the visitor reads words, never codes.
  assert.deepEqual(weatherWords(current, 'ru'), {
    icon: 'storm',
    title: 'Погода',
    brief: 'Гроза, дождь, −2 °C',
    rows: [
      ['Небо', 'Гроза, дождь'],
      ['Температура', '−2 °C'],
      ['Ветер', '8 м/с, западный'],
      ['Видимость', '2 км'],
      ['Облака начинаются на высоте', '910 м'],
      ['Давление', '753 мм рт. ст.'],
      ['Обновлено', '23:55 UTC'],
    ],
  });
  const report = (text) => decodeMetar('LIRF 010000Z ' + text, 'LIRF', now);
  const gusts = report('VRB05G12MPS 0600 FG VV001 M00/M01 Q0998');
  assert.deepEqual(gusts.wind, { from: null, speed: 5, gust: 12 });
  assert.match(weatherWords(gusts, 'en').rows[2][1], /^5 m\/s, changing direction, gusts up to 12/);
  assert.equal(weatherWords(gusts, 'en').rows[3][1], '600 m');
  const american = report('00000KT 1 1/2SM CLR 05/01 A2992');
  assert.equal(american.visibility, 2414);
  assert.equal(american.pressure, 1013);
  assert.equal(weatherWords(american, 'ru').rows[2][1], 'Штиль');
  assert.equal(report('35010KT CAVOK 10/03 Q1020').visibility, 10_000);
  // Reports exactly as metar.vatsim.net gave them on 22.12.2026: no airport code in the text (#230).
  const morning = Date.parse('2026-12-22T04:16:40Z');
  const minsk = decodeMetar(
    '220400Z 16004MPS 0750 0650S R13L/1600N R13R/P2000 PRFG VV001 01/01 Q1012 NOSIG RMK QBB050',
    'UMMS',
    morning,
  );
  assert.deepEqual(weatherWords(minsk, 'ru').rows, [
    ['Небо', 'Туман'],
    ['Температура', '1 °C'],
    ['Ветер', '4 м/с, южный'],
    ['Видимость', '750 м'],
    ['Облака начинаются на высоте', '30 м'],
    ['Давление', '759 мм рт. ст.'],
    ['Обновлено', '04:00 UTC'],
  ]);
  const moscow = decodeMetar(
    '220400Z 16006MPS 3500 -RA BR BKN003 OVC030 01/01 Q1022 R13R/520240 NOSIG',
    'UUDD',
    morning,
  );
  assert.equal(weatherWords(moscow, 'ru').brief, 'Дождь, 1 °C');
  assert.equal(moscow.visibility, 3500);
  const bare = weatherWords(report('/////KT //// 07/05'), 'ru');
  assert.deepEqual(
    bare.rows.map(([name]) => name),
    ['Температура', 'Обновлено'],
    'unknown values are absent',
  );
  assert.equal(weatherWords({ status: 'stale' }, 'ru'), null);
  assert.equal(weatherWords({ status: 'unavailable' }, 'ru'), null);
  assert.equal(decodeMetar('LIRF 312100Z 00000KT CAVOK 10/03 Q1020', 'LIRF', now).status, 'stale');
  assert.equal(
    decodeMetar('KJFK 010000Z 00000KT CAVOK 10/03 Q1020', 'LIRF', now).status,
    'unavailable',
  );
  assert.equal(
    decodeMetar('LIRF 012499Z 00000KT CAVOK 10/03 Q1020', 'LIRF', now).status,
    'unavailable',
  );
  assert.equal(decodeMetar('LIRF 010000Z NIL', 'LIRF', now).status, 'unavailable');
  assert.equal(
    decodeMetar('LIRF 010000Z 00000KT 9999 SCT010 ///05 Q1020', 'LIRF', now).temperature,
    null,
  );
  assert.equal(
    recordedPilotMinutes([
      { start: stamp(now), end: stamp(now + 3_600_000) },
      { start: stamp(now - 1_800_000), end: stamp(now + 1_800_000) },
      { start: stamp(now + 7_200_000), end: stamp(now + 7_260_000) },
    ]),
    91,
  );
  assert.throws(() => recordedPilotMinutes([{ start: stamp(now), end: null }]), /invalid interval/);

  console.log(
    'PASS: VATSIM states, radio source boundaries, weather in words, METAR freshness and pilot-session aggregation',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
