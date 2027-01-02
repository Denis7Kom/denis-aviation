const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');
const { bookingWorld } = require('./helpers/booking-world.cjs');
(async () => {
  const { walletHistoryEpoch, seedWalletHistory, appendWalletMovement, publicWalletHistory } =
    await import('../booking-service/wallet-history.js');
  const { migrateWallet, walletPath } = await import('../booking-service/skyclub-wallet.js');
  const { bookingApi } = await import('../booking-service/worker.js');
  const { settleSkyMiles } = await import('../booking-service/skyclub-booking.js');
  const { reconcileTicket, reviewJourney } = await import('../booking-service/account.js');
  const epoch = '11111111-2222-4333-8444-555555555555';
  const flags = {
    SKYCLUB_V2_ACCRUAL: 'true',
    SKYCLUB_V2_UI: 'true',
    SKYCLUB_WALLET_HISTORY: 'true',
    SKYCLUB_WALLET_HISTORY_EPOCH: epoch,
  };
  assert.equal(walletHistoryEpoch({}), '');
  assert.equal(walletHistoryEpoch({ ...flags, SKYCLUB_WALLET_HISTORY_EPOCH: 'bad' }), '');
  const initial = { sm: 800, reservedSm: 0, xp: 1000, legacyDurationMs: 0 };
  const root = 'reservationUsers/fixture';
  const at = 1798848000000;
  const base = {
    [root]: {},
    [root + '/profile/current']: { nickname: 'Fixture' },
    [walletPath('fixture')]: initial,
    [root + '/walletEvents/opening']: { action: 'opening', sm: 800, xp: 1000 },
  };
  for (let i = 0; i < 17; i++)
    base[root + '/walletEvents/capture-' + i] = {
      action: 'captured',
      sm: -10,
      reservedSm: -10,
      at: at + i,
    };
  base[root + '/walletEvents/old-reward'] = { action: 'reward', sm: 30, at: at - 1 };
  const memory = memoryStore(base);
  let seedCalls = 0,
    seedRows = 0;
  const oldTx = memory.transaction;
  memory.transaction = (run) =>
    oldTx((tx) =>
      run({
        ...tx,
        recentWalletEvents: async (uid) => {
          seedCalls++;
          const rows = await tx.recentWalletEvents(uid);
          seedRows += rows.length;
          return rows;
        },
      }),
    );
  await migrateWallet(memory, 'fixture');
  assert.equal(seedCalls, 0);
  assert.deepEqual(await memory.get(walletPath('fixture')), initial);
  await migrateWallet(memory, 'fixture', epoch);
  assert.equal(seedCalls, 1);
  assert.equal(seedRows, 16);
  assert.deepEqual(publicWalletHistory(await memory.get(walletPath('fixture')), epoch), {
    partial: true,
    entries: [],
  });
  await migrateWallet(memory, 'fixture', epoch);
  assert.equal(seedCalls, 1);
  let wallet = await memory.get(walletPath('fixture'));
  const late = appendWalletMovement(
    wallet,
    { ...wallet, sm: wallet.sm + 5 },
    { id: 'delayed', action: 'daily-spin', sm: 5, at: at - 2000 },
  );
  assert.deepEqual(
    publicWalletHistory(late, epoch),
    { partial: true, entries: [] },
    'old delayed event cannot fill partial coverage outside seed cutoff',
  );
  for (let i = 0; i < 5; i++)
    wallet = appendWalletMovement(
      wallet,
      { ...wallet, sm: wallet.sm + 10 },
      { id: 'daily-' + i, action: 'daily-spin', sm: 10, at: at + 20 + i },
    );
  assert.equal(wallet.history.entries.length, 5);
  assert.equal(wallet.history.partial, false);
  assert.equal(publicWalletHistory(wallet, crypto.randomUUID()), null);
  const stale = { ...wallet, sm: wallet.sm + 1 };
  assert.equal(publicWalletHistory(stale, epoch), null);
  const damaged = appendWalletMovement(
    stale,
    { ...stale, sm: stale.sm - 1 },
    { id: 'fix', action: 'admin-adjustment', sm: -1, at: at + 26 },
  );
  assert.equal(
    publicWalletHistory(damaged, epoch),
    null,
    'stale projection cannot revive at old balance',
  );
  const tied = seedWalletHistory(initial, epoch, [
    { id: 'one', action: 'review', sm: -1, at },
    { id: 'two', action: 'admin-adjustment', sm: 2, at, reason: 'private' },
  ]);
  assert.deepEqual(publicWalletHistory(tied, epoch).entries, [
    { at, category: 'recalculation', delta: 2 },
    { at, category: 'review', delta: -1 },
  ]);
  assert.doesNotMatch(
    JSON.stringify(publicWalletHistory(tied, epoch)),
    /private|one|two|reason|id/,
  );
  const { adjustWallet } = await import('../booking-service/wallet-adjustment.js');
  const race = memoryStore({
    [root]: {},
    [root + '/profile/current']: { nickname: 'Fixture' },
    [walletPath('fixture')]: initial,
  });
  const op = {
    id: 'fixture',
    key: crypto.randomUUID(),
    delta: 50,
    reason: 'private race',
    confirm: true,
  };
  await Promise.all([migrateWallet(race, 'fixture', epoch), adjustWallet(race, 'owner', op, at)]);
  assert.deepEqual(publicWalletHistory(await race.get(walletPath('fixture')), epoch), {
    partial: false,
    entries: [{ at, category: 'recalculation', delta: 50 }],
  });
  await adjustWallet(race, 'owner', op, at);
  assert.equal((await race.get(walletPath('fixture'))).sm, 850);
  const fs = require('node:fs');
  const ui = fs.readFileSync('src/account/main.js', 'utf8');
  assert.match(
    ui,
    /sdk\.onAuthStateChanged[\s\S]*?renderWalletHistory\(\{\}\)/,
    'account switch clears the previous private history DOM',
  );
  assert.match(
    ui,
    /skyclub: undefined,\s*dailySpin: undefined,\s*smHistory: undefined/,
    'account removal clears the previous history value',
  );
  const api = bookingApi({
    connect: async () => memory,
    authenticate: async (uid) => ({ uid, owner: uid === 'owner' }),
    now: () => at,
  });
  const call = async (path, uid, env = flags, body) => {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          ...(uid ? { authorization: 'Bearer ' + uid } : {}),
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      env,
    );
    return { status: response.status, data: await response.json() };
  };
  assert.equal((await call('/account', '')).status, 401);
  assert.equal((await call('/account', 'other')).data.smHistory, null);
  assert.equal(Object.hasOwn((await call('/account', 'fixture', {})).data, 'smHistory'), false);
  await call('/account', 'fixture');
  assert.equal(seedCalls, 1);
  memory.rows.set(root, { removing: true });
  assert.notEqual((await call('/account', 'fixture')).status, 200);
  await migrateWallet(memory, 'fixture', crypto.randomUUID());
  assert.equal(seedCalls, 1);
  // The account's combined reconciliation keeps its previous read inventory for 2/5/10
  // historical tickets with history disabled or an already initialized projection.
  for (const n of [2, 5, 10]) {
    const docs = {
      [root]: {},
      [root + '/profile/current']: { nickname: 'Fixture' },
      [walletPath('fixture')]: initial,
    };
    for (let i = 0; i < n; i++) {
      const id = 'flight-' + i,
        reference = 'ticket-' + i;
      docs[root + '/tickets/' + reference] = {
        id,
        reference,
        status: 'confirmed',
        scheduled: false,
        departure: 'LIRN',
        arrival: 'EGLL',
        confirmedAt: at + i,
      };
      docs[root + '/journeys/' + id] = {
        flight: id,
        reference,
        status: 'credited',
        departure: 'LIRN',
        arrival: 'EGLL',
        durationMs: 3600000,
        blockOnAt: at + i,
      };
    }
    async function budget(enabled) {
      const store = memoryStore(docs);
      if (enabled) store.rows.set(walletPath('fixture'), seedWalletHistory(initial, epoch, []));
      const inventory = { get: 0, tx: 0, list: 0, listed: 0, history: 0 };
      const get = store.get,
        list = store.listDocuments,
        transact = store.transaction;
      store.get = async (path) => {
        inventory.get++;
        return get(path);
      };
      store.listDocuments = async (path) => {
        inventory.list++;
        const rows = await list(path);
        inventory.listed += rows.length;
        return rows;
      };
      store.transaction = (run) =>
        transact((tx) =>
          run({
            ...tx,
            get: async (...paths) => {
              inventory.tx += paths.length;
              return tx.get(...paths);
            },
            recentWalletEvents: async (uid) => {
              inventory.history++;
              return tx.recentWalletEvents(uid);
            },
          }),
        );
      const api = bookingApi({
        connect: async () => store,
        authenticate: async (uid) => ({ uid }),
        now: () => at,
      });
      const resp = await api(
        new Request('https://booking.example/account/reconcile?include=account', {
          method: 'POST',
          headers: { authorization: 'Bearer fixture', 'content-type': 'application/json' },
          body: '{}',
        }),
        enabled ? flags : { SKYCLUB_V2_ACCRUAL: 'true', SKYCLUB_V2_UI: 'true' },
      );
      assert.equal(resp.status, 200);
      const payload = await resp.json();
      assert.equal(payload.account.tickets.length, n);
      assert.equal(Object.hasOwn(payload.account, 'smHistory'), enabled);
      assert.equal(inventory.history, 0);
      assert.equal(inventory.listed, n * 2);
      return inventory;
    }
    assert.deepEqual(
      await budget(true),
      await budget(false),
      'no additional reads for initialized wallet at ' + n + ' tickets',
    );
  }
  // Actual booking API and real wallet mutators, no provider or live data.
  const w = (await bookingWorld())();
  Object.assign(w.env, flags, {
    SKYCLUB_V2_SETTLEMENT: 'true',
    SKYCLUB_V2_REDEMPTION: 'true',
    SKYCLUB_DAILY_SPIN: 'true',
    SKYCLUB_MANUAL_SM: 'true',
  });
  const uid = 'alice';
  const own = 'reservationUsers/' + uid;
  w.rows.set(own, {});
  w.rows.set(own + '/profile/current', { nickname: 'alice Test' });
  w.rows.set(walletPath(uid), initial);
  const read = async () => {
    const r = await w.call('/account', uid);
    assert.equal(r.status, 200, JSON.stringify(r));
    return r.data.smHistory;
  };
  assert.equal((await w.call('/account/reconcile?include=account', uid, {})).status, 200);
  assert.deepEqual(await read(), { partial: false, entries: [] });
  async function book(flight, seat) {
    const input = await w.input(flight, seat, uid);
    const quote = await w.call('/quote', uid, input);
    assert.equal(quote.status, 200);
    input.skyclubQuote = quote.data.skyclubQuote;
    const sale = await w.call('/reservations', uid, input);
    assert.equal(sale.status, 200, JSON.stringify(sale));
    return sale.data;
  }
  const flight = await w.publish();
  const ticket = await book(flight.id, '8B');
  const price = ticket.skyclubPrice.sm;
  assert.equal((await read()).entries[0].delta, -price);
  assert.equal((await read()).entries[0].category, 'booking');
  w.now += 1000;
  const seat = '2A';
  const quote = await w.call('/account/ticket/seat', uid, {
    action: 'quote',
    reference: ticket.reference,
    seat,
  });
  assert.equal(quote.status, 200);
  const upgrade = {
    action: 'change',
    reference: ticket.reference,
    seat,
    operation: crypto.randomUUID(),
    skyclubQuote: quote.data.skyclubQuote,
  };
  assert.equal((await w.call('/account/ticket/seat', uid, upgrade)).status, 200);
  assert.equal((await w.call('/account/ticket/seat', uid, upgrade)).status, 200);
  assert.equal((await read()).entries[0].delta, price - quote.data.sm);
  assert.equal((await read()).entries.length, 2);
  w.now += 1000;
  assert.equal(
    (await w.call('/account/ticket/cancel', uid, { reference: ticket.reference })).status,
    200,
  );
  assert.equal((await read()).entries[0].delta, quote.data.sm);
  assert.equal((await read()).entries[0].category, 'refund');
  const paid = await book(flight.id, '8B');
  const beforeCapture = await read();
  w.rows.set('liveFlight/current', {
    id: flight.id,
    status: 'active',
    phase: 'climb',
    airborneObservedAt: w.now,
    blockOffAt: w.now,
  });
  await settleSkyMiles(w.store, w.now);
  await settleSkyMiles(w.store, w.now);
  assert.deepEqual(await read(), beforeCapture);
  const off = w.now;
  const on = off + 7200000;
  w.rows.set('flightHistory/' + flight.id, {
    id: flight.id,
    aircraft: paid.aircraft,
    departure: paid.departure,
    arrival: paid.arrival,
    status: 'completed',
    phase: 'parked',
    arrivalStationary: true,
    timingReliable: true,
    autoArrivalGate: 'G1',
    blockOffAt: off,
    blockOnAt: on,
    telemetryTime: on,
  });
  assert.equal(await reconcileTicket(w.store, uid, paid.reference, on, true), true);
  assert.equal((await read()).entries[0].category, 'reward');
  await reviewJourney(
    w.store,
    'owner',
    { action: 'reverse', reference: paid.reference, reason: 'private correction' },
    on + 1,
    true,
  );
  assert.equal((await read()).entries[0].category, 'review');
  w.now = on + 2;
  const day = new Date(w.now).toISOString().slice(0, 10);
  const spin = await Promise.all([
    w.call('/account/daily-spin', uid, { day }),
    w.call('/account/daily-spin', uid, { day }),
  ]);
  assert.equal(spin[0].status, 200);
  assert.deepEqual(spin[0].data.smHistory, spin[1].data.smHistory);
  assert.equal(spin[0].data.smHistory.entries[0].category, 'daily-spin');
  w.now++;
  const input = {
    id: uid,
    key: crypto.randomUUID(),
    delta: -5,
    reason: 'internal private reason',
    confirm: true,
  };
  const adjusted = await Promise.all([
    w.call('/admin/skyclub-wallet', 'owner', input),
    w.call('/admin/skyclub-wallet', 'owner', input),
  ]);
  assert.equal(adjusted[0].status, 200);
  assert.equal(adjusted[1].status, 200);
  const last = await read();
  assert.equal(last.entries[0].category, 'recalculation');
  assert.equal(last.entries[0].delta, -5);
  assert.equal(last.entries.length, 5);
  assert.doesNotMatch(JSON.stringify(last), /internal|private|reason|id/);
  assert.equal(last.entries.filter(({ category }) => category === 'recalculation').length, 1);
  console.log(
    'PASS: bounded own wallet movement seed, stale/partial/legacy, reserve/change/refund/capture, reward/review, concurrent daily/manual and privacy',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
