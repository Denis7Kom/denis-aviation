const assert = require('node:assert/strict');

(async () => {
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const { observeNetwork, OWNER_CID } = await import('../src/live-flight/state.js');
  const cases = [
    [
      'B737',
      'B731 B732 B733 B734 B735 B736 B737 B738 B739 B37M B38M B39M B3XM',
      [12, 18, 114],
      [9, 16],
      [11],
      [1, 26],
    ],
    ['B777-200', 'B772 B77L', [28, 32, 230], [12, 24], [8, 24], [1, 24, 35]],
    ['B777-300', 'B773 B77W', [8, 32, 32, 290], [15, 29], [11, 29], [1, 29, 44]],
    ['B787', 'B788 B789 B78X', [28, 28, 216], [13, 25], [8, 25], [1, 25, 36]],
    ['A320', 'A318 A319 A320 A19N A20N', [12, 18, 102], [8, 15], [10], [1, 24]],
    ['A321', 'A321 A21N', [16, 24, 150], [11, 22], [12, 21], [1, 34]],
    ['A330', 'A332 A333 A338 A339', [28, 32, 200], [13, 25], [8, 25], [1, 25, 37]],
    ['A350', 'A359 A35K', [8, 32, 32, 270], [15, 30], [11, 30], [1, 30, 45]],
    ['B747', 'B741 B742 B743 B744 B748 B74S', [8, 48, 80, 320], [20, 34], [12, 34], [1, 34, 53]],
    ['A380', 'A388', [12, 66, 96, 340], [22, 36], [14, 36], [1, 36, 61]],
  ];

  for (const [family, codes, counts, wings, exits, wc] of cases) {
    const [first, ...aliases] = codes.split(' ');
    const layout = resolveCabinLayout(first);
    assert.equal(layout.family, family);
    assert.equal(layout.version, 1);
    for (const alias of aliases) assert.equal(resolveCabinLayout(alias.toLowerCase()), layout);
    const cabinClasses = ['first', 'business', 'comfort', 'economy'].slice(-counts.length);
    assert.deepEqual(
      layout.sections.map(({ cabin }) => cabin),
      cabinClasses,
    );
    assert.deepEqual(
      layout.sections.map(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()).length),
      counts,
    );
    assert.deepEqual(layout.wings, wings);
    assert.deepEqual(
      layout.wc.map(([row]) => row),
      wc,
    );

    const rows = layout.sections.flatMap(({ rows }) => rows);
    assert.deepEqual(
      rows.filter(({ exit }) => exit).map(({ number }) => number),
      exits,
    );
    assert.deepEqual(
      rows.filter(({ wing }) => wing).map(({ number }) => number),
      Array.from({ length: wings[1] - wings[0] + 1 }, (_, index) => wings[0] + index),
    );
    let nextRow = 1;
    const ids = new Set();
    for (const section of layout.sections) {
      for (const { number, blocks, exit } of section.rows) {
        assert.equal(number, nextRow++);
        for (const seat of blocks.flat()) {
          assert.match(seat.id, new RegExp('^' + number + '[A-Z]$'));
          assert(!ids.has(seat.id));
          assert.equal(seat.cabin, section.cabin);
          assert.equal(seat.attributes.includes('exit'), exit);
          assert.equal(seat.attributes.includes('extraLegroom'), exit || seat.cabin === 'comfort');
          assert.equal(
            seat.attributes.includes('standard'),
            !seat.attributes.includes('window') && !seat.attributes.includes('aisle'),
          );
          ids.add(seat.id);
        }
      }
    }
    assert.equal(nextRow, layout.lastRow + 1);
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
  const firstRow = resolveCabinLayout('A35K').sections[0].rows[0].blocks[0][0];
  assert.deepEqual(firstRow.attributes, ['window', 'aisle']);
  console.log(
    'PASS: ten approved cabin plans, type aliases, seat attributes and no fallback for unsupported aircraft',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
