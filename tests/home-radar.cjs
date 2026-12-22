const assert = require('node:assert/strict');

// DA-FR-140 / TCS-HOME-02 (#261): rules of the small radar on the home page.
(async () => {
  const { RADIUS, closest, createGame, playing, press, step } =
    await import('../src/home/radar-game.js');
  const seeded = (seed) => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const headOn = () => {
    const game = createGame(seeded(5));
    const put = (slot, x, y, heading) => Object.assign(game.planes[slot], { x, y, heading });
    put(0, 0, -30, 180);
    put(1, 0, 30, 0);
    put(2, -80, -40, 270);
    put(3, 80, 40, 90);
    return game;
  };
  const near = closest({ x: 0, y: -30, heading: 180 }, { x: 0, y: 30, heading: 0 });
  assert.ok(near.distance < 0.001 && Math.abs(near.time - 5) < 0.001, 'head-on meeting in 5 s');

  // Nobody plays: ten minutes of the picture have warnings, but no loss and no score.
  for (const seed of [1, 7, 42, 99, 1234]) {
    const game = createGame(seeded(seed));
    const seen = { alert: 0, auto: 0, loss: 0, solved: 0 };
    for (let i = 0; i < 12000; i++) {
      for (const { type } of step(game, 0.05)) seen[type]++;
      assert.equal(new Set(game.planes.map(({ callsign }) => callsign)).size, 4);
      for (const { x, y } of game.planes) assert.ok(Math.hypot(x, y) <= RADIUS + 1.5);
    }
    assert.ok(seen.alert > 20, `seed ${seed}: something happens (${seen.alert})`);
    assert.equal(seen.solved, 0);
    assert.equal(game.score, 0);
    assert.equal(seen.loss, 0);
  }

  // A press in time separates the pair and adds a point.
  const good = headOn();
  assert.equal(step(good, 0.05)[0].type, 'alert');
  press(good, 0);
  assert.ok(playing(good));
  const events = [];
  for (let i = 0; i < 60; i++) events.push(...step(good, 0.05));
  assert.ok(events.some(({ type }) => type === 'solved'));
  assert.equal(good.score, 1);

  // The visitor plays but forgets the pair: loss, the score starts again.
  const bad = headOn();
  bad.score = 3;
  bad.idle = 0;
  const lost = [];
  for (let i = 0; i < 120; i++) lost.push(...step(bad, 0.05));
  assert.ok(lost.some(({ type }) => type === 'loss'));
  assert.equal(bad.score, 0);
  console.log(
    'PASS: small radar: warnings, separation by a press, loss and the picture without play',
  );
})();
