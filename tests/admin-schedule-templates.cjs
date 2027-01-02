const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');

async function main() {
  const { bookingApi } = await import('../booking-service/worker.js');
  const { TEMPLATES_PATH } = await import('../booking-service/flight-templates.js');
  const { SCHEDULE_PATH } = await import('../booking-service/schedule.js');
  const { quoteFare, estimatedMinutes } = await import('../booking-service/fare.js');
  const { skyclubSeatPrice } = await import('../src/data/skyclub-economy.js');
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const now = Date.parse('2027-01-02T10:00:00Z');
  const store = memoryStore({
    'staff/current': { people: [{ uid: 'staff', rights: ['schedule'], name: 'Fixture' }] },
    'bookingSettings/current': { discountPercent: 25, skyclubDiscountPercent: 20 },
  });
  const api = bookingApi({
    connect: async () => store,
    authenticate: async (uid) => ({ uid, owner: uid === 'owner' }),
    now: () => now,
  });
  const env = {
    SKYCLUB_V2_ACCRUAL: 'true',
    SKYCLUB_V2_REDEMPTION: 'true',
    SKYCLUB_V2_SETTLEMENT: 'true',
  };
  const call = async (path, payload, uid = 'owner', flags = env) => {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: payload ? 'POST' : 'GET',
        headers: {
          ...(uid ? { authorization: 'Bearer ' + uid } : {}),
          'content-type': 'application/json',
        },
        body: payload ? JSON.stringify(payload) : undefined,
      }),
      flags,
    );
    return { status: response.status, data: await response.json() };
  };
  const path = '/admin/schedule-templates',
    preview = '/admin/schedule-preview';
  const template = {
    action: 'save',
    name: 'Rome to London',
    departure: 'lirf',
    arrival: 'EGLL',
    aircraft: 'A321',
    callsign: 'test1',
    note: 'private fixture',
    time: '14:30',
  };
  const draft = {
    date: '2027-01-10',
    time: '23:30',
    departure: 'LIRF',
    arrival: 'EGLL',
    aircraft: 'A321',
    callsign: 'TEST1',
    note: '',
    status: 'published',
  };
  for (const [uid, status] of [
    ['', 401],
    ['alice', 403],
    ['staff', 403],
  ]) {
    assert.equal((await call(path, null, uid)).status, status);
    assert.equal((await call(path, template, uid)).status, status);
    assert.equal((await call(preview, draft, uid)).status, status);
  }
  assert.ok(!store.rows.has(TEMPLATES_PATH));
  const reads = [];
  const get = store.get.bind(store);
  store.get = async (path) => {
    reads.push(path);
    return get(path);
  };
  assert.deepEqual((await call('/admin/schedule')).data, { flights: [] });
  assert.deepEqual(reads.splice(0), [SCHEDULE_PATH]);
  assert.deepEqual((await call(path)).data, { templates: [] });
  assert.deepEqual(reads.splice(0), [TEMPLATES_PATH]);
  assert.ok(!store.rows.has(TEMPLATES_PATH), 'list does not initialize storage');
  const commits = [];
  store.beforeCommit = (writes) => commits.push(writes.map(({ path }) => path));
  for (const extra of [
    { date: '2027-01-10' },
    { status: 'published' },
    { flight: 'x' },
    { airframe: 'x' },
    { name: '' },
    { time: '25:00' },
    { arrival: 'LIRF' },
    { aircraft: 'invalid' },
    { note: 'x'.repeat(121) },
  ])
    assert.equal((await call(path, { ...template, ...extra })).status, 400);
  assert.equal(commits.length, 0);
  const added = await call(path, template);
  assert.equal(added.status, 200);
  const item = added.data.templates[0];
  assert.deepEqual(
    Object.keys(item).sort(),
    ['id', 'name', 'departure', 'arrival', 'aircraft', 'callsign', 'note', 'time'].sort(),
  );
  assert.equal(item.departure, 'LIRF');
  assert.equal(item.callsign, 'TEST1');
  assert.deepEqual(commits, [[TEMPLATES_PATH]]);
  assert.equal(
    (await call(path, { ...template, name: 'rome TO LONDON' })).data.error,
    'templateName',
  );
  const updated = await call(path, { ...template, id: item.id, name: 'Updated', time: '' });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.templates[0].time, undefined);
  assert.equal((await call(path, { action: 'remove', id: item.id })).status, 200);
  assert.equal((await call(path, { action: 'remove', id: item.id })).data.error, 'templateGone');
  // Cross-device reads see the same saved document. Parallel transactions retain both changes.
  const concurrent = await Promise.all([
    call(path, { ...template, name: 'one' }),
    call(path, { ...template, name: 'two' }),
  ]);
  assert.deepEqual(
    concurrent.map(({ status }) => status),
    [200, 200],
  );
  assert.equal((await call(path)).data.templates.length, 2);
  for (let n = 0; n < 18; n++)
    assert.equal((await call(path, { ...template, name: 'T' + n })).status, 200);
  assert.equal((await call(path, { ...template, name: 'overflow' })).data.error, 'templateFull');
  assert.ok(commits.every((paths) => paths.length === 1 && paths[0] === TEMPLATES_PATH));
  const before = JSON.stringify([...store.rows]);
  reads.length = 0;
  commits.length = 0;
  let result = await call(preview, draft);
  assert.equal(result.status, 200, JSON.stringify(result.data));
  const { data } = result;
  const estimate = estimatedMinutes(draft.departure, draft.arrival);
  assert.equal(data.durationSource, 'estimate');
  assert.equal(data.minutes, estimate);
  assert.equal(data.arrivesAt - data.departsAt, estimate * 60000);
  assert.equal(data.discountPercent, 25);
  assert.equal(data.skyclubDiscountPercent, 20);
  assert.deepEqual(reads.sort(), [SCHEDULE_PATH, 'bookingSettings/current'].sort());
  const layout = resolveCabinLayout(draft.aircraft);
  for (const row of data.classes) {
    const section = layout.sections.find(({ cabin }) => cabin === row.cabin);
    assert.equal(row.seats, section.rows.flatMap(({ blocks }) => blocks.flat()).length);
    const seat = { cabin: row.cabin, attributes: [] };
    const fare = quoteFare(draft.departure, draft.arrival, seat, estimate, 25);
    const sm = skyclubSeatPrice(seat, estimate, 0, 20);
    assert.equal(row.fareCents, fare.fareCents);
    assert.equal(row.totalCents, fare.totalCents);
    assert.equal(row.baseSm, sm.baseSm);
    assert.equal(row.sm, sm.sm);
  }
  assert.equal(JSON.stringify([...store.rows]), before);
  assert.equal(commits.length, 0);
  assert.equal((await call(preview, { ...draft, date: '2027-02-31' })).status, 400);
  assert.equal((await call(preview, { ...draft, date: '2026-12-31' })).data.error, 'past');
  const id = 'aaaaaaaa-1111-2222-3333-444444444444';
  store.rows.set(SCHEDULE_PATH, {
    flights: [{ ...draft, id, status: 'draft', departsAt: data.departsAt, blockMinutes: 205 }],
  });
  result = await call(preview, { ...draft, id });
  assert.equal(result.status, 200);
  assert.equal(result.data.durationSource, 'briefing');
  assert.equal(result.data.minutes, 205);
  assert.equal(result.data.legacyMinutes, estimate);
  assert.equal(result.data.skyclubMinutes, 205);
  result = await call(preview, { ...draft, id, aircraft: 'A320' });
  assert.equal(result.data.durationSource, 'estimate');
  store.rows.set(SCHEDULE_PATH, {
    flights: [{ ...draft, id, status: 'published', departsAt: data.departsAt }],
  });
  assert.equal((await call(preview, { ...draft, id })).data.error, 'previewUnavailable');
  const legacy = await call(preview, draft, 'owner', { CABIN_LAYOUT_V6: 'false' });
  assert.equal(legacy.data.layoutVersion, 5);
  assert.equal(legacy.data.skyclubDiscountPercent, undefined);
  assert.equal(legacy.data.overlap, true);
  store.rows.set('fleet/current', {
    aircraft: [{ id: 'airframe', aircraft: 'A321', registration: 'FIXTURE', location: 'EGLL' }],
  });
  reads.length = 0;
  result = await call(preview, { ...draft, airframe: 'airframe' });
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.away, 'EGLL');
  assert.deepEqual(
    reads.sort(),
    [SCHEDULE_PATH, 'bookingSettings/current', 'fleet/current'].sort(),
  );
  assert.equal(commits.length, 0);
  console.log(
    'PASS: owner-only private templates, bounded transactional CRUD, read-only preview, authoritative class/fare/duration and read budgets',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
