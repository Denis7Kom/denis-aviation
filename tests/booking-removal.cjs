const assert = require('node:assert/strict');

(async () => {
  const { firestore } = await import('../booking-service/firestore.js');
  const originalFetch = global.fetch;
  const originalNow = Date.now;
  const root = 'projects/demo/databases/(default)/documents';
  const owner = `${root}/reservationUsers/alice`;
  const ticket = `${owner}/tickets/ref`;
  const contact = `${root}/reservationContacts/ref`;
  const booking = `${root}/reservationBookings/ref`;
  const operation = `${owner}/operations/op`;
  const seat = `${root}/reservationFlights/flight/seats/1A`;
  const auditId = 'admin-sm-aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
  const walletEvent = owner + '/walletEvents/' + auditId;
  const walletNotice = root + '/walletNotices/0000000000000001';
  const audit = root + '/adminLog/' + auditId;
  let now = 1_000_000;
  Date.now = () => now;
  const store = firestore({ project: 'demo', token: 'test' });

  function fixture({ failAt = 0, conflictAt = 0 } = {}) {
    const rows = new Map(
      [ticket, contact, booking, operation, seat, walletEvent, walletNotice, audit].map((path) => [
        path,
        { name: path, fields: {}, updateTime: 'initial' },
      ]),
    );
    rows.get(walletEvent).fields = {
      action: { stringValue: 'admin-adjustment' },
      noticeVersion: { integerValue: '1' },
    };
    rows.get(ticket).fields = { id: { stringValue: 'flight' }, seat: { stringValue: '1A' } };
    rows.get(seat).fields = Object.fromEntries(
      Object.entries({ seat: '1A', uid: 'alice', name: 'Alice' }).map(([key, stringValue]) => [
        key,
        { stringValue },
      ]),
    );
    const commits = [];
    let version = 0;
    const error = (code, status) => Response.json({ error: { status: code } }, { status });
    global.fetch = async (url, options) => {
      const path = new URL(url).pathname.replace('/v1/', '');
      if (options.method === 'GET') {
        if (new URL(url).searchParams.has('pageSize')) {
          return Response.json({
            documents: [...rows.values()].filter((row) => {
              const prefix = `${path}/`;
              return row.name.startsWith(prefix) && !row.name.slice(prefix.length).includes('/');
            }),
          });
        }
        return rows.has(path) ? Response.json(rows.get(path)) : error('NOT_FOUND', 404);
      }
      assert.equal(path, `${root}:commit`);
      const { writes } = JSON.parse(options.body);
      commits.push(writes);
      if (commits.length === failAt) return error('UNAVAILABLE', 503);
      if (commits.length === conflictAt) return error('FAILED_PRECONDITION', 400);
      // A conditional commit changes no documents if any precondition fails.
      for (const write of writes) {
        const name = write.update?.name ?? write.delete;
        const row = rows.get(name);
        const check = write.currentDocument;
        if (
          check &&
          ('exists' in check ? check.exists !== Boolean(row) : check.updateTime !== row?.updateTime)
        )
          return error('FAILED_PRECONDITION', 400);
      }
      const writeResults = writes.map((write) => {
        if (write.delete) {
          rows.delete(write.delete);
          return {};
        }
        const name = write.update.name;
        const updateTime = `2026-01-01T00:00:${String(++version).padStart(2, '0')}Z`;
        const fields = { ...rows.get(name)?.fields, ...write.update.fields };
        for (const key of write.updateMask?.fieldPaths ?? [])
          if (!write.update.fields[key]) delete fields[key];
        rows.set(name, {
          name,
          fields,
          updateTime,
        });
        return { updateTime };
      });
      return Response.json({ writeResults });
    };
    return { rows, commits };
  }
  function assertRemoved({ rows, commits }) {
    for (const path of [
      owner,
      ticket,
      contact,
      booking,
      operation,
      walletEvent,
      walletNotice,
      audit,
    ])
      assert(!rows.has(path));
    assert.deepEqual(Object.keys(rows.get(seat).fields), ['seat'], 'the seat stays without a name');
    assert(commits.every((writes) => writes[0].currentDocument));
    assert.equal(commits.at(-1)[0].delete, owner);
    assert(
      commits.at(-1).some((write) => write.delete?.endsWith('/publicPassengers/alice')),
      'the public ranking entry is removed with the passenger',
    );
  }

  try {
    const normal = fixture();
    await store.removePassenger('alice');
    assert.equal(normal.commits[0][0].update.fields.removing.booleanValue, true);
    assertRemoved(normal);

    const interrupted = fixture({ failAt: 3 });
    await assert.rejects(() => store.removePassenger('alice'), { code: 'UNAVAILABLE' });
    assert(interrupted.rows.get(owner).fields.removing.booleanValue);
    assert(interrupted.rows.has(operation));
    const count = interrupted.commits.length;
    await assert.rejects(() => store.removePassenger('alice'), { message: 'removing' });
    assert.equal(interrupted.commits.length, count, 'active removal cannot be replaced');
    now = Number(interrupted.rows.get(owner).fields.removalLeaseUntil.integerValue) + 1;
    await store.removePassenger('alice');
    assertRemoved(interrupted);

    const conflict = fixture({ conflictAt: 2 });
    await assert.rejects(() => store.removePassenger('alice'), { message: 'removing' });
    assert(conflict.rows.has(ticket));
    assert(conflict.rows.get(owner).fields.removing.booleanValue);
    assert.equal(conflict.commits.length, 2, 'a rejected conditional commit stops removal');

    console.log(
      'PASS: passenger removal ownership, atomic preconditions, retry and seat retention',
    );
  } finally {
    global.fetch = originalFetch;
    Date.now = originalNow;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
