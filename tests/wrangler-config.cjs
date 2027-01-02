const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// One Worker named "denis-aviation" serves the static site and runs the notifier.
// Workers Builds deploys the root config on every push to main, so it must keep the
// notifier entry point, cron, D1 binding and VAPID variable, or a site deployment
// silently removes background push (Issue 125).
const strip = (text) => text.replace(/^\s*\/\/.*$/gm, '');
const read = (file) => JSON.parse(strip(readFileSync(file, 'utf8')).replace(/,\s*([}\]])/g, '$1'));
const root = read('wrangler.jsonc');
const notifier = read('telegram-notifier/wrangler.jsonc');

assert.equal(root.name, notifier.name, 'the site and the notifier are the same Worker');
assert.equal(root.main, 'telegram-notifier/worker.js');
assert.equal(root.assets.directory, '.wrangler-public');
assert.deepEqual(root.triggers, notifier.triggers);
assert.deepEqual(root.d1_databases, notifier.d1_databases);
assert.deepEqual(root.services, notifier.services);
assert.deepEqual(root.services, [
  {
    binding: 'RETENTION_ACK',
    service: 'denis-aviation-booking',
    entrypoint: 'RequestRetentionAck',
  },
]);
assert.equal(read('booking-service/wrangler.jsonc').name, root.services[0].service);
for (const config of [root, notifier, read('booking-service/wrangler.jsonc')])
  assert.ok(
    !Object.keys(config.vars ?? {}).some((key) => key.startsWith('REQUEST_RETENTION_')),
    'retention flags remain absent',
  );
assert.deepEqual(root.vars, notifier.vars);
assert.ok(
  !Object.hasOwn(root.vars ?? {}, 'SKYCLUB_DAILY_REWARD_REMINDER'),
  'optional reminder remains default-off',
);
assert.equal(root.workers_dev, true, 'the push endpoint is served from workers.dev');
const page = readFileSync('src/pages/requests.html', 'utf8');
assert.match(page, /request-push-endpoint" content="https:\/\/denis-aviation\./);
console.log(
  'PASS: site deployment keeps the notifier entry point, cron, D1 and named ACK bindings and variable',
);
