const assert = require('node:assert/strict');
const fs = require('node:fs');
const { bookingWorld } = require('./helpers/booking-world.cjs');

(async () => {
  const w = (await bookingWorld())();
  const get = () => w.call('/admin/settings', 'owner');
  const set = (data) => w.call('/admin/settings', 'owner', data);
  assert.equal((await get()).data.ownerPurchaseNotices, true);
  assert.equal(
    (await w.call('/admin/settings', 'passenger', { ownerPurchaseNotices: false })).status,
    403,
  );
  for (const value of [0, 1, 'false', null])
    assert.equal((await set({ ownerPurchaseNotices: value })).status, 400);
  assert.equal((await set({ skyclubDiscountPercent: 20, discountPercent: 50 })).status, 200);
  assert.equal((await set({ ownerPurchaseNotices: false })).status, 200);
  assert.equal((await get()).data.ownerPurchaseNotices, false);
  assert.equal((await get()).data.skyclubDiscountPercent, 20);
  assert.equal((await get()).data.discountPercent, 50);
  w.now += 60_000;
  assert.equal((await set({ ownerPurchaseNotices: true })).status, 200);
  const since = w.now;
  assert.equal((await w.store.get('bookingSettings/current')).ownerPurchaseNoticesSince, since);
  w.now += 60_000;
  assert.equal((await set({ ownerPurchaseNotices: true })).status, 200);
  assert.equal(
    (await w.store.get('bookingSettings/current')).ownerPurchaseNoticesSince,
    since,
    'idempotent enable does not suppress newer sales',
  );
  assert.equal((await set({ skyclubDiscountPercent: 40 })).status, 200);
  assert.equal((await get()).data.ownerPurchaseNotices, true);
  assert.equal((await w.store.get('bookingSettings/current')).ownerPurchaseNoticesSince, since);
  const admin = fs.readFileSync('src/pages/admin.html', 'utf8');
  const account = fs.readFileSync('src/pages/account.html', 'utf8');
  const block = account.slice(
    account.indexOf('data-owner-purchase-notices hidden'),
    account.indexOf('</li>', account.indexOf('data-owner-purchase-notices hidden')),
  );
  assert.ok(
    block.includes('role="switch"') &&
      block.includes('aria-labelledby="owner-purchase-notices-label"'),
  );
  assert.ok(!admin.includes('data-admin-purchase-notices'), 'owner topic moved out of discounts');
  assert.ok(
    !admin.includes('name="discountPercent"') && admin.includes('name="skyclubDiscountPercent"'),
    'only the SkyMiles input is exposed',
  );
  assert.match(
    fs.readFileSync('src/admin/main.js', 'utf8'),
    /api\('\/admin\/settings', \{ skyclubDiscountPercent: value \}\)/,
  );
  console.log(
    'PASS: owner-only purchase notice switch, default, enable cutoff, and other settings preserved',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
