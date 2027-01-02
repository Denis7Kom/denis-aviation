const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-STAFF-01 to 04: roles, invitations and requests (DA-FR-280 to 284, 290).
(async () => {
  const world = await bookingWorld();
  const { RIGHTS, ROLES, roleOf, completeRights } = await import('../src/data/rights.js');
  const DAY = 24 * 3600_000;

  // A role is a set of rights; a right brings the one it includes.
  assert.deepEqual(completeRights(['rates', 'release', 'all']), [
    ...['checklist', 'release', 'economy', 'rates'],
  ]);
  for (const role of Object.keys(ROLES)) {
    assert.deepEqual(completeRights(ROLES[role]), ROLES[role]);
    assert.equal(roleOf(ROLES[role]), role);
  }
  assert.equal(roleOf(['checklist']), '');

  // TCS-STAFF-01.
  const w = world();
  const manage = (user, input) => w.call('/admin/staff', user, input);
  const answer = (user, token, accept) => w.call('/staff/invitation', user, { token, accept });
  const invite = async (rights = ROLES.supervisor) => {
    const { status, data } = await manage('owner', {
      action: 'invite',
      name: ' Marco  Rossi',
      rights,
    });
    assert.equal(status, 200, JSON.stringify(data));
    return data;
  };
  const error = async (call) => (await call).data.error;
  assert.equal(
    await error(manage('owner', { action: 'invite', name: '', rights: RIGHTS })),
    'staffName',
  );
  assert.equal(
    await error(manage('owner', { action: 'invite', name: 'A', rights: ['x'] })),
    'staffRights',
  );
  const first = await invite();
  assert.match(first.token, /^[\w-]{43}$/);
  assert.deepEqual([first.people.length, first.invitations[0].name], [0, 'Marco Rossi']);
  assert.ok(!JSON.stringify([...w.rows]).includes(first.token), 'the link is not stored');
  assert.equal((await answer('', first.token)).status, 401);
  assert.equal(await error(answer('mail', first.token, true)), 'staffGoogle');
  assert.equal(await error(answer('owner', first.token, true)), 'staffOwner');
  assert.equal(await error(answer('marco', 'a'.repeat(43), true)), 'invitation');
  assert.deepEqual((await answer('marco', first.token)).data, {
    ...{ name: 'Marco Rossi', rights: ROLES.supervisor },
  });
  assert.equal((await w.call('/admin/access', 'marco')).status, 403, 'only seen, not accepted');
  assert.equal((await answer('marco', first.token, true)).data.accepted, true);
  assert.equal(await error(answer('paolo', first.token, true)), 'invitation');
  assert.deepEqual((await w.call('/admin/access', 'marco')).data, {
    ...{ owner: false, name: 'Marco Rossi', rights: ROLES.supervisor },
  });
  assert.equal((await w.call('/account', 'marco')).data.staff, true);
  assert.equal((await w.call('/account', 'anna')).data.staff, false);
  const late = await invite();
  w.now += 7 * DAY;
  assert.equal(await error(answer('paolo', late.token, true)), 'invitation');
  const withdrawn = await invite();
  await manage('owner', { action: 'withdraw', id: withdrawn.invitations[0].id });
  assert.equal(await error(answer('paolo', withdrawn.token, true)), 'invitation');

  // TCS-STAFF-02: every address, with every right alone.
  const reads = {
    passengers: ['/admin/manifest'],
    schedule: ['/admin/schedule'],
    fleet: ['/admin/fleet'],
    economy: ['/admin/economy'],
    requests: ['/admin/requests'],
    checklist: ['/admin/checklist'],
    owner: ['/admin/staff', '/admin/settings', '/admin/log', '/admin/vote', '/admin/passengers'],
  };
  const writes = {
    ...{ rates: '/admin/economy', schedule: '/admin/schedule', fleet: '/admin/fleet' },
    ...{ requests: '/admin/requests', checklist: '/admin/checklist' },
  };
  const closed = [
    'staff',
    'settings',
    'log',
    'vote',
    'routes',
    'review',
    'flight-data',
    'top/hide',
  ];
  closed.push('ticket/cancel');
  for (const right of RIGHTS) {
    const { rights } = (await manage('owner', { action: 'rights', id: 'marco', rights: [right] }))
      .data.people[0];
    for (const [name, paths] of Object.entries(reads))
      for (const path of paths) {
        assert.equal((await w.call(path)).status, 401);
        assert.equal((await w.call(path, 'anna')).status, 403);
        assert.equal((await w.call(path, 'owner')).status, 200, path);
        const { status } = await w.call(path, 'marco');
        assert.equal(status, rights.includes(name) ? 200 : 403, `${right} ${path}`);
      }
    for (const [name, path] of Object.entries(writes)) {
      const { status } = await w.call(path, 'marco', { action: 'none' });
      assert.equal(status, rights.includes(name) ? 400 : 403, `${right} POST ${path}`);
    }
    for (const path of closed)
      assert.equal((await w.call('/admin/' + path, 'marco', { action: 'none' })).status, 403, path);
  }

  // TCS-STAFF-03.
  assert.equal(
    await error(manage('owner', { action: 'rights', id: 'nobody', rights: RIGHTS })),
    'staffGone',
  );
  await manage('owner', { action: 'rights', id: 'marco', rights: ROLES.supervisor });

  // A member sees the names and has no way to cancel (DA-FR-283).
  const flight = await w.publish({ date: '2027-01-17' });
  await w.buy('anna', flight.id, '10A');
  const seen = (await w.call('/admin/manifest?flight=' + flight.id, 'marco')).data;
  assert.deepEqual([seen.rows[0].passenger, seen.open], ['anna Test', false]);
  assert.equal((await w.call('/admin/manifest?flight=' + flight.id, 'owner')).data.open, true);
  const overview = await w.call('/admin/manifest?view=upcoming', 'marco');
  const card = overview.data.manifests.find(({ id }) => id === flight.id);
  assert.equal(card.open, false, 'staff may view the overview but cannot cancel a ticket');
  assert.equal(card.rows.length, seen.rows.length);

  // TCS-STAFF-04.
  const request = {
    ...{ owner: 'anna', ownerEmail: 'anna@example.org', type: 'flight', network: 'VATSIM' },
    ...{
      date: '2027-01-10',
      time: '14:00',
      timezone: 'UTC',
      callsign: 'ANNA1',
      route: 'LIRN-EGLL',
    },
    ...{ contact: 'Discord: anna', notes: '', status: 'new', createdAt: '2027-01-08T09:00:00Z' },
  };
  w.rows.set('flightRequests/r1', request);
  w.rows.set('flightRequests/r2', { ...request, status: 'confirmed' });
  const requests = (input, user = 'marco') => w.call('/admin/requests', user, input);
  const { data } = await requests();
  assert.deepEqual([data.requests.length, data.requests[0].id], [1, 'r1']);
  assert.ok(!/@/.test(JSON.stringify(data)), 'no email address of the applicant');
  for (const status of ['confirmed', 'completed', 'cancelled', 'new', 'deleted'])
    assert.equal(await error(requests({ id: 'r1', status })), 'invalid');
  assert.equal(await error(requests({ id: 'r2', status: 'declined' })), 'requestClosed');
  assert.equal(await error(requests({ id: 'r3', status: 'declined' })), 'requestGone');
  assert.equal((await requests({ id: 'r1', status: 'review' })).data.requests[0].status, 'review');
  const reviewed = w.rows.get('flightRequests/r1');
  assert.ok(Number.isFinite(Date.parse(reviewed.statusChangedAt)));
  assert.deepEqual(reviewed, {
    ...request,
    status: 'review',
    statusChangedAt: reviewed.statusChangedAt,
  });
  assert.equal((await requests({ id: 'r1', status: 'declined' })).data.requests.length, 0);
  assert.ok(
    Date.parse(w.rows.get('flightRequests/r1').statusChangedAt) >=
      Date.parse(reviewed.statusChangedAt),
  );

  const log = [...w.rows].filter(([path]) => path.startsWith('adminLog/')).map(([, row]) => row);
  for (const action of ['staff-invite', 'staff-accept', 'staff-rights', 'request-declined'])
    assert.ok(
      log.some((row) => row.action === action && row.by && row.at),
      action,
    );

  w.store.removePassenger = async () => {};
  await w.call('/data-removal', 'marco', { confirm: true });
  assert.equal((await w.call('/admin/access', 'marco')).status, 403);
  assert.ok(!JSON.stringify(w.rows.get('staff/current')).includes('Marco'));
  await answer('paolo', (await invite()).token, true);
  await manage('owner', { action: 'remove', id: 'paolo' });
  assert.equal((await w.call('/admin/economy', 'paolo')).status, 403);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
