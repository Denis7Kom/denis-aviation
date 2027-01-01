const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const { displaySkyMiles, draftSkyMiles, effectiveSkyMilesDiscount } =
    await import('../src/booking/display-price.js');
  const { fareRows } = await import('../src/booking/ticket-view.js');
  const { skyclubWords } = await import('../src/data/skyclub-words.js');
  const { skyclubSeatPrice } = await import('../src/data/skyclub-economy.js');
  const exact = skyclubSeatPrice({ cabin: 'economy', attributes: ['exit'] }, 68, 0);
  assert.notEqual(exact.baseSm, Math.round(exact.baseSm));
  assert.deepEqual(displaySkyMiles(exact), { base: '83 SM', total: '83 SM', showBase: false });
  assert.deepEqual(displaySkyMiles({ baseSm: 82.66666666666667, sm: 78 }), {
    base: '83 SM',
    total: '78 SM',
    showBase: true,
  });
  assert.deepEqual(displaySkyMiles({ baseSm: 0, sm: 0 }), {
    base: '0 SM',
    total: '0 SM',
    showBase: false,
  });
  const business = { cabin: 'business', attributes: ['window'] };
  const draft = { seat: business, minutes: 120, statusDiscount: 0, adminDiscount: 20 };
  assert.deepEqual(draftSkyMiles(draft), {
    base: '350 SM',
    total: '280 SM',
    showBase: true,
    discount: '−20%',
    estimated: true,
  });
  assert.deepEqual(draftSkyMiles({ ...draft, statusDiscount: 10 }), {
    base: '350 SM',
    total: '245 SM',
    showBase: true,
    discount: '−30%',
    estimated: true,
  });
  const price = skyclubSeatPrice(business, 120, 25, 80);
  assert.deepEqual(draftSkyMiles({ ...draft, price }), {
    base: '350 SM',
    total: '0 SM',
    showBase: true,
    discount: '−100%',
    estimated: false,
  });
  const confirmed = skyclubSeatPrice(business, 90, 15, 20);
  assert.deepEqual(draftSkyMiles({ ...draft, price: confirmed }), {
    base: '325 SM',
    total: '211 SM',
    showBase: true,
    discount: '−35%',
    estimated: false,
  });
  assert.deepEqual(
    draftSkyMiles({ ...draft, seat: { cabin: 'economy', attributes: ['window'] } }),
    {
      base: '0 SM',
      total: '0 SM',
      showBase: false,
      discount: '',
      estimated: true,
    },
  );
  assert.equal(draftSkyMiles({ ...draft, minutes: 0 }), null);
  assert.equal(draftSkyMiles({ ...draft, adminDiscount: 0 }).discount, '');
  assert.equal(effectiveSkyMilesDiscount({ discountPercent: 5 }), 5);
  for (const language of ['ru', 'en', 'it']) {
    assert.equal(fareRows({ skyclubPrice: confirmed }, language)[0][1], '35%');
    assert.equal(fareRows({ skyclubPrice: price }, language)[0][1], '100%');
    assert.equal(fareRows({ skyclubPrice: { discountPercent: 5, sm: 12 } }, language)[0][1], '5%');
    assert.ok(skyclubWords[language].guestQuote && skyclubWords[language].retryQuote);
  }
  assert.deepEqual(
    Object.values(skyclubWords).map(({ price }) => price),
    ['Стоимость', 'Price', 'Prezzo'],
  );
  const html = fs.readFileSync('src/pages/booking-article.html', 'utf8');
  const notes = html.slice(
    html.indexOf('class="air-ticket-notes"'),
    html.indexOf('data-ranking-notice'),
  );
  assert.ok(notes.includes('booking-name-note') && notes.includes('booking-email-note'));
  assert.equal((notes.match(/<small/g) || []).length, 2);
  assert.doesNotMatch(notes, /booking-cabin-policy/);
  const policy = html.slice(
    html.indexOf('id="booking-cabin-policy"'),
    html.indexOf('data-booking-next'),
  );
  assert.match(policy, /privacy\/#privacy/);
  assert.match(html, /aria-describedby="booking-cabin-policy"/);
  assert.doesNotMatch(policy, /hidden/);
  const source = fs.readFileSync('src/booking/main.js', 'utf8');
  assert.match(source, /draftSkyMiles\(\{/);
  assert.match(html, /data-ticket-field="discount" hidden/);
  assert.match(html, /data-ticket-field="price-note" role="status" hidden/);
  assert.match(source, /milesNote\.hidden = !insufficient/);
  assert.doesNotMatch(source, /words\.reserve \+ .*SM/);
  console.log(
    'PASS: whole-mile display, no duplicate amount, compact passenger notes and retained policy link',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
