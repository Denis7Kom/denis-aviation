const assert = require('node:assert/strict');

(async () => {
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const { observeNetwork, OWNER_CID } = await import('../src/live-flight/state.js');
  // Seats of each class and toilets as in docs/CABIN_LAYOUTS_DESIGN.md (DA-FR-169, TCS-BOOK-13).
  const cases = [
    ['B737', 'B731 B732 B733 B734 B735 B736 B737 B738 B739 B37M B38M B39M B3XM', [16, 54, 90], 3],
    ['B777-200', 'B772 B77L', [48, 40, 184], 8],
    ['B777-300', 'B773 B77W', [8, 64, 24, 116], 10],
    ['B787', 'B788 B789 B78X', [40, 14, 192], 8],
    ['A320', 'A318 A319 A320 A19N A20N', [16, 18, 123], 3],
    ['A321', 'A321 A21N', [20, 63, 111], 4],
    ['A330', 'A332 A333 A338 A339', [29, 28, 224], 8],
    ['A350', 'A359 A35K', [56, 56, 219], 9],
    ['B747', 'B741 B742 B743 B744 B748 B74S', [8, 80, 32, 244], 13],
    ['A380', 'A388', [14, 76, 56, 341], 17],
  ];

  for (const [family, codes, counts, toilets] of cases) {
    const [first, ...aliases] = codes.split(' ');
    const layout = resolveCabinLayout(first);
    assert.equal(layout.family, family);
    assert.equal(layout.version, 2);
    for (const alias of aliases) assert.equal(resolveCabinLayout(alias.toLowerCase()), layout);
    assert.deepEqual(
      layout.sections.map(({ cabin }) => cabin),
      ['first', 'business', 'comfort', 'economy'].slice(-counts.length),
    );
    const seatsOf = (rows) => rows.flatMap(({ blocks }) => blocks.flat());
    assert.deepEqual(
      layout.sections.map(({ rows }) => seatsOf(rows).length),
      counts,
      family,
    );
    const plan = layout.decks.flatMap((deck) => deck.plan);
    const inRooms = plan.flatMap(({ room = [] }) => room);
    const inRows = plan.flatMap(({ rows = [] }) => rows.flatMap(({ wc }) => wc)).filter(Boolean);
    assert.equal(
      inRooms.filter((kind) => kind === 'wc').length +
        inRooms.filter((kind) => kind === 'wc2').length * 2 +
        inRows.length,
      toilets,
      family + ': toilets',
    );
    assert.deepEqual(
      layout.decks.map(({ deck }) => deck),
      ['A380', 'B747'].includes(family) ? ['main', 'upper'] : ['main'],
    );

    const ids = new Set();
    for (const { deck, plan: items } of layout.decks) {
      let last = 0;
      for (const { cabin, rows = [] } of items)
        for (const { number, blocks, exit } of rows) {
          assert(number > last, `${family} ${deck}: row ${number} goes from nose to tail`);
          last = number;
          for (const seat of blocks.flat()) {
            assert.match(seat.id, new RegExp('^' + number + '[A-K]$'));
            assert(!ids.has(seat.id));
            ids.add(seat.id);
            assert.equal(seat.cabin, cabin);
            assert.equal(seat.attributes.includes('exit'), exit);
            assert.equal(seat.attributes.includes('extraLegroom'), exit || cabin === 'comfort');
            assert.equal(
              seat.attributes.includes('standard'),
              !seat.attributes.includes('window') && !seat.attributes.includes('aisle'),
            );
          }
        }
    }
    // What is drawn is what is sold.
    assert.deepEqual(
      [...ids].sort(),
      layout.sections
        .flatMap(({ rows }) => seatsOf(rows))
        .map(({ id }) => id)
        .sort(),
    );
  }
  for (const code of [
    'B74F',
    'B77F',
    'A337',
    'B779',
    '',
    'A320/H',
    'B737-800',
    '__proto__',
    null,
    {},
  ]) {
    assert.equal(resolveCabinLayout(code), null);
  }

  const time = '2026-12-20T12:00:00Z';
  const network = (callsign, aircraftShort, aircraftFaa) => ({
    general: { update_timestamp: time },
    pilots: [
      {
        cid: OWNER_CID,
        callsign,
        last_updated: time,
        flight_plan: { aircraft_short: aircraftShort, aircraft_faa: aircraftFaa },
      },
    ],
  });
  const first = observeNetwork(network('TST001', 'B77W', 'B772'), OWNER_CID, Date.parse(time));
  const second = observeNetwork(network('OTHER1', 'B77W'), OWNER_CID, Date.parse(time));
  assert.equal(first.data.aircraft, 'B77W');
  assert.equal(resolveCabinLayout(first.data.aircraft), resolveCabinLayout(second.data.aircraft));
  const fallback = observeNetwork(network('TST001', '', 'A339'), OWNER_CID, Date.parse(time));
  assert.equal(fallback.data.aircraft, 'A339');
  assert.equal(resolveCabinLayout(fallback.data.aircraft).family, 'A330');
  const narrowbody = resolveCabinLayout('B738').sections.at(-1).rows[0].blocks.flat();
  assert.deepEqual(
    narrowbody.map(({ attributes }) => attributes[0]),
    ['window', 'standard', 'aisle', 'aisle', 'standard', 'window'],
  );
  const firstRow = resolveCabinLayout('A388').sections[0].rows[0].blocks[0][0];
  assert.deepEqual(firstRow.attributes, ['window', 'aisle']);
  console.log(
    'PASS: ten real cabins with their toilets and decks, type aliases, seat attributes and no fallback for unsupported aircraft',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
