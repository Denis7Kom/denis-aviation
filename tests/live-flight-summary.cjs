const assert = require('node:assert/strict');

(async () => {
  const { routeProgress, recordedHours } = await import('../src/live-flight/summary.js');
  const { PHASES } = await import('../src/flight-lifecycle/phase.js');

  assert.equal(routeProgress('unknown'), null);
  assert.equal(routeProgress('nonsense'), null);
  assert.equal(routeProgress(undefined), null);
  assert.equal(routeProgress('gate'), 0);
  assert.equal(routeProgress('parked'), 1);
  const values = PHASES.slice(1).map(routeProgress);
  assert.ok(values.every((value) => value >= 0 && value <= 1));
  assert.deepEqual(
    values,
    [...values].sort((a, b) => a - b),
  );
  assert.equal(new Set(values).size, values.length);

  assert.equal(recordedHours(26678), 444);
  assert.equal(recordedHours(59), 0);
  assert.equal(recordedHours(0), 0);
  assert.equal(recordedHours(null), null);
  assert.equal(recordedHours(-1), null);
  assert.equal(recordedHours(1.5), null);

  console.log('PASS: route progress by phase and whole recorded pilot hours');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
