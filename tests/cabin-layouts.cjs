const assert = require('node:assert/strict');

(async () => {
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const { observeNetwork, OWNER_CID } = await import('../src/live-flight/state.js');
  // Seats of each class and toilets as in docs/CABIN_LAYOUTS_DESIGN.md (DA-FR-169, DA-FR-170, TCS-BOOK-13).
  const cases = [
    [
      'E190',
      'E170 E75S E75L E190 E195 E290 E295 BCS1 BCS3 CRJ1 CRJ2 CRJ7 CRJ9 CRJX C172 C208 C25C C68A C700',
      [100],
      2,
    ],
    ['B737', 'B731 B732 B733 B734 B735 B736 B737 B37M', [126], 3],
    ['B737-900', 'B738 B739 B38M B39M B3XM B752 B753', [212], 3],
    ['B777-200', 'B772 B77L MD11', [12, 56, 252], 10],
    ['B777-300', 'B773 B77W', [8, 48, 24, 156], 10],
    ['B787', 'B788 B789 B78X', [8, 28, 28, 252], 8],
    ['A320', 'A318 A319 A320 A19N A20N', [180], 3],
    ['A321', 'A321 A21N', [16, 164], 4],
    ['A330', 'A332 A333 A338 A339', [28, 28, 224], 8],
    ['A350', 'A359 A35K', [8, 44, 32, 228], 9],
    ['B747', 'B741 B742 B743 B744 B748 B74S', [8, 64, 40, 254], 13],
    ['A380', 'A388', [14, 76, 56, 341], 17],
  ];

  for (const [family, codes, counts, toilets] of cases) {
    const [first, ...aliases] = codes.split(' ');
    const layout = resolveCabinLayout(first);
    assert.equal(layout.family, family);
    assert.equal(layout.version, 5);
    for (const alias of aliases) assert.equal(resolveCabinLayout(alias.toLowerCase()), layout);
    assert.deepEqual(
      layout.sections.map(({ cabin }) => cabin),
      counts.length === 2
        ? ['business', 'economy']
        : ['first', 'business', 'comfort', 'economy'].slice(-counts.length),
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
  // Special seats (DA-FR-170, TCS-BOOK-14).
  const seatOf = (code, id) =>
    resolveCabinLayout(code)
      .sections.flatMap(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()))
      .find((seat) => seat.id === id).attributes;
  for (const [code, id, name] of [
    ['CRJ9', '1A', 'front'],
    ['CRJ9', '6C', 'quiet'],
    ['CRJ9', '25F', 'last'],
    ['B735', '1D', 'front'],
    ['A339', '56A', 'last'],
    ['A339', '58D', 'last'],
    ['B78X', '3A', 'solo'],
    ['B78X', '4D', 'pair'],
    ['B78X', '4G', 'pair'],
  ])
    assert(seatOf(code, id).includes(name), `${code} ${id}: ${name}`);
  for (const [code, id] of [
    ['CRJ9', '2A'],
    ['B735', '3D'],
    ['A339', '56D'],
    ['B78X', '3D'],
    ['B78X', '4A'],
    ['B78X', '1A'],
  ])
    for (const name of ['front', 'quiet', 'last', 'solo', 'pair'])
      assert(!seatOf(code, id).includes(name), `${code} ${id}: not ${name}`);

  // TCS-BOOK-15: no lone seat behind Business of the A330.
  const a330 = resolveCabinLayout('A339').sections.flatMap(({ rows }) => rows);
  assert(!a330.some(({ number }) => number === 8));

  // TCS-BOOK-16: one exit row over the wing of the short 737; two rows of First in the 787.
  const rowsOf = (code) => resolveCabinLayout(code).sections.map(({ rows }) => rows);
  const exits = (code) =>
    rowsOf(code)
      .flat()
      .filter(({ exit }) => exit)
      .map(({ number }) => number);
  assert.deepEqual(exits('B735'), [10]);
  assert.deepEqual(exits('B78X'), [30]);
  assert.deepEqual(
    rowsOf('B78X').map((rows) => [rows[0].number, rows.at(-1).number]),
    [
      [1, 2],
      [3, 9],
      [11, 14],
      [17, 45],
    ],
  );

  // The A340 is the A330 with four engines (#295).
  const twin = resolveCabinLayout('A333');
  for (const code of ['A342', 'A343', 'A345', 'A346'])
    assert.deepEqual(resolveCabinLayout(code), { ...twin, engines: 4 });
  for (const code of ['B744', 'A388']) assert.equal(resolveCabinLayout(code).engines, 4);
  for (const code of ['A333', 'MD11', 'B752']) assert.equal(resolveCabinLayout(code).engines, 2);

  for (const code of [
    'B74F',
    'B762',
    'A37',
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
  const narrowbody = resolveCabinLayout('A320').sections.at(-1).rows[0].blocks.flat();
  assert.deepEqual(
    narrowbody.map(({ attributes }) => attributes[0]),
    ['window', 'standard', 'aisle', 'aisle', 'standard', 'window'],
  );
  const firstRow = resolveCabinLayout('A388').sections[0].rows[0].blocks[0][0];
  assert.deepEqual(firstRow.attributes, ['window', 'aisle']);
  console.log(
    'PASS: twelve cabins with their toilets and decks, special seats, type aliases, seat attributes and no fallback for unsupported aircraft',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
