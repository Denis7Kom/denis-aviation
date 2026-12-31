const assert = require('node:assert/strict');

(async () => {
  const { skyclubProgress, skyclubReward, skyclubSeatPrice } =
    await import('../src/data/skyclub-economy.js');
  const transitions = [
    [1, 'Explorer', 0],
    [4, 'Bronze', 5],
    [7, 'Silver', 10],
    [11, 'Gold', 15],
    [16, 'Platinum', 20],
    [22, 'Diamond', 25],
    [30, 'Legend', 30],
  ];
  for (const [index, [level, status, discount]] of transitions.entries()) {
    const xp = 300 * (level - 1);
    assert.deepEqual(skyclubProgress(xp), {
      xp,
      level,
      status,
      discountPercent: discount,
      levelXp: 0,
    });
    if (index > 0) {
      assert.equal(skyclubProgress(xp - 1).status, transitions[index - 1][1]);
      assert.equal(skyclubProgress(xp - 1).levelXp, 299);
    }
  }
  assert.equal(skyclubProgress(30_000).level, 101);
  assert.deepEqual(skyclubReward(7_200_000), { sm: 200, xp: 200 });
  assert.deepEqual(skyclubReward(1_800_000), { sm: 50, xp: 125 });
  assert.deepEqual(skyclubReward(36_000), { sm: 1, xp: 101 });

  const price = (cabin, attributes = [], minutes = 120, discount = 0) =>
    skyclubSeatPrice({ cabin, attributes }, minutes, discount);
  for (const [cabin, attributes, tariff, sm] of [
    ['economy', ['window', 'aisle', 'last'], 'economy', 0],
    ['economy', ['front', 'quiet'], 'preferred', 40],
    ['economy', ['extraLegroom', 'front'], 'extraLegroom', 80],
    ['economy', ['exit', 'extraLegroom', 'window'], 'exit', 100],
    ['comfort', ['extraLegroom', 'exit'], 'premiumEconomy', 250],
    ['business', ['exit'], 'business', 350],
    ['first', [], 'first', 700],
  ]) {
    assert.equal(price(cabin, attributes).tariff, tariff);
    assert.equal(price(cabin, attributes).sm, sm);
  }
  assert.equal(price('economy', ['exit'], 91, 5).sm, 86);
  assert.equal(price('business', [], 120, 5).sm, 333);
  assert.throws(() => price('first', [], 0), RangeError);
  assert.throws(() => price('first', [], 120, 100), RangeError);
  assert.throws(() => price('constructor'), RangeError);
  assert.throws(() => skyclubReward(-1000), RangeError);
  assert.throws(() => skyclubProgress(-1), RangeError);
  console.log(
    'PASS: SkyClub rewards, level boundaries, seat tariffs, maximum premium and rounding',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
