const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-VOT-01, 02: the vote for the next destination (DA-FR-220, 221).
(async () => {
  const world = await bookingWorld();
  const { VOTE_PATH } = await import('../booking-service/vote.js');
  const w = world(); // 8 January 2027, 10:00 UTC
  const manage = (action, input, user = 'owner') =>
    w.call('/admin/vote', user, { action, ...input });
  const open = (input, user) =>
    manage('open', { airports: 'lgav, LEMG GMMX', day: '2027-01-15', ...input }, user);

  // TCS-VOT-01.
  assert.equal((await open({}, 'anna')).status, 403);
  assert.equal((await w.call('/admin/vote', undefined, { action: 'open' })).status, 401);
  for (const [input, error] of [
    [{ airports: 'LGAV' }, 'voteCount'],
    [{ airports: 'LGAV LEMG GMMX EGLL EHAM EDDF LIRN' }, 'voteCount'],
    [{ airports: 7 }, 'voteCount'],
    [{ airports: 'LGAV LGAV' }, 'voteTwice'],
    [{ airports: 'LGAV ZZZZ' }, 'airport'],
    [{ airports: 'LGAV constructor' }, 'airport'],
    [{ day: '2027-01-07' }, 'voteDay'],
    [{ day: '2027-04-09' }, 'voteDay'],
    [{ day: '2027-02-30' }, 'voteDay'],
    [{ day: '' }, 'voteDay'],
  ])
    assert.equal((await open(input)).data.error, error, JSON.stringify(input));
  assert.equal(w.rows.get(VOTE_PATH), undefined);
  assert.equal((await manage('end', {})).data.error, 'voteGone');
  assert.equal((await manage('constructor', {})).data.error, 'invalid');
  for (const day of ['2027-01-08', '2027-04-08']) {
    const { data } = await open({ day });
    assert.equal(new Date(data.vote.endsAt).toISOString(), day + 'T23:59:00.000Z');
    assert.equal((await manage('remove', { id: data.vote.id })).data.vote, null);
  }
  const { vote } = (await open()).data;
  assert.deepEqual(
    vote.options,
    ['LGAV', 'LEMG', 'GMMX'].map((airport) => ({ airport, votes: 0 })),
  );
  assert.equal((await open({ id: vote.id })).data.error, 'voteOpen');
  assert.equal((await open()).data.error, 'voteGone', 'a page from before this vote');

  // TCS-VOT-02.
  const { id } = vote;
  const cast = (user, airport, input) => w.call('/vote', user, { id, airport, ...input });
  const shown = async () => {
    w.now += 31_000;
    return (await w.call('/vote')).data.vote;
  };
  const numbers = async () => (await shown()).options.map(({ votes }) => votes).join();
  assert.equal((await cast(undefined, 'LGAV')).status, 401);
  await Promise.all([cast('anna', 'LGAV'), cast('boris', 'LEMG')]);
  assert.equal(await numbers(), '1,1,0');
  const again = await cast('boris', 'LEMG');
  assert.deepEqual([again.status, again.data.airport], [200, 'LEMG']);
  assert.equal(await numbers(), '1,1,0');
  assert.equal((await cast('boris', 'LGAV')).data.vote.options[0].votes, 2);
  assert.equal(await numbers(), '2,0,0');
  assert.deepEqual((await w.call('/vote/mine', 'boris')).data, { id, airport: 'LGAV' });
  assert.deepEqual((await w.call('/vote/mine', 'clara')).data, { id: '', airport: '' });
  assert.equal((await w.call('/vote/mine')).status, 401);
  assert.equal((await cast('clara', 'EGLL')).data.error, 'invalid');
  assert.equal((await cast('clara', 'LGAV', { id: 'other' })).data.error, 'voteGone');
  assert.doesNotMatch(JSON.stringify([await shown(), w.rows.get(VOTE_PATH)]), /anna|boris/);
  w.rows.set('reservationUsers/clara', { removing: true });
  assert.equal((await cast('clara', 'LGAV')).status, 409);

  // After the end.
  assert.equal((await manage('end', { id })).data.vote.closed, true);
  assert.equal((await cast('anna', 'GMMX')).data.error, 'voteEnded');
  assert.equal((await manage('end', { id })).data.error, 'voteEnded');
  assert.equal((await shown()).closed, true);
  assert.equal(await numbers(), '2,0,0');
  w.now += 14 * 24 * 3600_000;
  assert.equal(await shown(), null);
  assert.equal((await w.call('/admin/vote', 'owner')).data.vote.id, id);

  // A new vote replaces the former one, and the former choice does not count in it.
  const second = (await open({ id, day: '2027-01-30' })).data.vote;
  const moved = await w.call('/vote', 'boris', { id: second.id, airport: 'LEMG' });
  assert.deepEqual(
    moved.data.vote.options.map(({ votes }) => votes),
    [0, 1, 0],
  );

  // TCS-VOT-04: the page shows a choice at once with the numbers that the service will give (#434).
  const { withChoice } = await import('../src/vote/choice.js');
  const shownVotes = (vote) => vote.options.map(({ votes }) => votes);
  const before = moved.data.vote;
  const change = await w.call('/vote', 'boris', {
    id: second.id,
    airport: before.options[0].airport,
  });
  const guess = withChoice(before, 'LEMG', before.options[0].airport);
  assert.deepEqual(shownVotes(guess), shownVotes(change.data.vote));
  assert.deepEqual(shownVotes(before), [0, 1, 0]);
  assert.deepEqual(shownVotes(withChoice(before, '', 'LEMG')), [0, 2, 0]);
  assert.equal(withChoice(before, 'LEMG', 'LEMG'), before);
  // TCS-VOT-03/04: shared public/admin projection uses largest remainders, never rounded winners.
  const { voteRows } = await import('../src/data/vote-words.js');
  const airports = ['LGAV', 'LEMG', 'GMMX', 'EGLL', 'EHAM', 'EDDF'];
  const numbersFor = (counts, language = 'ru', closed = true) =>
    voteRows(
      {
        options: counts.map((votes, index) => ({ airport: airports[index], votes })),
        closed,
      },
      language,
    );
  const shares = (counts, language) => numbersFor(counts, language).map((row) => row.percent);
  assert.deepEqual(shares([]), []);
  assert.deepEqual(shares([0, 0, 0]), [0, 0, 0]);
  assert.deepEqual(shares([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(shares([1, 1, 4]), [17, 17, 66]); // formerly 101
  assert.deepEqual(shares([1, 1, 1, 1, 1, 1]), [17, 17, 17, 17, 16, 16]); // formerly 102
  assert.deepEqual(shares([0, 21, 0]), [0, 100, 0]);
  assert.deepEqual(
    numbersFor([1, 1, 1]).map((row) => row.winner),
    [true, true, true],
  );
  assert.deepEqual(
    numbersFor([0, 0]).map((row) => row.winner),
    [false, false],
  );
  assert.deepEqual(
    numbersFor([1000, 1001]).map((row) => row.percent),
    [50, 50],
  );
  assert.deepEqual(
    numbersFor([1000, 1001]).map((row) => row.winner),
    [false, true],
  );
  assert.deepEqual(
    numbersFor([1, 1], 'en', false).map((row) => row.winner),
    [false, false],
  );
  assert.deepEqual(shares([Number.MAX_SAFE_INTEGER - 1, Number.MAX_SAFE_INTEGER]), [50, 50]);
  for (let length = 2; length <= 6; length++) {
    for (let n = 0; n < 100; n++) {
      const counts = Array.from({ length }, (_, i) => (n * (i + 3) + i * i) % 31);
      const total = counts.reduce((sum, v) => sum + v, 0);
      const rows = numbersFor(counts);
      assert.deepEqual(
        rows.map((row) => row.votes),
        counts,
      );
      assert.deepEqual(
        rows.map((row) => row.airport),
        airports.slice(0, length),
      );
      assert.equal(
        rows.reduce((sum, row) => sum + row.percent, 0),
        total ? 100 : 0,
      );
      for (let i = 0; i < length; i++) {
        const exact = total ? (counts[i] * 100) / total : 0;
        assert(rows[i].percent === Math.floor(exact) || rows[i].percent === Math.ceil(exact));
        if (!counts[i]) assert.equal(rows[i].percent, 0);
      }
      for (const locale of ['en', 'it']) assert.deepEqual(shares(counts, locale), shares(counts));
    }
  }
  console.log('PASS: the vote for the next destination.');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
