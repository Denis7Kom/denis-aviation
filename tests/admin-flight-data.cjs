const assert = require('node:assert/strict');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const flight = '11111111-1111-4111-8111-111111111111';
  const rows = new Map([['liveFlight/current', { id: flight, callsign: 'DENIS1' }]]);
  const store = {
    get: async (path) => rows.get(path) ?? null,
    transaction: async (run) => {
      const tx = {
        get: async (...paths) => paths.map((path) => rows.get(path) ?? null),
        create: (path, data) => ({ action: 'create', path, data }),
        update: (path, data) => ({ action: 'update', path, data }),
        delete: (path) => ({ action: 'delete', path }),
      };
      const { result, writes } = await run(tx);
      for (const write of writes) {
        if (write.action === 'delete') rows.delete(write.path);
        else rows.set(write.path, write.data);
      }
      return result;
    },
  };
  let time = 1000;
  const api = bookingApi({
    connect: async () => store,
    authenticate: async (token) => ({ uid: token, owner: token === 'owner' }),
    now: () => time,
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
  const logs = () => [...rows].filter(([key]) => key.startsWith('adminLog/')).map(([, v]) => v);

  // TCS-ADM-01: nothing is public before the administrator enters values.
  assert.deepEqual((await call('/flight-manual')).data, {});

  // Non-administrators are denied and nothing is stored.
  assert.equal((await call('/admin/flight-data', 'alice', { note: 'x' })).status, 403);
  assert.equal(rows.has('liveFlightManual/current'), false);

  // The owner saves values; visitors read them, bound to the current flight.
  time = 2000;
  const saved = await call('/admin/flight-data', 'owner', {
    estimatedArrival: '17:20',
    note: 'Slot delay',
    status: ' Boarding   open ',
    nextFlight: 'DENIS2',
    phase: 'cruise',
    altitude: 99999,
  });
  assert.equal(saved.status, 200);
  time = 20_000;
  const publicValue = (await call('/flight-manual')).data;
  assert.deepEqual(publicValue, {
    flightId: flight,
    estimatedArrival: '17:20',
    status: 'Boarding open',
    note: 'Slot delay',
    nextFlight: 'DENIS2',
    updatedAt: 2000,
  });
  assert.equal('phase' in publicValue || 'altitude' in publicValue, false, 'no telemetry fields');
  assert.equal(logs().length, 1);
  assert.equal(logs()[0].by, 'owner');
  assert.equal(logs()[0].at, 2000);

  // Invalid time is rejected; nothing changes.
  assert.equal(
    (await call('/admin/flight-data', 'owner', { estimatedArrival: '25:99' })).status,
    400,
  );
  assert.equal(logs().length, 1);

  // A different current flight hides the old values.
  rows.set('liveFlight/current', { id: '22222222-2222-4222-8222-222222222222' });
  time = 40_000;
  assert.deepEqual((await call('/flight-manual')).data, {});
  rows.set('liveFlight/current', { id: flight });

  // Reset removes the values and is logged with the previous ones.
  time = 60_000;
  assert.equal((await call('/admin/flight-data', 'owner', { reset: true })).data.saved, false);
  assert.equal(rows.has('liveFlightManual/current'), false);
  assert.equal(logs().length, 2);
  assert.equal(logs()[1].previous.note, 'Slot delay');
  time = 80_000;
  assert.deepEqual((await call('/flight-manual')).data, {});
  // Without a current flight the service refuses with one code, and the page names that cause (#420).
  rows.delete('liveFlight/current');
  time = 100_000;
  const refused = await call('/admin/flight-data', 'owner', { note: 'Slot delay' });
  assert.equal(refused.status, 400);
  const page = await import('../src/admin/flight-data.js');
  assert.equal(page.refusalNote(refused.data.error), 'flightNone');
  assert.equal(page.refusalNote('denied'), 'denied');
  assert.equal(page.refusalNote(undefined), 'saveFailed');
  for (const value of ['', ' 17:20 ', '00:00', '23:59']) assert.equal(page.isClock(value), true);
  for (const value of ['25:70', '9:30', 'soon']) assert.equal(page.isClock(value), false);
  rows.set('liveFlight/current', { id: flight });

  // TCS-BOOK-12: only the owner saves a discount of 0 to 100 percent.
  assert.equal((await call('/admin/settings', 'owner')).data.discountPercent, 100);
  assert.equal((await call('/admin/settings', 'guest', { discountPercent: 50 })).status, 403);
  for (const discountPercent of [101, -1, 2.5, '50'])
    assert.equal((await call('/admin/settings', 'owner', { discountPercent })).status, 400);
  for (const discountPercent of [50, 0, 100]) {
    assert.equal((await call('/admin/settings', 'owner', { discountPercent })).status, 200);
    assert.equal((await call('/admin/settings', 'owner')).data.discountPercent, discountPercent);
  }

  console.log(
    'PASS: manual flight data, labelled public values, no telemetry, reset and audit log',
  );
})();
