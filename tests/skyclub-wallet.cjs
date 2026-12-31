const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');

(async () => {
  const { reconcileTicket, reviewJourney } = await import('../booking-service/account.js');
  const { migrateWallet, walletPath, walletSummary } =
    await import('../booking-service/skyclub-wallet.js');
  const uid = 'passenger';
  const root = 'reservationUsers/' + uid;
  const id = '11111111-1111-4111-8111-111111111111';
  const reference = '22222222-2222-4222-8222-222222222222';
  const start = 100_000;
  const end = start + 7_200_000;
  const store = memoryStore({
    [root]: {},
    [root + '/profile/current']: { nickname: 'Fixture' },
    [root + '/journeys/historical']: { status: 'credited', durationMs: 1_800_000 },
    [root + '/journeys/reversed']: { status: 'reversed', durationMs: 3_600_000 },
    [root + '/tickets/' + reference]: {
      id,
      reference,
      aircraft: 'A321',
      departure: 'UUEE',
      arrival: 'ULLI',
      seat: '8B',
      filedMinutes: 90,
    },
    ['reservationBookings/' + reference]: { uid, flight: id },
    ['flightHistory/' + id]: {
      id,
      aircraft: 'A321',
      departure: 'UUEE',
      arrival: 'ULLI',
      status: 'completed',
      phase: 'parked',
      arrivalStationary: true,
      autoArrivalGate: 'G1',
      timingReliable: true,
      logon: start,
      blockOffAt: start,
      blockOnAt: end,
      telemetryTime: end,
      manualCompletion: { start: 'planned' },
    },
  });
  assert.equal(await migrateWallet(store, uid), true);
  assert.equal(await migrateWallet(store, uid), false);
  assert.deepEqual(walletSummary(await store.get(walletPath(uid))), {
    xp: 125,
    level: 1,
    status: 'Explorer',
    discountPercent: 0,
    levelXp: 125,
    availableSm: 50,
    reservedSm: 0,
    lastAward: undefined,
  });
  assert.deepEqual(
    (
      await Promise.all([
        reconcileTicket(store, uid, reference, end, true),
        reconcileTicket(store, uid, reference, end, true),
      ])
    ).sort(),
    [false, true],
  );
  const journey = await store.get(root + '/journeys/' + id);
  assert.equal(journey.durationMs, 7_200_000);
  assert.deepEqual(journey.reward, { sm: 150, xp: 175 });
  let wallet = walletSummary(await store.get(walletPath(uid)));
  assert.equal(wallet.availableSm, 200);
  assert.equal(wallet.level, 2);
  assert.equal(wallet.xp, 300);

  // The financial wallet stays consistent when switching off UI and new-account migration.
  await reviewJourney(
    store,
    'owner',
    { action: 'reverse', reason: 'Correcting a fixture', reference },
    end + 1,
  );
  wallet = walletSummary(await store.get(walletPath(uid)));
  assert.equal(wallet.availableSm, 50);
  assert.equal(wallet.xp, 125);
  assert.equal(await reconcileTicket(store, uid, reference, end + 2, true), false);
  assert.equal(await store.get(walletPath('another-uid')), null);
  console.log(
    'PASS: migration, historical credits, concurrency, manual timing and wallet reversal',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
