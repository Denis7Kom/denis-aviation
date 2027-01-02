const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const { settleSkyMiles } = await import('../booking-service/skyclub-booking.js');
  const { occupancyPath, withCabinOccupancy } =
    await import('../booking-service/cabin-occupancy.js');
  const { walletPath } = await import('../booking-service/skyclub-wallet.js');
  const world = await bookingWorld();
  const w = world();
  Object.assign(w.env, {
    CABIN_OCCUPANCY_SHADOW: 'true',
    SKYCLUB_V2_ACCRUAL: 'true',
    SKYCLUB_V2_SETTLEMENT: 'true',
    SKYCLUB_V2_REDEMPTION: 'true',
    SKYCLUB_V2_UI: 'true',
  });
  const putWallet = (uid, sm) =>
    w.rows.set(walletPath(uid), { sm, reservedSm: 0, xp: 1000, legacyDurationMs: 0 });
  for (const uid of ['alice', 'bob']) putWallet(uid, 800);

  async function quote(uid, flight, seat) {
    const input = await w.input(flight, seat, uid);
    const quote = await w.call('/quote', uid, input);
    assert.equal(quote.status, 200, JSON.stringify(quote));
    return {
      input: { ...input, skyclubQuote: quote.data.skyclubQuote },
      price: quote.data.skyclubPrice.sm,
    };
  }
  async function book(uid, flight, seat) {
    const { input, price } = await quote(uid, flight, seat);
    const sale = await w.call('/reservations', uid, input);
    assert.equal(sale.status, 200, JSON.stringify(sale));
    assert.equal(sale.data.skyclubPrice.sm, price);
    return sale.data;
  }

  const flight = await w.publish();
  const premium = await quote('alice', flight.id, '8B');
  assert.equal(
    (
      await w.call('/reservations', 'alice', {
        ...premium.input,
        skyclubQuote: '0',
      })
    ).data.error,
    'quoteChanged',
  );
  const sales = await Promise.all(
    ['alice', 'bob'].map((uid) =>
      w.call('/reservations', uid, {
        ...premium.input,
        first: uid,
      }),
    ),
  );
  assert.deepEqual(sales.map(({ status }) => status).sort(), [200, 409]);
  assert.deepEqual((await w.store.get(occupancyPath(flight.id))).occupied, ['8B']);
  const buyer = sales[0].status === 200 ? 'alice' : 'bob';
  const other = buyer === 'alice' ? 'bob' : 'alice';
  const ticket = sales.find(({ status }) => status === 200).data;
  assert.equal((await w.store.get(walletPath(buyer))).reservedSm, premium.price);
  assert.equal((await w.store.get(walletPath(other))).reservedSm, 0);
  assert.equal(
    (await w.call('/account/ticket/cancel', other, { reference: ticket.reference })).status,
    400,
  );

  const seat = '2A';
  const quoteUpgrade = await w.call('/account/ticket/seat', buyer, {
    action: 'quote',
    reference: ticket.reference,
    seat,
  });
  assert.equal(quoteUpgrade.status, 200, JSON.stringify(quoteUpgrade));
  const upgrade = {
    action: 'change',
    seat,
    reference: ticket.reference,
    operation: crypto.randomUUID(),
    skyclubQuote: quoteUpgrade.data.skyclubQuote,
  };
  assert.equal((await w.call('/account/ticket/seat', buyer, upgrade)).status, 200);
  assert.equal((await w.call('/account/ticket/seat', buyer, upgrade)).status, 200);
  assert.deepEqual((await w.store.get(occupancyPath(flight.id))).occupied, ['2A']);
  assert.equal((await w.store.get(walletPath(buyer))).reservedSm, quoteUpgrade.data.sm);
  assert.equal(await w.store.get('reservationFlights/' + flight.id + '/seats/8B'), null);
  assert.equal(
    (await w.call('/account/ticket/cancel', buyer, { reference: ticket.reference })).status,
    200,
  );
  assert.equal((await w.store.get(walletPath(buyer))).reservedSm, 0);

  assert.deepEqual((await w.store.get(occupancyPath(flight.id))).occupied, []);
  const paid = await book(buyer, flight.id, '8B');
  const cost = paid.skyclubPrice.sm;
  const livePath = 'liveFlight/current';
  w.rows.set(livePath, { id: flight.id, status: 'active', phase: 'taxiOut', blockOffAt: w.now });
  await settleSkyMiles(w.store, w.now);
  assert.equal((await w.store.get(walletPath(buyer))).reservedSm, cost);
  w.rows.set(livePath, { ...w.live(), phase: 'climb', airborneObservedAt: w.now + 60000 });
  await settleSkyMiles(w.store, w.now + 60000);
  await settleSkyMiles(w.store, w.now + 60000);
  assert.equal((await w.store.get(walletPath(buyer))).reservedSm, 0);
  assert.equal((await w.store.get(walletPath(buyer))).sm, 800 - cost);
  assert.equal(
    (await w.call('/account/ticket/cancel', buyer, { reference: paid.reference })).data.error,
    'closed',
  );
  assert.equal(
    (
      await w.call('/account/ticket/seat', buyer, {
        action: 'quote',
        reference: paid.reference,
        seat,
      })
    ).data.error,
    'closed',
  );

  const { reconcileTicket } = await import('../booking-service/account.js');
  const blockOffAt = w.now;
  const blockOnAt = blockOffAt + 7_200_000;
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
    blockOffAt,
    blockOnAt,
    telemetryTime: blockOnAt,
  });
  assert.equal(await reconcileTicket(w.store, buyer, paid.reference, blockOnAt, true), true);
  assert.equal(await reconcileTicket(w.store, buyer, paid.reference, blockOnAt, true), false);
  assert.equal((await w.store.get(walletPath(buyer))).sm, 800 - cost + 200);
  assert.equal((await w.store.get(walletPath(buyer))).xp, 1200);
  assert.ok((await w.store.get(walletPath(buyer))).sm > 800);

  const low = await w.publish({ date: '2027-01-11' });
  putWallet('no-miles', 10);
  const insufficient = await quote('no-miles', low.id, '8B');
  assert.equal(
    (await w.call('/reservations', 'no-miles', insufficient.input)).data.error,
    'insufficientSm',
  );
  assert.equal((await w.store.get(walletPath('no-miles'))).reservedSm, 0);
  assert.equal(await w.store.get('reservationFlights/' + low.id + '/seats/8B'), null);

  const swapped = world();
  Object.assign(swapped.env, w.env);
  const later = await swapped.publish();
  assert.equal(
    (await swapped.call('/admin/settings', 'owner', { skyclubDiscountPercent: 20 })).status,
    200,
  );
  swapped.rows.set(walletPath('passenger'), {
    sm: 900,
    reservedSm: 0,
    xp: 1000,
    legacyDurationMs: 0,
  });
  const choice = await swapped.input(later.id, '2A', 'passenger');
  const offered = await swapped.call('/quote', 'passenger', choice);
  const sale = await swapped.call('/reservations', 'passenger', {
    ...choice,
    skyclubQuote: offered.data.skyclubQuote,
  });
  assert.equal(sale.status, 200);
  assert.equal(
    (await swapped.call('/admin/settings', 'owner', { skyclubDiscountPercent: 0 })).status,
    200,
  );
  const replacement = await swapped.admin('save', { ...later, aircraft: 'B736', confirmed: 1 });
  assert.equal(replacement.status, 200, JSON.stringify(replacement));
  const [next] = await swapped.valid('passenger');
  assert.equal(next.replaces, sale.data.reference);
  assert.equal(next.skyclubPrice.adminDiscountPercent, 20);
  assert.equal(next.skyclubPrice.effectiveDiscountPercent, 25);
  assert.ok(next.skyclubOffer.refundedSm > 0);
  assert.equal((await swapped.store.get(walletPath('passenger'))).reservedSm, next.skyclubPrice.sm);
  const large = world();
  Object.assign(large.env, w.env);
  const loaded = await large.publish();
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const { settleCabinChanges } = await import('../booking-service/prebooking.js');
  const seats = resolveCabinLayout('A321')
    .sections.flatMap(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()))
    .slice(0, 50);
  for (const [index, seat] of seats.entries()) {
    const uid = 'cabin-passenger-' + index;
    large.rows.set(walletPath(uid), { sm: 900, reservedSm: 0, xp: 1000, legacyDurationMs: 0 });
    const input = await large.input(loaded.id, seat.id, uid);
    const quote = await large.call('/quote', uid, input);
    const booking = await large.call('/reservations', uid, {
      ...input,
      skyclubQuote: quote.data.skyclubQuote,
    });
    assert.equal(booking.status, 200);
  }
  assert.equal(
    (await large.admin('save', { ...loaded, aircraft: 'B738', confirmed: 50 })).status,
    200,
  );
  assert.equal((await large.call('/availability?flight=' + loaded.id)).data.error, 'cabinChanging');
  const shadowLarge = withCabinOccupancy(large.store, true);
  assert.equal((await large.store.get(occupancyPath(loaded.id))).ready, false);
  await settleCabinChanges(shadowLarge, large.now, 3);
  assert.equal((await large.store.get(occupancyPath(loaded.id))).ready, false);
  assert.equal((await large.store.get(occupancyPath(loaded.id))).occupied.length, 3);
  assert.equal((await large.store.get('skyclubCabinChanges/' + loaded.id)).offset, 3);
  for (let i = 0; i < 4; i++) await settleCabinChanges(shadowLarge, large.now, 12);
  assert.equal(await large.store.get('skyclubCabinChanges/' + loaded.id), null);
  const plane = await large.store.get('reservationFlights/' + loaded.id);
  const finalSeats = await large.store.listDocuments(
    'reservationFlights/' + loaded.id + '/seats-' + plane.seatGeneration,
  );
  assert.equal(finalSeats.length, 50);
  const projection = await large.store.get(occupancyPath(loaded.id));
  assert.equal(projection.ready, true);
  assert.equal(projection.generation, plane.seatGeneration);
  assert.deepEqual(projection.occupied, finalSeats.map(({ id }) => id).sort());
  assert.equal(new Set(finalSeats.map(({ uid }) => uid)).size, 50);
  const [changed] = await large.valid('cabin-passenger-0');
  assert.equal(changed.aircraft, 'B738');
  assert.equal(changed.seatGeneration, plane.seatGeneration);
  assert.equal(
    (
      await large.call('/account/ticket/cancel', 'cabin-passenger-0', {
        reference: changed.reference,
      })
    ).status,
    200,
  );
  assert.equal((await large.store.get(walletPath('cabin-passenger-0'))).reservedSm, 0);
  assert.equal(
    await large.store.get(
      'reservationFlights/' + loaded.id + '/seats-' + plane.seatGeneration + '/' + changed.seat,
    ),
    null,
  );

  assert.equal(
    (await large.admin('end', { id: loaded.id, status: 'cancelled', confirmed: 49 })).status,
    200,
  );
  assert.equal((await large.store.get(occupancyPath(loaded.id))).ready, false);
  const { memoryStore } = require('./helpers/memory-store.cjs');
  const erased = memoryStore(Object.fromEntries(large.rows));
  erased.rows.delete(occupancyPath(loaded.id)); // guarded account removal invalidates the frozen projection
  for (let i = 0; i < 5; i++) {
    await settleCabinChanges(shadowLarge, large.now, 12);
    await settleCabinChanges(withCabinOccupancy(erased, true), large.now, 12);
  }
  assert.equal(await large.store.get('skyclubCabinChanges/' + loaded.id), null);
  assert.equal((await large.store.get(occupancyPath(loaded.id))).ready, true);
  assert.deepEqual((await large.store.get(occupancyPath(loaded.id))).occupied, []);
  assert.equal(await erased.get('skyclubCabinChanges/' + loaded.id), null);
  assert.equal(
    await erased.get(occupancyPath(loaded.id)),
    null,
    'frozen projection invalidated by erasure cannot revive',
  );
  // A flight sold before the catalog update still sees the exact old seat and class.
  const transition = world();
  Object.assign(transition.env, w.env);
  const old = await transition.publish({ aircraft: 'B788' });
  const oldLayout = resolveCabinLayout('B788', { version: 5 });
  const binding = {
    ...old,
    family: oldLayout.family,
    version: oldLayout.version,
  };
  transition.rows.set('reservationFlights/' + old.id, binding);
  transition.rows.set(walletPath('legacy'), { sm: 1000, reservedSm: 0, xp: 0 });
  const legacyInput = await transition.input(old.id, '45D', 'Legacy');
  assert.equal(legacyInput.version, 5);
  const legacyQuote = await transition.call('/quote', 'legacy', legacyInput);
  assert.equal(legacyQuote.status, 200);
  const legacySale = await transition.call('/reservations', 'legacy', {
    ...legacyInput,
    skyclubQuote: legacyQuote.data.skyclubQuote,
  });
  assert.equal(legacySale.status, 200);
  assert.equal(legacySale.data.version, 5);
  const legacyUpgrade = await transition.call('/account/ticket/seat', 'legacy', {
    action: 'quote',
    reference: legacySale.data.reference,
    seat: '1A',
  });
  assert.equal(legacyUpgrade.status, 200);
  assert(legacyUpgrade.data.differenceSm > 0);
  const manifest = await transition.call('/admin/manifest?flight=' + old.id, 'owner');
  assert.equal(manifest.status, 200);
  assert.equal(manifest.data.flight.version, 5);
  const fresh = await transition.publish({ aircraft: 'B788', date: '2027-01-11' });
  const newInput = await transition.input(fresh.id, '1A', 'Fresh');
  assert.equal(newInput.version, 6);
  assert.equal(
    (await transition.call('/quote', 'legacy', { ...newInput, cabin: 'first' })).data.error,
    'seat',
  );

  console.log(
    'PASS: SkyClub booking price, ownership, race, hold, upgrade, refund, takeoff and aircraft replacement',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
