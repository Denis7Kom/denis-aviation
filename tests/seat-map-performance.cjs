const assert = require('node:assert/strict');

// #495: sizing must agree with the drawing, and unchanged seats cause no DOM writes.
(async () => {
  const { drawDeck } = await import('../src/booking/aircraft-drawing.js');
  const { createSeatMarker } = await import('../src/booking/seat-map.js');
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  let cases = 0;
  for (const code of 'E190 B735 B739 B772 B77W B78X A320 A321 A339 A359 B748 A388'.split(' ')) {
    const { decks, engines } = resolveCabinLayout(code);
    for (const deck of decks)
      for (const width of [320, 390, 950, 1326])
        for (const tall of [true, false])
          for (const close of [true, false]) {
            const source = { ...deck, engines };
            const options = { tall, width, close };
            const full = drawDeck(source, options);
            assert.deepEqual(drawDeck(source, { ...options, measureOnly: true }), {
              width: full.width,
              height: full.height,
            });
            cases++;
          }
  }

  // #627: the 320px phone has a 286px inner viewport. Keep every seat inside
  // it without an inner scrollbar, for current and issued legacy widebody maps.
  let narrowCases = 0;
  for (const code of 'B772 B77L B77W B788 B789 B78X B763 A332 A339 A359 A35K B748 A388 A343'.split(
    ' ',
  )) {
    for (const version of [5, 6]) {
      const layout = resolveCabinLayout(code, { version });
      if (!layout) continue;
      for (const deck of layout.decks) {
        for (const width of [272, 280, 286, 296, 320, 366, 390]) {
          const source = { ...deck, engines: layout.engines };
          const options = { tall: true, width, close: false };
          const full = drawDeck(source, options);
          assert.deepEqual(drawDeck(source, { ...options, measureOnly: true }), {
            width: full.width,
            height: full.height,
          });
          assert.equal(full.width, width);
          const expected = deck.plan.flatMap(({ rows = [] }) =>
            rows.flatMap(({ blocks }) => blocks.flat().map(({ id }) => id)),
          );
          assert.deepEqual(full.seats.map(({ seat }) => seat.id).sort(), expected.sort());
          for (const { seat, x, y, width: w, height: h } of full.seats) {
            assert(x >= -0.01 && x + w <= width + 0.01, code + ' ' + seat.id + ' ' + width);
            assert(y >= -0.01 && y + h <= full.height + 0.01);
            if (width >= 286) assert(w >= 24 - 0.01 && h >= 24 - 0.01, code + ' ' + seat.id);
          }
          narrowCases++;
        }
      }
    }
  }

  function seat() {
    const attributes = new Map();
    let writes = 0;
    let disabled;
    let textContent;
    return {
      value: '12A',
      dataset: { about: 'Seat 12A, window' },
      attributes,
      get writes() {
        return writes;
      },
      get disabled() {
        return disabled;
      },
      set disabled(value) {
        writes++;
        disabled = value;
      },
      lastElementChild: {
        get textContent() {
          return textContent;
        },
        set textContent(value) {
          writes++;
          textContent = value;
        },
      },
      toggleAttribute(key, value) {
        writes++;
        if (value) attributes.set(key, '');
        else attributes.delete(key);
      },
      setAttribute(key, value) {
        writes++;
        attributes.set(key, value);
      },
      removeAttribute(key) {
        writes++;
        attributes.delete(key);
      },
    };
  }
  const button = seat();
  const marker = createSeatMarker();
  marker(button, false, '', false, 'taken');
  assert.equal(button.disabled, false);
  assert.equal(button.lastElementChild.textContent, 'A');
  assert.equal(button.attributes.get('aria-label'), 'Seat 12A, window');
  const first = button.writes;
  marker(button, false, '', false, 'taken');
  assert.equal(button.writes, first, 'unchanged seat: zero writes');
  button.dataset.about += ', 40 SM';
  marker(button, false, '', false, 'taken');
  assert.equal(button.writes, first + 1, 'price-only change updates just the accessible label');
  assert.equal(button.attributes.get('aria-label'), 'Seat 12A, window, 40 SM');
  button.dataset.about = 'Seat 12A, window';
  marker(button, false, '', true, 'taken');
  assert.equal(button.attributes.get('aria-pressed'), 'true');
  marker(button, true, 'Anna Rossi', false, 'taken');
  assert.equal(button.disabled, false);
  assert.equal(button.attributes.get('aria-disabled'), 'true');
  assert.equal(button.lastElementChild.textContent, 'AR');
  assert.equal(button.attributes.get('aria-label'), 'Seat 12A, window, taken: Anna Rossi');
  const named = button.writes;
  marker(button, true, 'Anna Rossi', false, 'taken');
  assert.equal(button.writes, named);
  marker(button, true, '', false, 'taken');
  assert.equal(button.disabled, true);
  assert.equal(button.attributes.has('aria-disabled'), false);
  assert.equal(button.attributes.has('data-named'), false);
  marker(button, false, '', false, 'taken');
  assert.equal(button.disabled, false);
  const replacement = seat();
  marker(replacement, false, '', false, 'taken');
  assert(replacement.writes > 0, 'new node must be initialized');

  const admin = seat();
  const manifestMarker = createSeatMarker({ manifest: true });
  manifestMarker(admin, false, '', false, 'taken');
  assert.equal(admin.disabled, true);
  manifestMarker(admin, true, 'Anna Rossi', false, 'taken');
  assert.equal(admin.disabled, false);
  assert.equal(admin.attributes.has('data-named'), false);
  assert.equal(admin.attributes.get('aria-label'), 'Seat 12A, window, Anna Rossi');

  const showcase = seat();
  createSeatMarker({ view: true })(showcase, false, '', false, 'taken');
  assert.equal(showcase.attributes.has('aria-pressed'), false);
  console.log(
    `PASS: cabin performance: ${cases} sizing cases, ${narrowCases} narrow viewport cases, unchanged seat and mode checks`,
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
