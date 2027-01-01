const assert = require('node:assert/strict');

(async () => {
  const { createOwnership } = await import('../src/booking/own-flights.js');
  const pending = [];
  const changes = [];
  let targets = ['a', 'b', 'live-a'];
  const state = createOwnership(
    (user, flights) =>
      new Promise((resolve, reject) => pending.push({ user, flights, resolve, reject })),
    () => changes.push(state.offer(['a'])),
    () => targets,
  );
  assert.equal(state.offer(['a']), 'check');
  await state.setUser(null);
  assert.equal(state.offer(['a']), 'buy');
  const first = state.setUser('anna');
  assert.equal(state.offer(['a']), 'check');
  const firstRead = pending.shift();
  assert.deepEqual(firstRead.flights, ['a', 'b', 'live-a']);
  firstRead.resolve(['a', 'live-a']);
  await first;
  assert.equal(state.offer(['a']), 'own');
  assert.equal(state.offer(['b']), 'buy');
  assert.equal(state.offer(['a', 'b']), 'remaining');
  assert.equal(state.offer(['live-a']), 'own');
  assert.equal(state.offer(['new']), 'check', 'an unchecked flight never appears as buy');
  const old = state.refresh();
  const oldRead = pending.shift();
  const second = state.setUser('bob');
  assert.equal(state.offer(['a']), 'check');
  pending.shift().resolve(['b']);
  await second;
  oldRead.resolve(['a']);
  await old;
  assert.equal(state.offer(['a']), 'buy');
  assert.equal(state.offer(['b']), 'own');
  const fail = state.refresh();
  pending.shift().reject(new Error('offline'));
  await fail;
  assert.equal(state.offer(['b']), 'check');
  const recover = state.refresh();
  pending.shift().resolve(['a', 'b']);
  await recover;
  assert.equal(state.offer(['a', 'b']), 'own');
  targets = ['b', 'new', 'new'];
  const narrowed = state.refresh();
  const narrowedRead = pending.shift();
  assert.deepEqual(narrowedRead.flights, ['b', 'new']);
  narrowedRead.resolve(['new']);
  await narrowed;
  assert.equal(state.offer(['a']), 'check');
  assert.equal(state.offer(['b']), 'buy');
  assert.equal(state.offer(['new']), 'own');
  const late = state.refresh();
  const lateRead = pending.shift();
  await state.setUser(null);
  lateRead.resolve(['a']);
  await late;
  assert.equal(state.offer(['a']), 'buy');
  assert.ok(changes.length >= 7);
  const { homePlanKey, homeFlightId, homeTicketAction } =
    await import('../src/booking/home-action.js');
  const plan = {
    callsign: 'TEST',
    departure: 'LIRF',
    arrival: 'EGLL',
    aircraft: 'A321',
    departsAt: 123000,
  };
  const key = homePlanKey(plan);
  assert.equal(homeFlightId('', key, { ...plan, id: 'a' }), 'a');
  assert.equal(homeFlightId('', key, { ...plan, id: 'b', departsAt: 124000 }), '');
  assert.equal(homeFlightId('', key, { ...plan, id: 'b', arrival: 'LIMC' }), '');
  assert.equal(homeFlightId('', key, { ...plan, id: 'b', callsign: 'OTHER' }), '');
  assert.equal(homeFlightId('explicit', key, { ...plan, id: 'b' }), 'explicit');
  const card = {
    id: 'a',
    canBook: true,
    status: 'ready',
    owned: false,
    pending: false,
    fallback: 'own',
    locale: 'ru',
    siteRoot: './',
  };
  const action = (change) => homeTicketAction({ ...card, ...change });
  assert.deepEqual(action({}), {
    mode: 'buy',
    inline: true,
    text: 'Купить билет',
    href: '#booking-block',
    expanded: null,
  });
  assert.deepEqual(action({ owned: true, canBook: false, expanded: true }), {
    mode: 'own',
    inline: true,
    text: 'Мой билет',
    href: '#booking-block',
    expanded: true,
  });
  assert.equal(
    action({ status: 'loading', owned: true }).mode,
    'check',
    'stale ready/fallback ownership cannot be used after session change',
  );
  assert.equal(action({ status: 'ready', canBook: false }).mode, 'none');
  assert.equal(action({ pending: true, owned: true }).mode, 'none');
  assert.equal(
    action({ id: '', owned: true }).mode,
    'check',
    'unidentified plan never claims ownership',
  );
  assert.equal(action({ status: 'error', canBook: false }).mode, 'check');
  assert.deepEqual(action({ status: 'unavailable', canBook: false, locale: 'en' }), {
    mode: 'own',
    inline: false,
    text: 'My ticket',
    href: './flights/?flight=a#sim-reservations',
    expanded: null,
  });
  assert.equal(action({ locale: 'it', owned: true }).text, 'Il mio biglietto');
  assert.equal(action({ owned: false, fallback: 'own', status: 'ready' }).mode, 'buy');
  console.log(
    'PASS: TCS-OWNED-02 authenticated ownership, cancellation, transfers, failure and account races',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
