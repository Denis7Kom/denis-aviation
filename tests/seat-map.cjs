const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// TCS-BOOK-11: kinds, prices and facts of the seats on the scheme (DA-FR-158).
(async () => {
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const { drawDeck } = await import('../src/booking/aircraft-drawing.js');
  const { findSeat, initials, seatFacts, seatLegend, seatPlaceSummary } =
    await import('../src/booking/seat-map.js');
  const { quoteFare } = await import('../booking-service/fare.js');
  const { skyclubPoints } = await import('../src/data/skyclub-points.js');

  // DA-FR-178: the letters on a named seat.
  for (const [name, letters] of [
    ['Anna Rossi', 'AR'],
    [' анна  мария росси ', 'АМ'],
    ['denis7', 'DE'],
    ['Я', 'Я'],
    ['😀cat', '😀C'],
  ])
    assert.equal(initials(name), letters);

  const fare = (seat) => quoteFare('UMMS', 'UUDD', seat, 90).fareCents;
  const ordinary = fare({ cabin: 'economy', attributes: ['standard'] });
  // The range written in the legend, as numbers.
  const range = (price) => {
    if (price === 'ordinary price') return [1, 1];
    if (price.startsWith('+')) return Array(2).fill(1 + parseFloat(price) / 100);
    const [low, high = low] = price.slice(1).split('–').map(Number);
    return [low, high];
  };
  for (const code of 'E190 B735 B736 B737 B738 B739 B763 B772 B77L B77W B788 B789 B78X A319 A320 A321 A332 A339 A359 A35K BCS1 CRJ7 B748 A388'.split(
    ' ',
  )) {
    const layout = resolveCabinLayout(code);
    const legend = new Map(seatLegend(layout, 'en').map((line) => [line.kind, line]));
    const seats = layout.sections.flatMap(({ rows }) =>
      rows.flatMap(({ blocks }) => blocks.flat()),
    );
    assert.deepEqual(
      [...legend.keys()],
      layout.sections.map(({ cabin }) => cabin),
      code + ': only its own classes',
    );
    for (const seat of seats) {
      const ratio = fare(seat) / ordinary;
      const line = legend.get(seat.cabin);
      const [low, high] = range(line.price);
      if (seat.cabin !== 'economy')
        assert(ratio > low - 0.006 && ratio < high + 0.006, `${code} ${seat.id}: ${ratio}`);
      else {
        // The highest premium applies; the last row takes ten per cent off it.
        const has = (id) => seat.attributes.includes(id);
        const premium = has('exit') ? 1.2 : has('front') ? 1.1 : has('quiet') ? 1.03 : 1;
        assert(
          Math.abs(ratio - premium * (has('last') ? 0.9 : 1)) < 0.006,
          `${code} ${seat.id}: ${ratio}`,
        );
        if (!has('last') && has('exit'))
          assert(line.about.includes(` +${Math.round((premium - 1) * 100)}\u00a0%`));
      }
      assert.equal(findSeat(layout, seat.id), seat);
    }

    // TCS-BOOK-13: every seat is drawn once, inside the page, over no other seat.
    for (const view of [
      { tall: false, width: 1252 },
      { tall: false, width: 1326, close: true },
      { tall: true, width: 390 },
      { tall: true, width: 320 },
    ]) {
      const drawn = layout.decks.flatMap((deck) => {
        const picture = drawDeck({ ...deck, family: layout.family }, view);
        assert.doesNotMatch(picture.svg, /NaN|undefined/, code);
        const places = picture.seats;
        // TCS-BOOK-15: the exits over the wing of a narrow aircraft lie between its edges.
        if (!view.tall && ['E190', 'B735', 'B739', 'A320'].includes(code)) {
          const long = picture.width - 40;
          for (const { seat, x, width } of places.filter(
            ({ seat }) => seat.attributes.includes('exit') && parseInt(seat.id, 10) < 20,
          ))
            assert(
              x > long * 0.345 && x + width < long * 0.58,
              `${code} ${seat.id}: over the wing`,
            );
        }
        // TCS-BOOK-23: the number of a row is in the middle of every aisle (DA-FR-292).
        const [side, size] = view.tall ? ['x', 'width'] : ['y', 'height'];
        const lines = Map.groupBy(places, ({ seat }) => parseInt(seat.id, 10));
        const marks = [
          ...picture.svg
            .match(/<g class="aircraft-numbers">.*?<\/g>/)[0]
            .matchAll(/x="([\d.]+)" y="([\d.]+)">(\d+)</g),
        ].map(([, x, y, row]) => ({ row: +row, middle: view.tall ? +x : y - 4 }));
        for (const { number, blocks } of deck.plan.flatMap(({ cabin, rows }) =>
          cabin ? rows : [],
        )) {
          const middles = marks.filter(({ row }) => row === number).map(({ middle }) => middle);
          assert.equal(middles.length, blocks.length - 1, `${code} row ${number}: every aisle`);
          blocks.slice(1).forEach((block, aisle) => {
            // Beside a toilet there is no seat to measure from.
            if (!block.length || !blocks[aisle].length) return;
            const near = (list) => lines.get(number).filter(({ seat }) => list.includes(seat));
            const reach = (list) => [
              Math.min(...near(list).map((place) => place[side])),
              Math.max(...near(list).map((place) => place[side] + place[size])),
            ];
            const [first, second] = [reach(blocks[aisle]), reach(block)].sort(
              (one, two) => one[0] - two[0],
            );
            assert(
              middles.some((middle) => Math.abs(middle - (first[1] + second[0]) / 2) < 0.2),
              `${code} row ${number}: in the middle of the aisle`,
            );
          });
        }
        for (const [index, a] of places.entries()) {
          const least = view.close ? 19.9 : 23.9;
          assert(a.width > least && a.height > 23.9, `${code} ${a.seat.id}: big enough`);
          assert(a.x >= 0 && a.x + a.width <= picture.width, `${code} ${a.seat.id}: inside`);
          assert(a.y >= 0 && a.y + a.height <= picture.height, `${code} ${a.seat.id}: inside`);
          for (const b of places.slice(index + 1))
            assert(
              a.x + a.width < b.x + 0.1 ||
                b.x + b.width < a.x + 0.1 ||
                a.y + a.height < b.y + 0.1 ||
                b.y + b.height < a.y + 0.1,
              `${code}: ${a.seat.id} over ${b.seat.id}`,
            );
        }
        return places.map(({ seat }) => seat.id);
      });
      assert.deepEqual(drawn.sort(), seats.map(({ id }) => id).sort(), code);
    }
  }

  // TCS-BOOK-22: which cabins lie on a page of a computer and which stand nose up (DA-FR-246).
  const lies = (code, width, version) => {
    const { decks, engines } = resolveCabinLayout(code, { version });
    return decks.every(
      (deck) => drawDeck({ ...deck, engines }, { tall: false, width, close: true }).width <= width,
    );
  };
  for (const code of 'E190 B735 B739 A320 A321 A339 B772 B77W B78X A388'.split(' '))
    assert(lies(code, 1326), code + ' lies on a laptop');
  assert(!lies('A359', 1326, 5), 'the original A350 stands on a laptop');
  assert(lies('A359', 1326), 'the shorter 248-seat A350-900 fits on a laptop');
  assert(!lies('A388', 950), 'the A380 stands on a tablet');
  const field = readFileSync('style.css', 'utf8').match(/\n\.aircraft-viewport \{[^}]*\}/)[0];
  assert.doesNotMatch(field, /max-height/, 'the scheme has no scroll of its own');

  // Inspect each service block on the new and version 5 drawings, in both orientations.
  for (const code of 'E190 B735 B736 B737 B738 B739 B763 B772 B77L B77W B788 B789 B78X A319 A320 A321 A332 A339 A359 A35K BCS1 CRJ7 B748 A388'.split(
    ' ',
  )) {
    const maps = new Set([resolveCabinLayout(code), resolveCabinLayout(code, { version: 5 })]);
    for (const layout of maps) {
      if (!layout) continue;
      for (const deck of layout.decks) {
        const facilities = deck.plan.flatMap(({ room }) => room ?? []);
        for (const tall of [true, false]) {
          const { svg } = drawDeck(
            { ...deck, engines: layout.engines },
            { tall, width: tall ? 320 : 1440 },
          );
          for (const type of ['wcWide', 'galley']) {
            const drawn = [
              ...svg.matchAll(
                new RegExp(
                  `<g data-room="${type}"><rect class="aircraft-room"[^>]+/><g class="aircraft-icon"`,
                  'g',
                ),
              ),
            ];
            assert.equal(
              drawn.length,
              facilities.filter((item) => item === type).length,
              code + ' ' + type,
            );
          }
        }
      }
    }
  }

  const a321 = resolveCabinLayout('A321');
  assert.deepEqual(seatFacts(findSeat(a321, '8B'), 'ru'), {
    cabin: 'Эконом',
    place: 'у окна, у аварийного выхода, больше места для ног',
    price: '+20\u00a0% к обычной цене',
  });
  assert.equal(seatPlaceSummary(findSeat(a321, '8B'), 'ru'), 'У выхода');
  assert.equal(seatPlaceSummary(findSeat(a321, '8B'), 'en'), 'Exit seat');
  assert.equal(seatPlaceSummary(findSeat(a321, '8B'), 'it'), 'Fila uscita');
  assert.equal(seatPlaceSummary(findSeat(a321, '33B'), 'ru'), 'Последний ряд');
  assert.equal(seatPlaceSummary(findSeat(a321, '13B'), 'ru'), 'Тихий ряд');
  assert.equal(seatPlaceSummary(findSeat(a321, '6B'), 'ru'), '1-й ряд');
  const standalone = {
    exit: ['У выхода', 'Exit seat', 'Fila uscita'],
    last: ['Последний ряд', 'Last row', 'Ultima fila'],
    front: ['1-й ряд', 'First row', 'Prima fila'],
    quiet: ['Тихий ряд', 'Quiet row', 'Fila tranquilla'],
    solo: ['Вплотную к окну', 'Right by the window', 'Accanto al finestrino'],
    pair: ['Рядом для двоих', 'Side by side for two', 'Affiancati, per due'],
    extraLegroom: ['Больше места для ног', 'Extra legroom', 'Più spazio per le gambe'],
    window: ['У окна', 'Window', 'Finestrino'],
    aisle: ['У прохода', 'Aisle', 'Corridoio'],
    standard: ['Посередине', 'Middle', 'Centrale'],
  };
  for (const [attribute, values] of Object.entries(standalone)) {
    for (const [index, locale] of ['ru', 'en', 'it'].entries()) {
      assert.equal(seatPlaceSummary({ attributes: [attribute] }, locale), values[index]);
      assert.equal(seatPlaceSummary({ attributes: [] }, locale), '');
    }
  }
  assert.equal(
    seatPlaceSummary({ cabin: 'economy', attributes: ['aisle', 'extraLegroom'] }, 'en'),
    'Extra legroom',
  );
  for (const [index, locale] of ['ru', 'en', 'it'].entries()) {
    assert.equal(
      seatFacts({ cabin: 'economy', attributes: ['window'] }, locale, false).place,
      ['у окна', 'window', 'finestrino'][index],
    );
  }
  for (const locale of ['ru', 'en', 'it']) {
    const row = ['22A', '22B', '22C'].map((id) => findSeat(a321, id));
    assert.equal(new Set(row.map((seat) => seatFacts(seat, locale).price)).size, 1);
    assert.equal(new Set(row.map(fare)).size, 1);
    assert.doesNotMatch(seatLegend(a321, locale).at(-1).about, /окна|window|finestrino/);
    for (const { about, price } of seatLegend(a321, locale, true)) {
      assert.equal(price, '');
      assert.doesNotMatch(about, /[%×,]/, 'catalogue describes capacity, not legacy fares');
    }
  }
  assert.equal(seatFacts(findSeat(a321, '22B'), 'ru').price, 'обычная цена');
  assert.equal(seatFacts(findSeat(a321, '1B'), 'en').price, '×3 against the ordinary price');
  // TCS-BOOK-14: the special rows.
  assert.deepEqual(seatFacts(findSeat(a321, '33B'), 'ru'), {
    cabin: 'Эконом',
    place: 'посередине, последний ряд, спинка не откидывается',
    price: '−10\u00a0% к обычной цене',
  });
  assert.equal(seatFacts(findSeat(a321, '13B'), 'ru').place, 'посередине, тихий ряд');
  assert.equal(seatFacts(findSeat(a321, '6B'), 'ru').price, '+10\u00a0% к обычной цене');
  assert.equal(findSeat(a321, '99Z'), null);
  assert.equal(findSeat(null, '1A'), null);

  // DA-FR-160: 100 points for an hour.
  assert.equal(skyclubPoints(3_600_000), 100);
  assert.equal(skyclubPoints(5.5 * 3_600_000), 550);
  assert.equal(skyclubPoints(0), 0);

  // The seat is chosen only on the ticket section, with neither a class list nor a second map.
  // #436: the shadow of the aircraft has a layer of its own and no fade runs on it while seats light up.
  const sheet = readFileSync('style.css', 'utf8');
  assert.match(sheet.match(/\n\.aircraft-drawing \{[^}]*\}/)[0], /will-change: transform/);
  assert.doesNotMatch(sheet, /\.aircraft\[data-wave\] [^{]*aircraft-shell/);
  assert.doesNotMatch(sheet.match(/@keyframes seat-on \{[^}]*\{[^}]*\}[^}]*\}/)[0], /transform/);
  const home = readFileSync('index.html', 'utf8');
  assert.equal(home.split('data-booking-map').length, 2);
  assert.doesNotMatch(home, /name="cabin"|name="seat"|data-flight-cabin/);
  console.log('PASS: seat kinds, legend prices as counted by the service, SkyClub Points');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
