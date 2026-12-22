const assert = require('node:assert/strict');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const { quoteFare } = await import('../booking-service/fare.js');
  const { filedMinutes, vatsimPlan } = await import('../booking-service/vatsim.js');
  const { OWNER_CID } = await import('../src/live-flight/state.js');
  const now = Date.parse('2026-12-20T12:00:00Z');
  const stamp = (value) => new Date(value).toISOString();
  const flight = {
    id: 'b0b12c34-6d78-4123-a4f6-fabc123defab',
    status: 'active',
    phase: 'pushback',
    boardingClosed: false,
    telemetryTime: now,
    callsign: 'TEST72',
    departure: 'UUEE',
    arrival: 'LIRF',
    aircraft: 'B77W',
  };
  const pilot = (plan, overrides = {}) => ({
    cid: OWNER_CID,
    callsign: 'TEST72',
    last_updated: stamp(now),
    logon_time: stamp(now - 600_000),
    latitude: 55.97,
    longitude: 37.41,
    altitude: 650,
    groundspeed: 0,
    heading: 120,
    flight_plan: { departure: 'UUEE', arrival: 'LIRF', aircraft_short: 'B77W', ...plan },
    ...overrides,
  });
  const feed = (pilots, time = now) => ({ general: { update_timestamp: stamp(time) }, pilots });

  // Frame A: fare formula, one rounding, seat and class factors.
  const seat = { cabin: 'business', attributes: ['window', 'extraLegroom'] };
  const fare = quoteFare('UUEE', 'LIRF', seat, 120);
  assert.equal(fare.filedMinutes, 120);
  assert.equal(fare.totalCents, 0);
  assert.equal(fare.discountCents, fare.fareCents);
  const distance = quoteFare('UUEE', 'LIRF', { cabin: 'economy', attributes: [] }, 1);
  const time = quoteFare('UUEE', 'LIRF', { cabin: 'economy', attributes: [] }, 301);
  assert.equal(time.fareCents - distance.fareCents, 300 * 50);
  const { airports } = require('../booking-service/airport-coordinates.json');
  const rad = Math.PI / 180;
  const [la, lo] = airports.UUEE;
  const [lb, lp] = airports.LIRF;
  const km =
    6371.0088 *
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin(((lb - la) * rad) / 2) ** 2 +
          Math.cos(la * rad) * Math.cos(lb * rad) * Math.sin(((lp - lo) * rad) / 2) ** 2,
      ),
    );
  assert.equal(
    fare.fareCents,
    Math.round((km * 7 + 120 * 50) * 3 * 1.2),
    'time component is added before class and seat factors, one rounding',
  );
  for (const minutes of [0, -1, 1441, 1.5, '120', null, undefined, NaN])
    assert.equal(quoteFare('UUEE', 'LIRF', seat, minutes), null, String(minutes));
  assert.notEqual(quoteFare('UUEE', 'LIRF', seat, 1440), null);

  // Frame B: filed plan partitions.
  const minutes = (plan, overrides, time = now) =>
    filedMinutes(feed([pilot(plan, overrides)]), flight, time);
  assert.equal(minutes({ enroute_time: '0200' }), 120);
  assert.equal(minutes({ enroute_time: '0001' }), 1);
  assert.equal(minutes({ enroute_time: '2400' }), 1440);
  for (const bad of ['0000', '2401', '2500', '', 'abc', '12', 7, null, undefined])
    assert.equal(minutes({ enroute_time: bad }), null, String(bad));
  assert.equal(minutes({ enroute_time: '0200', arrival: 'LIML' }), null);
  assert.equal(minutes({ enroute_time: '0200', departure: 'UUDD' }), null);
  assert.equal(minutes({ enroute_time: '0200' }, { callsign: 'OTHER1' }), null);
  assert.equal(minutes({ enroute_time: '0200' }, { cid: 42 }), null);
  assert.equal(minutes({ enroute_time: '0200' }, { last_updated: stamp(now - 120_000) }), null);
  assert.equal(filedMinutes(null, flight, now), null);
  assert.equal(
    filedMinutes(
      feed([pilot({ enroute_time: '0200' }), pilot({ enroute_time: '0300' })]),
      flight,
      now,
    ),
    null,
    'two entries for the owner are ambiguous',
  );

  // A planned flight: the filed plan of the owner who is not connected yet (#224).
  const prefile = (plan) => ({
    ...feed([]),
    prefiles: [
      {
        cid: OWNER_CID,
        callsign: 'TEST72',
        flight_plan: {
          departure: 'UUEE',
          arrival: 'LIRF',
          aircraft_short: 'B77W',
          deptime: '1500',
          enroute_time: '0410',
          ...plan,
        },
      },
    ],
  });
  assert.equal(filedMinutes(prefile(), flight, now), 250);
  assert.equal(filedMinutes(prefile({ enroute_time: '' }), flight, now), null);
  assert.equal(filedMinutes(prefile({ aircraft_short: 'A320' }), flight, now), null);
  assert.equal(filedMinutes(prefile({ arrival: 'LIML' }), flight, now), null);
  assert.equal(filedMinutes({ ...feed([]), prefiles: [] }, flight, now), null, 'plan withdrawn');

  // Cache: one read per 15 seconds, failures are cached and recover later.
  let reads = 0;
  let broken = false;
  let clock = now;
  const read = vatsimPlan({
    readFeedData: async () => {
      reads += 1;
      if (broken) throw new Error('down');
      return feed([pilot({ enroute_time: '0200' }, { last_updated: stamp(clock) })], clock);
    },
  });
  assert.equal(await read(flight, clock), 120);
  assert.equal(await read(flight, clock + 14_000), 120);
  assert.equal(reads, 1);
  clock = now + 15_000;
  broken = true;
  assert.equal(await read(flight, clock), null);
  assert.equal(await read(flight, clock + 1_000), null);
  assert.equal(reads, 2);
  broken = false;
  clock = now + 30_000;
  assert.equal(await read(flight, clock), 120);
  assert.equal(reads, 3);

  // Frame C: the service closes registration without a valid plan and ignores client input.
  const documents = new Map([['liveFlight/current', flight]]);
  const connect = async () => ({
    get: async (path) => documents.get(path) ?? null,
    listDocuments: async () => [],
    transaction: async (run) => {
      const tx = {
        get: async (...paths) => paths.map((path) => documents.get(path) ?? null),
        create: (path, data) => ({ path, data }),
      };
      const { result, writes } = await run(tx);
      for (const { path, data } of writes) documents.set(path, data);
      return result;
    },
  });
  const create = (plan) =>
    bookingApi({ connect, authenticate: async (token) => token, now: () => now, plan });
  const env = { BOOKING_ORIGINS: 'https://denis7kom.github.io' };
  const callWith = (api) => async (path, user, payload) => {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: payload ? 'POST' : 'GET',
        headers: {
          origin: 'https://denis7kom.github.io',
          ...(user ? { authorization: 'Bearer ' + user } : {}),
          ...(payload ? { 'content-type': 'application/json' } : {}),
        },
        body: payload ? JSON.stringify(payload) : undefined,
      }),
      env,
    );
    return { status: response.status, data: await response.json() };
  };
  const call = callWith(create(async () => 120));
  const available = await call('/availability');
  assert.equal(available.status, 200);
  const select = {
    ...available.data.itinerary,
    flight: flight.id,
    cabin: 'comfort',
    seat: '25A',
    duration: 1,
    fareCents: 1,
  };
  const quote = await call('/quote', 'anna', select);
  assert.equal(quote.status, 200);
  assert.equal(quote.data.filedMinutes, 120);
  assert.equal(
    quote.data.fareCents,
    quoteFare(
      'UUEE',
      'LIRF',
      { cabin: 'comfort', attributes: ['window', 'exit', 'extraLegroom'] },
      120,
    ).fareCents,
    'client duration and fare are ignored',
  );
  assert.equal(quote.data.totalCents, 0);
  const { boardingClosed, ...waiting } = flight;
  documents.set('liveFlight/current', {
    ...waiting,
    status: 'planned',
    phase: 'unknown',
    telemetryTime: now - 3 * 3600_000,
    departsAt: now + 3 * 3600_000,
  });
  const early = await callWith(create(async () => 120))('/reservations', 'boris', {
    ...select,
    seat: '25C',
    operation: '910b6ce9-ae5d-4c8b-97a9-dfbca428d029',
    nickname: 'Boris',
  });
  assert.equal(early.status, 200, 'a seat on a planned flight');
  assert.equal(early.data.id, flight.id);
  documents.set('liveFlight/current', flight);

  const closedCall = callWith(create(async () => null));
  documents.delete('reservationFlights/' + flight.id);
  for (const [path, user, data] of [
    ['/availability'],
    ['/quote', 'anna', select],
    [
      '/reservations',
      'anna',
      { ...select, operation: '910b6ce9-ae5d-4c8b-97a9-dfbca428d028', nickname: 'Anna' },
    ],
  ]) {
    const result = await closedCall(path, user, data);
    assert.equal(result.status, 409, path);
    assert.equal(result.data.error, 'noPlan', path);
  }
  assert.equal(
    [...documents.keys()].filter((path) => path.startsWith('reservationUsers/anna/tickets')).length,
    0,
    'no ticket without a plan',
  );
  console.log('PASS: fare with filed duration, plan partitions, cache and closed registration');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
