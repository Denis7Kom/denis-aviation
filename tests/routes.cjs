// DA-FR-273 to 276 / TCS-ROUTE-01, 02 (#390): SID, route and STAR; the globe under the hand.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

(async () => {
  const { flights } = await import('../src/data/flights.js');
  const { runways } = await import('../src/data/runways.js');
  const { arrival, bearing, departure } = await import('../src/routes/procedures.ts');
  const { flightPath, SID_ENDS, STAR_BEGINS } = await import('../src/routes/path.ts');
  const { push } = await import('../src/globe/turn.ts');

  const near = (a, b, limit, text) => assert(Math.abs(a - b) <= limit, `${text}: ${a} and ${b}`);
  const turn = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const heading = ([x1, y1], [x2, y2]) => (Math.atan2(x2 - x1, y2 - y1) * 180) / Math.PI;

  near(bearing([0, 0], [0, 10]), 90, 0.1, 'due east');
  near(bearing([60, 30], [50, 30]), 180, 0.1, 'due south');

  for (const [code, runway] of Object.entries(runways)) {
    // The two ends of one runway differ by 18, and the left one of them is the right one of the other.
    assert.equal(Math.abs(parseInt(runway[0]) - parseInt(runway[2])), 18, code);
    near(turn(runway[1], parseInt(runway[0]) * 10), 0, 15, `${code}: the number is the heading`);
    for (let course = 0; course < 360; course += 15) {
      const out = departure(runway, course);
      assert(turn(heading(out.way[0], out.way[1]), out.heading) < 1, `${code}: along the runway`);
      assert(turn(out.heading, course) <= 90, `${code}: take-off towards the route`);
      assert(turn(heading(out.way.at(-2), out.way.at(-1)), course) < 1, `${code}: on course`);
      const back = arrival(runway, course);
      assert(turn(heading(back.way.at(-2), back.way.at(-1)), back.heading) < 1, `${code}: final`);
      assert.deepEqual(back.way.at(-1), [0, 0]);
      for (const { way } of [out, back])
        for (let i = 2; i < way.length; i++)
          assert(
            turn(heading(way[i - 2], way[i - 1]), heading(way[i - 1], way[i])) < 35,
            `${code}: no turn on the spot`,
          );
    }
  }

  for (const flight of flights) {
    const path = flightPath(flight, runways);
    const name = flight.from + flight.to;
    for (const [moment, [latitude, longitude]] of [
      [0, flight.a],
      [1, flight.b],
    ]) {
      near(path.at(moment)[0], latitude, 0.001, name);
      near(path.at(moment)[1], longitude, 0.001, name);
    }
    // The three parts join without a jump, the points are passed in order.
    for (const joint of [SID_ENDS, STAR_BEGINS]) {
      const [a, b] = [path.at(joint - 1e-6), path.at(joint + 1e-6)];
      near(a[0], b[0], 0.01, `${name}: joint`);
      near(turn(a[1], b[1]), 0, 0.02, `${name}: joint`);
    }
    const passed = path.points.map(({ place }) => path.passed(place));
    assert.deepEqual(
      passed,
      [...passed].sort((a, b) => a - b),
      name,
    );
    assert(passed[0] > SID_ENDS && passed.at(-1) < STAR_BEGINS, name);
  }

  // The place under the finger stays under it; the poles are not passed.
  const centre = { latitude: 0, longitude: 170 };
  push(centre, -(Math.PI / 9) * 100, 0, 100);
  near(centre.longitude, -170, 0.01, 'over the 180th meridian');
  push(centre, 0, 9999, 100);
  assert.equal(centre.latitude, 82);

  const css = readFileSync('style.css', 'utf8');
  assert.match(css, /#globe,\s*#route-globe \{[^}]*touch-action: pan-y/, 'a finger still scrolls');
  assert.match(css, /#network-box \{[^}]*height: 342px/, 'the list of airports keeps its height');
  assert.match(readFileSync('account/index.html', 'utf8'), /data-tickets-box\s+role="region"/);
  assert(
    !readFileSync('src/main.js', 'utf8').includes("$$('[data-airport]')"),
    'a change of language touches only the list of airports',
  );
  console.log('PASS: SID, route, STAR and the turned globe');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
