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
  console.log(
    'PASS: TCS-OWNED-02 authenticated ownership, cancellation, transfers, failure and account races',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
