const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  await import('../airport-place-labels.js');
  const { passengerPlace, passengerRoute, choosingFlight } =
    await import('../src/booking/flight-picker.js');
  assert.equal(
    passengerRoute({ departure: 'LIRN', arrival: 'LEAL' }, 'ru'),
    'Неаполь (NAP) → Аликанте (ALC)',
  );
  assert.equal(passengerPlace('LEAL', 'en'), 'Alicante (ALC)');
  assert.equal(passengerPlace('ZZZZ', 'it'), 'ZZZZ');
  assert.equal(choosingFlight(false, true), true);
  assert.equal(choosingFlight(false, false), false);
  assert.equal(choosingFlight(true, true), false);
  for (const file of ['index.html', 'flights/index.html']) {
    const html = fs.readFileSync(file, 'utf8');
    assert.equal(
      (html.match(/data-booking-switch\b/g) ?? []).length,
      1,
      'one contextual switch in ' + file,
    );
    assert.equal((html.match(/data-booking-flights\b/g) ?? []).length, 1, 'one picker in ' + file);
    assert.match(
      html,
      /<a\s+class="button flight-switch"\s+data-booking-switch\s+href="[^"]*flights\/#sim-reservations"\s+hidden\s*>/,
    );
  }
  const main = fs.readFileSync('src/booking/main.js', 'utf8');
  assert.match(main, /let pickingFlight = !docked && !wanted;/);
  assert.match(main, /selectingFlight\(\) \|\| busy \|\| uncertain \|\| currentOwn\(\)/);
  assert.match(main, /form\.addEventListener\('submit',[\s\S]*?if \(\s*selectingFlight\(\)/);
  assert.match(main, /await showTicket\.print\(printPass\)/);
  console.log(
    'PASS: passenger-friendly route labels, direct booking, one contextual switch and chooser purchase guard',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
