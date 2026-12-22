const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// TCS-BOOK-11: kinds, prices and facts of the seats on the scheme (DA-FR-158).
(async () => {
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const { findSeat, seatFacts, seatKind, seatLegend } = await import('../src/booking/seat-map.js');
  const { quoteFare } = await import('../booking-service/fare.js');
  const { skyclubPoints } = await import('../src/data/skyclub-points.js');

  const fare = (seat) => quoteFare('UMMS', 'UUDD', seat, 90).fareCents;
  const ordinary = fare({ cabin: 'economy', attributes: ['standard'] });
  // The range written in the legend, as numbers.
  const range = (price) => {
    if (price === 'ordinary price') return [1, 1];
    if (price.startsWith('+')) return Array(2).fill(1 + parseFloat(price) / 100);
    const [low, high = low] = price.slice(1).split('–').map(Number);
    return [low, high];
  };
  for (const code of 'B738 B772 B77W B789 A320 A321 A339 A359 B748 A388'.split(' ')) {
    const layout = resolveCabinLayout(code);
    const legend = new Map(seatLegend(layout, 'en').map((line) => [line.kind, line]));
    const seats = layout.sections.flatMap(({ rows }) =>
      rows.flatMap(({ blocks }) => blocks.flat()),
    );
    const used = new Set();
    for (const seat of seats) {
      const kind = seatKind(seat);
      used.add(kind);
      const [low, high] = range(legend.get(kind).price);
      const ratio = fare(seat) / ordinary;
      assert(ratio > low - 0.006 && ratio < high + 0.006, `${code} ${seat.id}: ${ratio} ${kind}`);
      assert.equal(findSeat(layout, seat.id), seat);
    }
    assert.deepEqual([...legend.keys()].sort(), [...used].sort(), code + ': only its own kinds');
  }

  const a321 = resolveCabinLayout('A321');
  assert.deepEqual(seatFacts(findSeat(a321, '21A'), 'ru'), {
    cabin: 'Эконом',
    place: 'у окна, у аварийного выхода, больше места для ног',
    price: '+20 % к обычной цене',
  });
  assert.equal(seatKind(findSeat(a321, '22A')), 'economyWindow');
  assert.equal(seatFacts(findSeat(a321, '22B'), 'ru').price, 'обычная цена');
  assert.equal(seatFacts(findSeat(a321, '1B'), 'en').price, '×3 against the ordinary price');
  assert.equal(findSeat(a321, '99Z'), null);
  assert.equal(findSeat(null, '1A'), null);

  // DA-FR-160: 100 points for an hour.
  assert.equal(skyclubPoints(3_600_000), 100);
  assert.equal(skyclubPoints(5.5 * 3_600_000), 550);
  assert.equal(skyclubPoints(0), 0);

  // The seat is chosen only on the ticket section, with neither a class list nor a second map.
  const home = readFileSync('index.html', 'utf8');
  assert.equal(home.split('data-booking-map').length, 2);
  assert.doesNotMatch(home, /name="cabin"|name="seat"|data-flight-cabin/);
  console.log('PASS: seat kinds, legend prices as counted by the service, SkyClub Points');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
