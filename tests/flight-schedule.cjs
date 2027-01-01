const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');

// TCS-PLAN-01, 02, 05, 06: the owner's flight planner in the booking service (DA-FR-183 to 186).
(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const { SCHEDULE_PATH, settleSchedule } = await import('../booking-service/schedule.js');
  const HOUR = 3600_000;
  const at = (value) => Date.parse(value + ':00Z');
  const store = memoryStore();
  const { rows } = store;
  let now = at('2026-12-20T10:00');
  const api = bookingApi({
    connect: async () => store,
    authenticate: async (token) => ({ uid: token, owner: token === 'owner' }),
    now: () => now,
  });
  const call = async (path, token, payload) => {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: payload ? 'POST' : 'GET',
        headers: {
          origin: 'https://denis7kom.github.io',
          ...(token ? { authorization: 'Bearer ' + token } : {}),
          ...(payload ? { 'content-type': 'application/json' } : {}),
        },
        body: payload ? JSON.stringify(payload) : undefined,
      }),
      { BOOKING_ORIGINS: 'https://denis7kom.github.io' },
    );
    return { status: response.status, data: await response.json() };
  };
  const send = (action, input) => call('/admin/schedule', 'owner', { action, ...input });
  const save = (input) => send('save', input);
  const route = ({ departure, arrival }) => departure + '-' + arrival;
  // Another isolate of the service may answer from its cache for 30 seconds.
  const visible = async () => {
    now += 31_000;
    return (await call('/schedule')).data.flights;
  };
  const statusOf = (id) => rows.get(SCHEDULE_PATH).flights.find((item) => item.id === id)?.status;
  const settle = (observed = true) => settleSchedule({ store, now, observed });

  const initialReads = store.reads;
  assert.deepEqual((await call('/admin/schedule', 'owner')).data, { flights: [] });
  assert.equal(store.reads - initialReads, 1, 'empty planner only reads the timetable');
  // TCS-PLAN-05: a guest and another passenger neither read nor write the planner.
  const first = {
    date: '2026-12-24',
    time: '14:00',
    departure: 'lirn',
    arrival: 'EGLL',
    aircraft: 'A320',
    callsign: 'DENIS1',
    note: 'Christmas Eve',
    status: 'published',
  };
  for (const [token, status] of [
    [undefined, 401],
    ['alice', 403],
  ]) {
    assert.equal((await call('/admin/schedule', token)).status, status);
    assert.equal(
      (await call('/admin/schedule', token, { action: 'save', ...first })).status,
      status,
    );
  }
  assert.equal(rows.size, 0);
  assert.deepEqual(await visible(), []);

  // TCS-PLAN-01: three flights in the order of time, whatever the order of entry.
  const third = { ...first, date: '2026-12-28', time: '16:00', departure: 'KJFK', arrival: 'KBOS' };
  const second = { ...first, date: '2026-12-26', time: '10:30', departure: 'EGLL' };
  await save({ ...third, aircraft: 'B738', status: 'draft' });
  await save({ ...second, arrival: 'KJFK', aircraft: 'A359', status: 'scheduled' });
  let answer = await save(first);
  assert.equal(answer.data.overlap, false);
  assert.deepEqual(answer.data.flights.map(route), ['LIRN-EGLL', 'EGLL-KJFK', 'KJFK-KBOS']);
  const [lirn, egll, kjfk] = answer.data.flights;
  assert.equal(lirn.departsAt, at('2026-12-24T14:00'));
  const moved = { ...second, id: egll.id, arrival: 'KJFK', aircraft: 'A359', status: 'scheduled' };
  answer = await save({ ...moved, date: '2026-12-23', time: '11:00' });
  assert.equal(route(answer.data.flights[0]), 'EGLL-KJFK', 'the list is reordered');
  await save({ ...moved, time: '11:00' });

  const before = structuredClone(rows.get(SCHEDULE_PATH));
  for (const [change, error] of [
    [{ departure: 'LIRX' }, 'airport'],
    [{ arrival: 'LIRN' }, 'sameAirport'],
    [{ departure: 'constructor' }, 'airport'],
    [{ time: '' }, 'time'],
    [{ time: '24:00' }, 'time'],
    [{ date: '2027-02-30' }, 'time'],
    [{ date: '2029-01-01' }, 'time'],
    [{ aircraft: 'XXXX' }, 'aircraft'],
    [{ callsign: 'A<b>' }, 'callsign'],
    [{ note: 'x'.repeat(121) }, 'invalid'],
    [{ status: 'completed' }, 'invalid'],
    [{ date: '2026-12-19' }, 'past'],
    [{ id: 'unknown' }, 'notFound'],
  ]) {
    const result = await save({ ...first, ...change });
    assert.deepEqual([result.status, result.data.error], [400, error], JSON.stringify(change));
  }
  assert.equal((await send('constructor', {})).status, 400);
  assert.deepEqual(rows.get(SCHEDULE_PATH), before, 'nothing is saved');
  const twin = await save({ ...first, time: '15:00', departure: 'LIRF', status: 'draft' });
  assert.equal(twin.data.overlap, true, 'saved with a warning');
  const twinId = twin.data.flights.find(({ departure }) => departure === 'LIRF').id;
  assert.equal((await send('remove', { id: twinId })).data.flights.length, 3);

  rows.set('flightChecklists/current', { sheets: [{ id: 'obsolete', signed: { at: now } }] });
  const get = store.get;
  let timetables = 0;
  store.get = async (path) => {
    if (path === SCHEDULE_PATH) timetables++;
    return get(path);
  };
  await visible();
  assert.equal(timetables, 1, 'signed checklist and publication share the timetable');
  store.get = get;
  rows.delete('flightChecklists/current');
  // TCS-PLAN-02: only published flights are public, without the callsign and the note.
  assert.deepEqual(await visible(), [
    {
      id: lirn.id,
      departsAt: lirn.departsAt,
      departure: 'LIRN',
      arrival: 'EGLL',
      aircraft: 'A320',
      status: 'published',
      bookable: true,
    },
  ]);
  await save({ ...moved, status: 'published' });
  assert.deepEqual((await visible()).map(route), ['LIRN-EGLL', 'EGLL-KJFK']);
  await save(moved);
  assert.deepEqual((await visible()).map(route), ['LIRN-EGLL']);

  // Far from every flight the minute task reads one document and writes nothing.
  store.reads = 0;
  assert.equal(await settle(), 'idle');
  assert.equal(store.reads, 1);

  // Two hours late and on another type: the same flight, recognised at departure.
  now = at('2026-12-24T16:30');
  const live = {
    id: 'live-1',
    status: 'active',
    departure: 'LIRN',
    arrival: 'EGLL',
    aircraft: 'A321',
    blockOffAt: 0,
  };
  rows.set('liveFlight/current', live);
  assert.equal(await settle(), 'unchanged', 'at the gate');
  assert.equal(
    (await save({ ...first, id: lirn.id, note: 'Late' })).status,
    200,
    'a late flight keeps its time',
  );
  rows.set('liveFlight/current', { ...live, blockOffAt: at('2026-12-24T16:00') });
  assert.equal(await settle(), 'changed');
  assert.equal(statusOf(lirn.id), 'departed');
  assert.deepEqual(await visible(), []);
  assert.equal((await save({ ...first, id: lirn.id })).data.error, 'closed');
  // It flies for 12 hours and diverts; it is never cancelled.
  for (let hour = 1; hour <= 12; hour++) {
    now += HOUR;
    assert.equal(await settle(), 'unchanged');
    assert.equal(statusOf(lirn.id), 'departed');
  }
  rows.set('liveFlight/current', {
    ...live,
    blockOffAt: at('2026-12-24T16:00'),
    arrival: 'EGKK',
    divertedFrom: 'EGLL',
    status: 'completed',
  });
  await settle();
  assert.equal(statusOf(lirn.id), 'completed');

  // A second flight of the same route planned after the first departure is another flight.
  now = at('2026-12-24T17:00');
  const again = await save({ ...first, time: '18:00' });
  const againId = again.data.flights.find(({ status }) => status === 'published').id;
  await settle();
  assert.equal(statusOf(againId), 'published');
  await send('remove', { id: againId });

  // TCS-PLAN-06: without the feed nothing is cancelled; 3 hours after the plan it is.
  now = at('2026-12-26T14:01');
  assert.equal(await settle(false), 'unchanged');
  assert.equal(statusOf(egll.id), 'scheduled');
  assert.equal(await settle(), 'changed');
  assert.equal(statusOf(egll.id), 'cancelled');
  // A departure 4 hours late is not the planned flight.
  rows.set('liveFlight/current', {
    id: 'live-2',
    status: 'active',
    departure: 'EGLL',
    arrival: 'KJFK',
    blockOffAt: at('2026-12-26T15:00'),
  });
  now = at('2026-12-26T15:01');
  await settle();
  assert.equal(statusOf(egll.id), 'cancelled');

  // The owner cancels: the mark is public until the planned departure.
  const boston = { ...third, aircraft: 'B738', id: kjfk.id };
  await save({ ...boston, status: 'published' });
  now = at('2026-12-28T11:00');
  assert.equal((await send('end', { id: kjfk.id, status: 'published' })).data.error, 'invalid');
  assert.equal((await send('end', { id: kjfk.id, status: 'completed' })).data.error, 'arrival');
  assert.equal((await send('end', { id: kjfk.id, status: 'cancelled' })).status, 200);
  assert.deepEqual(
    (await visible()).map(({ status }) => status),
    ['cancelled'],
  );
  assert.equal((await save({ ...boston, status: 'published' })).data.error, 'closed');
  now = at('2026-12-28T16:00');
  assert.deepEqual(await visible(), []);
  assert.equal(statusOf(kjfk.id), 'cancelled');

  // A cancelled flight that was only scheduled never becomes public.
  const quiet = { ...first, date: '2026-12-29', time: '09:00', status: 'scheduled' };
  answer = await save(quiet);
  const quietId = answer.data.flights.at(-1).id;
  await send('end', { id: quietId, status: 'cancelled' });
  assert.deepEqual(await visible(), []);

  // A flight that Live Flight lost stays in flight until the owner ends it.
  answer = await save({ ...quiet, date: '2026-12-30' });
  const lostId = answer.data.flights.at(-1).id;
  now = at('2026-12-30T09:10');
  rows.set('liveFlight/current', { ...live, id: 'live-3', blockOffAt: now });
  await settle();
  rows.set('flightHistory/live-3', { status: 'uncertain' });
  rows.set('liveFlight/current', { ...live, id: 'live-4', departure: 'EGLL', arrival: 'LIRF' });
  now += 5 * HOUR;
  await settle();
  assert.equal(statusOf(lostId), 'departed');
  assert.equal((await send('end', { id: lostId, status: 'completed' })).status, 200);
  assert.equal(statusOf(lostId), 'completed');

  const logs = [...rows].filter(([key]) => key.startsWith('adminLog/')).map(([, value]) => value);
  assert.ok(logs.length > 10 && logs.every(({ by }) => by === 'owner'));
  console.log('PASS: flight planner, public schedule, recognised, completed and cancelled flights');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
