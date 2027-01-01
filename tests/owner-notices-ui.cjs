const assert = require('node:assert/strict');

(async () => {
  const { ownerPurchaseNotices } = await import('../src/account/owner-notices.js');
  const button = {
    attributes: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    addEventListener(name, callback) {
      this[name] = callback;
    },
  };
  const status = {};
  const node = { querySelector: (q) => (q === 'button' ? button : status) };
  const calls = [];
  let resolve;
  const control = ownerPurchaseNotices(node, {
    language: () => 'ru',
    api: (path, data) => {
      calls.push([path, data]);
      return new Promise((done) => {
        resolve = done;
      });
    },
  });
  assert(node.hidden && button.disabled);
  control.setOwner(false);
  assert.equal(calls.length, 0, 'non-owner issues no settings request');
  const read = control.setOwner(true);
  assert(!node.hidden && button.disabled && calls.length === 1);
  assert.equal(calls[0][1], undefined, 'GET only');
  control.reset();
  resolve({ ownerPurchaseNotices: true });
  await read;
  assert(
    node.hidden && button.disabled && button.attributes['aria-checked'] === 'false',
    'old response cannot reveal owner setting after sign-out',
  );
  const next = control.setOwner(true);
  resolve({ ownerPurchaseNotices: true });
  await next;
  assert.equal(button.attributes['aria-checked'], 'true');
  button.click();
  assert(button.disabled);
  assert.deepEqual(calls.at(-1), ['/admin/settings', { ownerPurchaseNotices: false }]);
  resolve({ ownerPurchaseNotices: false });
  await new Promise((done) => setTimeout(done, 0));
  assert.equal(button.attributes['aria-checked'], 'false');
  assert(!button.disabled);
  control.setOwner(false);
  assert(node.hidden && button.disabled);
  console.log('PASS: owner-only notification setting, partial update and stale session guard');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
