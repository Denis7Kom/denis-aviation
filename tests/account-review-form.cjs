const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Run the shipped account bundle with a small fake DOM. The bundle is cut before
// start() so no network or Firebase code runs; hooks expose the private session.
const source = fs.readFileSync('account-page.js', 'utf8');
const marker = '  async function start() {';
assert(source.includes(marker), 'account bundle layout changed');
const hooks =
  'globalThis.__hooks = { signIn(value) { user = value; }, stub(request, reload) { api = request; refresh = reload; } };\n';
const script = source.slice(0, source.indexOf(marker)) + hooks + '})();';

const generic = () =>
  new Proxy(
    { dataset: {}, children: [], classList: { toggle() {}, add() {}, remove() {} } },
    {
      get(target, key) {
        if (key in target) return target[key];
        if (key === 'querySelector') return () => generic();
        return () => {};
      },
      set(target, key, value) {
        target[key] = value;
        return true;
      },
    },
  );
const control = (value = '') => ({
  value,
  required: false,
  listeners: {},
  addEventListener(type, handler) {
    this.listeners[type] = handler;
  },
});
const times = { hidden: true };
const button = { disabled: false };
const elements = {
  action: control('reverse'),
  reference: control(),
  reason: control(),
  blockOffAt: control(),
  blockOnAt: control(),
};
const review = {
  elements,
  listeners: {},
  addEventListener(type, handler) {
    this.listeners[type] = handler;
  },
  // A browser reports invalid for any required empty control, even a hidden one.
  reportValidity() {
    return Object.values(elements).every((item) => !item.required || item.value !== '');
  },
  reset() {
    elements.action.value = 'reverse';
    for (const name of ['reference', 'reason', 'blockOffAt', 'blockOnAt'])
      elements[name].value = '';
  },
  querySelector: () => button,
};
elements.reference.required = true;
elements.reason.required = true;
const selectors = new Map([
  ['[data-account-review]', review],
  ['[data-review-times]', times],
]);
const context = vm.createContext({
  document: {
    documentElement: {},
    querySelector: () => ({
      querySelector: (selector) => selectors.get(selector) ?? generic(),
      querySelectorAll: () => [],
    }),
  },
  fetch: () => new Promise(() => {}),
  MutationObserver: class {
    observe() {}
  },
  Intl,
  Date,
});
vm.runInContext(script, context);

const requests = [];
context.__hooks.stub(
  async (path, payload) => {
    requests.push({ path, payload });
    return {};
  },
  async () => {},
);
context.__hooks.signIn({ uid: 'owner' });

const select = (action) => {
  elements.action.value = action;
  elements.action.listeners.change();
};
const fill = (values) => {
  for (const [name, value] of Object.entries(values)) elements[name].value = value;
};
const submit = () => review.listeners.submit({ preventDefault() {} });

(async () => {
  // Timing fields are required only for the correction action.
  assert.equal(elements.blockOffAt.required, false);
  select('correct');
  assert.equal(times.hidden, false);
  assert.equal(elements.blockOffAt.required && elements.blockOnAt.required, true);
  fill({ reference: 'ref-1', reason: 'Collector gap, owner checked.' });
  await submit();
  assert.equal(requests.length, 0, 'correction without timestamps must stay blocked');

  // A valid correction submits and resets the form to the reversal action.
  fill({ blockOffAt: '2026-12-20T10:00', blockOnAt: '2026-12-20T12:30' });
  await submit();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].path, '/admin/review');
  assert.equal(requests[0].payload.action, 'correct');
  assert.equal(Number.isFinite(requests[0].payload.blockOnAt), true);
  assert.equal(elements.action.value, 'reverse');
  assert.equal(times.hidden, true);
  assert.equal(elements.blockOffAt.required || elements.blockOnAt.required, false);

  // The next reversal works without reloading or toggling the selector.
  fill({ reference: 'ref-2', reason: 'Credit reversed after review.' });
  await submit();
  assert.equal(requests.length, 2, 'reversal after a correction must submit');
  assert.equal(requests[1].payload.action, 'reverse');
  assert.equal('blockOffAt' in requests[1].payload, false);
  console.log('PASS: review form timing fields, required validation and reset after correction');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
