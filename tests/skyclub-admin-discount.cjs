const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const { skyclubSeatPrice } = await import('../src/data/skyclub-economy.js');
  const { walletPath } = await import('../booking-service/skyclub-wallet.js');
  const seat = { cabin: 'business', attributes: [] };
  assert.deepEqual(skyclubSeatPrice(seat, 120, 30, 20), {
    version: 2,
    tariff: 'business',
    plannedMinutes: 120,
    discountPercent: 30,
    adminDiscountPercent: 20,
    effectiveDiscountPercent: 50,
    baseSm: 350,
    sm: 175,
  });
  assert.equal(skyclubSeatPrice(seat, 120, 30, 90).sm, 0);
  assert.throws(() => skyclubSeatPrice(seat, 120, 30, 101), RangeError);
  assert.throws(() => skyclubSeatPrice(seat, 120, 30, -1), RangeError);
  const world = await bookingWorld();
  const w = world();
  Object.assign(w.env, {
    SKYCLUB_V2_ACCRUAL: 'true',
    SKYCLUB_V2_SETTLEMENT: 'true',
    SKYCLUB_V2_REDEMPTION: 'true',
    SKYCLUB_V2_UI: 'true',
  });
  const putWallet = (uid) =>
    w.rows.set(walletPath(uid), { sm: 1500, reservedSm: 0, xp: 8700, legacyDurationMs: 0 });
  putWallet('legend');
  putWallet('new');
  const get = () => w.call('/admin/settings', 'owner');
  const set = (data) => w.call('/admin/settings', 'owner', data);
  assert.equal((await get()).data.skyclubDiscountPercent, 0);
  assert.equal((await get()).data.discountPercent, 100);
  assert.equal(
    (await w.call('/admin/settings', 'legend', { skyclubDiscountPercent: 20 })).status,
    403,
  );
  for (const value of [-1, 101, 2.5, '20', null])
    assert.equal((await set({ skyclubDiscountPercent: value })).status, 400);
  assert.equal((await set({ discountPercent: 50 })).status, 200);
  assert.equal((await set({ skyclubDiscountPercent: 20 })).status, 200);
  assert.equal((await get()).data.discountPercent, 50);
  assert.equal((await get()).data.skyclubDiscountPercent, 20);
  assert.equal((await set({ discountPercent: 60 })).status, 200);
  assert.equal((await get()).data.skyclubDiscountPercent, 20);
  const flight = await w.publish();
  const availability = await w.call('/availability?flight=' + flight.id);
  assert.equal(availability.data.skyclubAdminDiscountPercent, 20);
  const input = await w.input(flight.id, '2A', 'legend');
  const quote = await w.call('/quote', 'legend', input);
  assert.equal(quote.status, 200, JSON.stringify(quote));
  assert.equal(quote.data.skyclubPrice.discountPercent, 30);
  assert.equal(quote.data.skyclubPrice.adminDiscountPercent, 20);
  assert.equal(quote.data.skyclubPrice.effectiveDiscountPercent, 50);
  assert.equal(quote.data.skyclubPrice.sm, Math.round(quote.data.skyclubPrice.baseSm * 0.5));
  assert.equal((await set({ skyclubDiscountPercent: 40 })).status, 200);
  const changed = await w.call('/reservations', 'legend', {
    ...input,
    skyclubQuote: quote.data.skyclubQuote,
  });
  assert.equal(changed.data.error, 'quoteChanged');
  assert.equal((await w.store.get(walletPath('legend'))).reservedSm, 0);
  const fresh = await w.call('/quote', 'legend', input);
  assert.equal(fresh.data.skyclubPrice.effectiveDiscountPercent, 70);
  const sale = await w.call('/reservations', 'legend', {
    ...input,
    skyclubQuote: fresh.data.skyclubQuote,
  });
  assert.equal(sale.status, 200, JSON.stringify(sale));
  assert.equal((await w.store.get(walletPath('legend'))).reservedSm, sale.data.skyclubPrice.sm);
  assert.equal((await set({ skyclubDiscountPercent: 0 })).status, 200);
  const newQuote = await w.call('/quote', 'new', await w.input(flight.id, '3A', 'new'));
  assert.equal(newQuote.data.skyclubPrice.discountPercent, 30);
  assert.equal(newQuote.data.skyclubPrice.adminDiscountPercent, undefined);
  const upgrade = await w.call('/account/ticket/seat', 'legend', {
    action: 'quote',
    reference: sale.data.reference,
    seat: '3A',
  });
  assert.equal(upgrade.status, 200, JSON.stringify(upgrade));
  assert.equal(upgrade.data.sm, Math.round(newQuote.data.skyclubPrice.baseSm * 0.3));
  const retained = await w.store.get('reservationUsers/legend/tickets/' + sale.data.reference);
  assert.equal(retained.skyclubPrice.adminDiscountPercent, 40);
  assert.equal(retained.skyclubPrice.sm, sale.data.skyclubPrice.sm);
  const moved = await w.call('/account/ticket/seat', 'legend', {
    action: 'change',
    reference: sale.data.reference,
    seat: '3A',
    operation: crypto.randomUUID(),
    skyclubQuote: upgrade.data.skyclubQuote,
  });
  assert.equal(moved.status, 200, JSON.stringify(moved));
  assert.equal(moved.data.skyclubPrice.adminDiscountPercent, 40);
  assert.equal(moved.data.skyclubPrice.effectiveDiscountPercent, 70);
  assert.equal((await set({ skyclubDiscountPercent: 100 })).status, 200);
  const free = await w.call('/quote', 'new', await w.input(flight.id, '4A', 'new'));
  assert.equal(free.data.skyclubPrice.sm, 0);
  assert.equal(free.data.skyclubPrice.effectiveDiscountPercent, 100);
  const freeSale = await w.call('/reservations', 'new', {
    ...(await w.input(flight.id, '4A', 'new')),
    skyclubQuote: free.data.skyclubQuote,
  });
  assert.equal(freeSale.status, 200, JSON.stringify(freeSale));
  assert.equal((await w.store.get(walletPath('new'))).reservedSm, 0);
  console.log(
    'PASS: owner-only additive discounts, cap, quote changes, existing snapshot and free booking',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
