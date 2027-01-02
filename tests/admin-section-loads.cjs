const assert = require('node:assert/strict');
(async () => {
  const { createSectionLoads, sectionSources } = await import('../src/admin/section-loads.js');
  assert.deepEqual(sectionSources('schedule', null), ['schedule', 'fleet', 'requests-count']);
  assert.deepEqual(sectionSources('schedule', null, true), ['schedule', 'fleet']);
  assert.deepEqual(sectionSources('schedule', ['schedule']), ['schedule', 'fleet']);
  assert.deepEqual(sectionSources('club', null), ['club']);
  assert.deepEqual(sectionSources('club', null, true), []);
  assert.deepEqual(sectionSources('club', ['schedule']), []);
  assert.deepEqual(sectionSources('requests', ['requests']), ['requests-list']);
  assert.deepEqual(sectionSources('monitoring', null), []);
  assert.deepEqual(sectionSources('review', null), []);
  assert.deepEqual(sectionSources('briefing', ['schedule']), ['schedule']);
  assert.deepEqual(sectionSources('gates', null, true), ['schedule']);
  assert.deepEqual(sectionSources('gates', ['schedule']), []);
  let time = 0;
  const cache = createSectionLoads(() => time);
  let calls = 0;
  let settle;
  const run = (current, loaded, invalidated) => {
    calls++;
    return new Promise((resolve) => {
      settle = (ok) => resolve(current() && ok);
    });
  };
  const first = cache.ensure('schedule', run);
  assert.equal(first, cache.ensure('schedule', run));
  await Promise.resolve();
  assert.equal(calls, 1);
  settle(true);
  assert.equal(await first, true);
  assert.equal(await cache.ensure('schedule', run), true);
  assert.equal(calls, 1);
  time = 60_000;
  assert.equal(
    await cache.ensure('schedule', (_current, loaded, invalidated) => {
      assert.equal(loaded, true);
      assert.equal(invalidated, false);
      return true;
    }),
    true,
  );
  cache.invalidate('schedule');
  const old = cache.ensure('schedule', run);
  await Promise.resolve();
  const older = settle;
  cache.invalidate('schedule');
  const fresh = cache.ensure('schedule', (current, loaded, invalidated) => {
    assert.equal(loaded, true);
    assert.equal(invalidated, true);
    assert.ok(current());
    return true;
  });
  assert.equal(await fresh, true);
  older(true);
  assert.equal(await old, false);
  const fail = await cache.ensure('manifest', () => false);
  assert.equal(fail, false);
  assert.equal(await cache.ensure('manifest', () => true), true);
  cache.invalidate('manifest');
  const signingOut = cache.ensure('manifest', run);
  await Promise.resolve();
  const finish = settle;
  cache.reset();
  finish(true);
  assert.equal(await signingOut, false);
  assert.equal(
    await cache.ensure('manifest', (_current, loaded) => {
      assert.equal(loaded, false);
      return true;
    }),
    true,
  );
  console.log(
    'PASS: permissions, active dependencies, deduplication, expiry, failure retry, invalidation and auth-generation reset',
  );
})();
