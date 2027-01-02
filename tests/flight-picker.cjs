const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  await import('../airport-place-labels.js');
  const { passengerPlace, passengerRoute, passengerAircraft, choosingFlight, renderFlightPicker } =
    await import('../src/booking/flight-picker.js');
  assert.equal(
    passengerRoute({ departure: 'LIRN', arrival: 'LEAL' }, 'ru'),
    'Неаполь (NAP) → Аликанте (ALC)',
  );
  assert.equal(passengerPlace('LEAL', 'en'), 'Alicante (ALC)');
  assert.equal(passengerPlace('ZZZZ', 'it'), 'ZZZZ');
  for (const [code, name] of [
    ['B739', 'Boeing 737-900'],
    ['B77W', 'Boeing 777-300ER'],
    ['MD11', 'McDonnell Douglas MD-11'],
    ['ZZZZ', 'ZZZZ'],
    ['constructor', 'constructor'],
    [undefined, ''],
  ])
    assert.equal(passengerAircraft(code), name);
  // The actual card uses native button text, not an inaccessible tooltip or a second action.
  const element = (tag) => ({
    tag,
    dataset: {},
    children: [],
    attrs: {},
    hidden: false,
    setAttribute(key, value) {
      this.attrs[key] = value;
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    replaceChildren(...nodes) {
      this.children = nodes;
    },
    contains: () => false,
  });
  globalThis.document = { createElement: element };
  const root = element('div');
  const offers = [
    { id: 'a', departure: 'LIRN', arrival: 'LEAL', aircraft: 'B739' },
    { id: 'b', departure: 'LIRN', arrival: 'LEAL', aircraft: 'B77W' },
    { id: 'c', departure: 'LIRN', arrival: 'LEAL', aircraft: 'ZZZZ' },
  ];
  for (const locale of ['ru', 'en', 'it']) {
    renderFlightPicker(root, offers, {
      visible: true,
      selected: 'b',
      disabled: false,
      locale,
      labels: { choose: 'Choose', buyFlight: 'Buy', currentTicket: 'Own' },
      owned: () => false,
      when: () => '12:00',
    });
    assert.deepEqual(
      root.children.map((button) => button.dataset.flight),
      ['a', 'b', 'c'],
    );
    assert.deepEqual(
      root.children.map((button) => button.children[2].textContent),
      ['Boeing 737-900', 'Boeing 777-300ER', 'ZZZZ'],
    );
    assert.ok(root.children.every((button) => button.tag === 'button' && button.type === 'button'));
    assert.equal(root.children[1].attrs['aria-pressed'], 'true');
  }
  assert.deepEqual(
    offers.map((offer) => offer.aircraft),
    ['B739', 'B77W', 'ZZZZ'],
  );
  delete globalThis.document;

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
  assert.match(main, /aboutNode\.textContent = \[[\s\S]*?passengerAircraft\(itinerary\.aircraft\)/);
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
