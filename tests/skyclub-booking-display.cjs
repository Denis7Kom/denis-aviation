const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const { displaySkyMiles } = await import('../src/booking/display-price.js');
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
  assert.match(source, /displaySkyMiles\(price\)/);
  assert.match(source, /milesNote\.hidden = !insufficient/);
  assert.doesNotMatch(source, /words\.reserve \+ .*SM/);
  console.log(
    'PASS: whole-mile display, no duplicate amount, compact passenger notes and retained policy link',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
