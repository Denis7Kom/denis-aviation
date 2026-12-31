const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const world = await bookingWorld();
  const w = world();
  const f1 = await w.publish();
  const f2 = await w.publish({ date: '2027-01-11' });
  const initial = await w.input(f1.id, '12A', 'anna', { first: '', last: '', nickname: 'Anna' });
  const first = await w.call('/reservations', 'anna', initial);
  assert.equal(first.status, 200);
  assert.equal(
    (await w.call('/account', 'anna')).data.nickname,
    'Anna',
    'first ticket sets profile',
  );
  assert.equal(first.data.passenger, 'Anna');
  const different = await w.input(f2.id, '12A', 'anna', {
    first: '',
    last: '',
    nickname: 'Another name',
  });
  const denied = await w.call('/reservations', 'anna', different);
  assert.equal(denied.status, 409);
  assert.equal(denied.data.error, 'profileName');
  assert.equal((await w.call('/account', 'anna')).data.tickets.length, 1);
  assert.equal(
    (await w.call('/account/profile', 'anna', { nickname: 'Legacy overwrite' })).status,
    409,
  );
  assert.equal((await w.call('/account', 'anna')).data.nickname, 'Anna');

  assert.equal(
    (
      await w.admin('end', {
        id: f1.id,
        status: 'completed',
        blockOnAt: Date.parse('2027-01-10T16:30:00Z'),
      })
    ).status,
    200,
  );
  assert.equal(w.rows.get('publicPassengers/anna').nickname, 'Anna');
  const renamed = await w.call('/account/profile', 'anna', {
    action: 'rename',
    nickname: 'New Anna',
  });
  assert.equal(renamed.status, 200);
  const account = (await w.call('/account', 'anna')).data;
  assert.equal(account.nickname, 'New Anna');
  assert.equal(account.tickets[0].passenger, 'Anna');
  assert.equal(account.summary.durationMs, 150 * 60_000);
  assert.equal(w.rows.get('publicPassengers/anna').nickname, 'New Anna');
  const again = await w.call('/reservations', 'anna', initial);
  assert.equal(again.status, 200, 'lost response remains recoverable after rename');
  assert.equal(again.data.reference, first.data.reference);
  assert.equal(again.data.passenger, 'Anna');
  const newInput = await w.input(f2.id, '12A', 'anna', {
    first: '',
    last: '',
    nickname: 'New Anna',
  });
  const next = await w.call('/reservations', 'anna', newInput);
  assert.equal(next.status, 200);
  assert.equal(next.data.passenger, 'New Anna');
  assert.equal((await w.call('/account', 'anna')).data.summary.durationMs, 150 * 60_000);
  assert.equal(
    (await w.call('/account/profile', 'anna', { nickname: 'New Anna' })).status,
    200,
    'legacy same name is a no-op',
  );

  // Competing first purchases cannot establish two different identities for one account.
  const racing = world();
  const r1 = await racing.publish();
  const r2 = await racing.publish({ date: '2027-01-11' });
  const ai = await racing.input(r1.id, '12A', 'alpha');
  const bi = await racing.input(r2.id, '12A', 'beta');
  const race = await Promise.all([
    racing.call('/reservations', 'racer', ai),
    racing.call('/reservations', 'racer', bi),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await racing.call('/account', 'racer')).data.tickets.length, 1);
  // The actual generated entry points link the profile form to its label and cache-busted bundle.
  const accountPage = readFileSync('account/index.html', 'utf8');
  const flightsPage = readFileSync('flights/index.html', 'utf8');
  assert.match(accountPage, /data-account-name-form/);
  assert.match(accountPage, /name="nickname" autocomplete="nickname" maxlength="60" required/);
  assert.match(flightsPage, /aria-describedby="booking-name-note"/);
  // Later changes to these bundles must be allowed to advance their query keys.
  // Keep the original identity-fix minimum and check that PWA and page use the same key.
  const worker = readFileSync('sw.js', 'utf8');
  for (const [page, bundle] of [
    [accountPage, 'account-page.js'],
    [flightsPage, 'booking-page.js'],
  ]) {
    const key = page.match(new RegExp(bundle.replace('.', '\\.') + '\\?v=(\\d+)'));
    assert(key && Number(key[1]) >= 531, bundle + ': obsolete cache key');
    assert(worker.includes("'./" + key[0] + "'"), bundle + ': page and PWA keys disagree');
  }
  assert.doesNotMatch(readFileSync('src/booking/main.js', 'utf8'), /rememberName/);
  console.log(
    'PASS: stable own-ticket identity, explicit rename, immutable issued tickets and safe replay',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
