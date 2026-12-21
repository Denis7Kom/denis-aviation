const assert = require('node:assert/strict');

(async () => {
  const { bookingApi } = await import('../booking-service/worker.js');
  const entry = (nickname, hours, reachedAt) => ({
    nickname,
    tier: 'Gold',
    durationMs: hours * 3600_000,
    reachedAt,
  });
  const rows = new Map([
    ['publicPassengers/a', entry('Anna', 12, 1)],
    ['publicPassengers/b', entry('Boris', 10, 2)],
    ['publicPassengers/c', entry('Clara', 8, 3)],
    ['publicPassengers/d', entry('Dmitri', 6, 4)],
  ]);
  const store = {
    get: async (path) => rows.get(path) ?? null,
    listDocuments: async (path) =>
      [...rows]
        .filter(([key]) => key.startsWith(path + '/'))
        .map(([key, value]) => ({ id: key.slice(path.length + 1), ...value })),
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
  const names = (result) => result.data.passengers.map((item) => item.nickname);

  // TCS-ADM-02: the owner lists club members in ranking order.
  const listed = await call('/admin/passengers', 'owner');
  assert.deepEqual(names(listed), ['Anna', 'Boris', 'Clara', 'Dmitri']);
  assert.ok(listed.data.passengers.every((item) => item.hidden === false));
  assert.equal((await call('/admin/passengers', 'a')).status, 403);
  assert.equal((await call('/admin/passengers', null)).status, 401);

  // Public top three, then hiding Anna lets Dmitri in; her data stays.
  assert.deepEqual(names(await call('/leaderboard', 'a')), ['Anna', 'Boris', 'Clara']);
  assert.equal((await call('/admin/top/hide', 'a', { id: 'a', hidden: true })).status, 403);
  assert.deepEqual(names(await call('/leaderboard', 'a')), ['Anna', 'Boris', 'Clara']);
  time = 2000;
  const hidden = await call('/admin/top/hide', 'owner', { id: 'a', hidden: true });
  assert.deepEqual(hidden.data, { id: 'a', hidden: true });
  assert.deepEqual(names(await call('/leaderboard', 'a')), ['Boris', 'Clara', 'Dmitri']);
  assert.ok(rows.has('publicPassengers/a'), 'hiding does not delete data');
  assert.equal((await call('/admin/passengers', 'owner')).data.passengers[0].hidden, true);
  const log = [...rows].filter(([key]) => key.startsWith('adminLog/'));
  assert.equal(log.length, 1);
  assert.deepEqual(
    { action: log[0][1].action, target: log[0][1].target, by: log[0][1].by, at: log[0][1].at },
    { action: 'top-hide', target: 'a', by: 'owner', at: 2000 },
  );

  // Repeating changes nothing and logs nothing; showing restores the entry.
  await call('/admin/top/hide', 'owner', { id: 'a', hidden: true });
  assert.equal([...rows].filter(([key]) => key.startsWith('adminLog/')).length, 1);
  await call('/admin/top/hide', 'owner', { id: 'a', hidden: false });
  assert.deepEqual(names(await call('/leaderboard', 'a')), ['Anna', 'Boris', 'Clara']);
  assert.equal([...rows].filter(([key]) => key.startsWith('adminLog/')).length, 2);

  // Invalid input is rejected.
  assert.equal((await call('/admin/top/hide', 'owner', { id: '../x', hidden: true })).status, 400);
  assert.equal((await call('/admin/top/hide', 'owner', { id: 'a', hidden: 'yes' })).status, 400);
  console.log(
    'PASS: owner-only club list, hide and show in the public top three, log and validation',
  );
})();
