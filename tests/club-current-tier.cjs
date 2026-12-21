const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// DA-FR-142 / TCS-NAV-03 (#183): the podium marks the passenger's current tier.
const source = fs.readFileSync('account-page.js', 'utf8');
const start = source.indexOf('function markCurrentTier(tier) {');
assert(start >= 0, 'account bundle has markCurrentTier');
const end = source.indexOf('\n  }\n', start) + 4;
const script = source.slice(start, end) + '\nglobalThis.__hooks = { markCurrentTier };';

const step = (name) => ({
  attributes: {},
  querySelector: () => ({ textContent: ` ${name} ` }),
  setAttribute(key, value) {
    this.attributes[key] = value;
  },
  removeAttribute(key) {
    delete this.attributes[key];
  },
});
const steps = ['Explorer', 'Bronze', 'Silver'].map(step);
const context = vm.createContext({ document: { querySelectorAll: () => steps } });
vm.runInContext(script, context);

context.__hooks.markCurrentTier('Bronze');
assert.deepEqual(
  steps.map((item) => item.attributes['aria-current']),
  [undefined, 'step', undefined],
  'only the current tier is marked',
);
context.__hooks.markCurrentTier(null);
assert.ok(
  steps.every((item) => !item.attributes['aria-current']),
  'signed out clears the mark',
);
