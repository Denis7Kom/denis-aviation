const assert = require('node:assert/strict');
class Node {
  constructor(tag = 'div') {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.handlers = {};
    this.disabled = false;
    this.textContent = '';
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes) {
    this.children = nodes;
  }
  contains(n) {
    return this.children.some((c) => c === n || c.contains(n));
  }
  addEventListener(name, fn) {
    this.handlers[name] = fn;
  }
  focus() {
    global.document.activeElement = this;
  }
  click() {
    if (!this.disabled) this.handlers.click?.();
  }
}
(async () => {
  const { createCabinRollout, canEnableRollout } = await import('../src/admin/cabin-rollout.js');
  const revision = crypto.randomUUID();
  const flights = Array.from({ length: 6 }, () => ({
    id: crypto.randomUUID(),
    departsAt: 1799910000000,
    departure: 'LIRN',
    arrival: 'EGLL',
    aircraft: 'A321',
  }));
  const nodes = Object.fromEntries(
    [
      'check',
      'prepare',
      'backfill',
      'enable',
      'revoke',
      'flights',
      'state',
      'selection',
      'message',
    ].map((key) => [key, new Node()]),
  );
  global.document = { activeElement: null, createElement: (tag) => new Node(tag) };
  const root = { querySelector: (s) => nodes[s.slice('[data-cabin-rollout-'.length, -1)] };
  let prepared = false,
    ready = false,
    calls = [],
    confirmations = [],
    decline = false,
    defer = null,
    parity = false;
  const request = async (path, { payload, signal }) => {
    assert.equal(path, '/admin/cabin-publication');
    calls.push(payload ?? null);
    assert.ok(signal);
    if (!payload) {
      if (defer) await defer;
      return {
        status: 200,
        data: {
          configured: true,
          prepared,
          ready,
          revision: prepared ? revision : null,
          flights,
          more: false,
        },
      };
    }
    assert.equal(payload.confirm, true);
    if (payload.action === 'prepare') {
      prepared = true;
      return { status: 200, data: { ready: false } };
    }
    if (payload.action === 'backfill') return { status: 200, data: { ready: true, count: 0 } };
    if (payload.action === 'enable') {
      assert.equal(payload.expectedRevision, revision);
      assert.equal(payload.flights.length, 5);
      if (!parity)
        return {
          status: 200,
          data: { ready: false, verified: false, failed: [payload.flights[0]] },
        };
      ready = true;
      return { status: 200, data: { ready: true, verified: true, checked: 5 } };
    }
    if (payload.action === 'revoke') {
      ready = false;
      return { status: 200, data: { ready: false } };
    }
    throw Error('unexpected');
  };
  const panel = createCabinRollout(root, {
    request,
    language: () => 'ru',
    confirm: (message) => {
      confirmations.push(message);
      return !decline;
    },
  });
  const flush = () => new Promise(setImmediate);
  panel.show();
  panel.render();
  assert.equal(calls.length, 0);
  assert.equal(nodes.enable.disabled, true);
  nodes.check.click();
  await flush();
  assert.equal(calls.length, 1);
  assert.equal(nodes.prepare.disabled, false);
  assert.equal(nodes.enable.disabled, true);
  decline = true;
  nodes.prepare.click();
  await flush();
  assert.equal(calls.length, 1, 'declined confirmation no request');
  decline = false;
  nodes.prepare.click();
  await flush();
  assert.deepEqual(calls.slice(1), [{ action: 'prepare', confirm: true }, null]);
  for (let i = 0; i < 5; i++) {
    const box = nodes.flights.children[i].children[0];
    box.checked = true;
    box.handlers.change();
  }
  assert.equal(nodes.flights.children[5].children[0].disabled, true);
  assert.equal(nodes.enable.disabled, true);
  nodes.backfill.click();
  await flush();
  assert.equal(calls.filter((p) => p?.action === 'backfill').length, 5);
  assert.equal(nodes.enable.disabled, false);
  nodes.enable.click();
  await flush();
  assert.equal(nodes.enable.disabled, true, 'server failed parity disables activation');
  assert.equal(ready, false);
  parity = true;
  nodes.backfill.click();
  await flush();
  nodes.enable.click();
  await flush();
  assert.equal(ready, true);
  assert.equal(nodes.revoke.disabled, false);
  nodes.revoke.click();
  await flush();
  assert.equal(ready, false);
  assert.equal(nodes.enable.disabled, true);
  assert.ok(confirmations.length >= 6);
  // Pending status from an old owner session must never repopulate another session.
  let release;
  defer = new Promise((resolve) => (release = resolve));
  nodes.check.click();
  panel.reset();
  release();
  await flush();
  assert.equal(nodes.flights.children.length, 0);
  assert.equal(nodes.check.disabled, true);
  panel.show();
  assert.equal(nodes.prepare.disabled, true);
  const state = {
    configured: true,
    prepared: true,
    ready: false,
    revision,
    flights: [],
    more: false,
  };
  assert.equal(canEnableRollout(state, new Set(), new Map()), true);
  assert.equal(canEnableRollout({ ...state, more: true }, new Set(), new Map()), false);
  assert.equal(canEnableRollout({ ...state, flights }, new Set(), new Map()), false);
  console.log(
    'PASS: manual rollout no eager requests, explicit confirmations, 5-flight selection, parity rejection, recheck, revoke and session cancellation',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
