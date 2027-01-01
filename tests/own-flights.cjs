const assert = require('node:assert/strict');

(async () => {
  const { createOwnership } = await import('../src/booking/own-flights.js');
  const pending = [];
  const changes = [];
  const state = createOwnership(
    (user) => new Promise((resolve, reject) => pending.push({ user, resolve, reject })),
    () => changes.push(state.offer(['a'])),
  );
  const ticket = (id, status = 'confirmed') => ({
    id,
    status,
    reference: '12345678-1234-1234-1234-123456789abc',
    seat: '12A',
  });
  assert.equal(state.offer(['a']), 'check');
  await state.setUser(null);
  assert.equal(state.offer(['a']), 'buy');
  const first = state.setUser('anna');
  assert.equal(state.offer(['a']), 'check');
  pending
    .shift()
    .resolve({ tickets: [{ ...ticket('a'), liveFlightId: 'live-a' }, ticket('b', 'cancelled')] });
  await first;
  assert.equal(state.offer(['a']), 'own');
  assert.equal(state.offer(['b']), 'buy');
  assert.equal(state.offer(['a', 'b']), 'remaining');
  assert.equal(state.offer(['live-a']), 'own');
  const old = state.refresh();
  const oldRead = pending.shift();
  const second = state.setUser('bob');
  assert.equal(state.offer(['a']), 'check');
  pending.shift().resolve({ tickets: [ticket('b')] });
  await second;
  oldRead.resolve({ tickets: [ticket('a')] });
  await old;
  assert.equal(state.offer(['a']), 'buy');
  assert.equal(state.offer(['b']), 'own');
  const fail = state.refresh();
  pending.shift().reject(new Error('offline'));
  await fail;
  assert.equal(state.offer(['b']), 'check');
  const recover = state.refresh();
  pending.shift().resolve({ tickets: [ticket('a'), ticket('b')] });
  await recover;
  assert.equal(state.offer(['a', 'b']), 'own');
  const late = state.refresh();
  const lateRead = pending.shift();
  await state.setUser(null);
  lateRead.resolve({ tickets: [ticket('a')] });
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
