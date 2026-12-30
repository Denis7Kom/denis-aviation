// TCS-HANGAR-13, 14: one group of controls at a time and levers with named steps.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { functionSource } = require('./helpers/application.cjs');

const page = readFileSync('src/pages/fleet.html', 'utf8');
const names = ['view', 'systems', 'compare'];
for (const [i, name] of names.entries()) {
  const tab = page.match(new RegExp(`<button[^>]*id="tab-${name}"[^>]*>`))[0];
  const panel = page.match(new RegExp(`<div[^>]*id="tools-${name}"[^>]*>`))[0];
  assert.match(tab, /role="tab"/);
  assert.match(tab, new RegExp(`aria-controls="tools-${name}"`));
  assert.match(tab, new RegExp(`aria-selected="${i === 0}"`));
  assert.equal(/tabindex="-1"/.test(tab), i > 0, `${name}: one stop for the Tab key`);
  assert.match(panel, /role="tabpanel"/);
  assert.match(panel, new RegExp(`aria-labelledby="tab-${name}"`));
  assert.equal(/ hidden/.test(panel), i > 0, `${name}: only the first group is shown`);
}
for (const name of ['flaps', 'speedbrake']) {
  assert.match(page, new RegExp(`<label for="${name}-lever"`));
  assert.match(page, new RegExp(`id="${name}-lever"[^>]*type="range"`));
  assert.match(page, new RegExp(`data-lever="${name}"\\s+aria-expanded="false"`));
  assert.match(page, new RegExp(`<div class="lever" id="${name}-panel" hidden>`));
}
assert.equal(page.match(/data-zoom="/g).length, 2);

function node() {
  const listeners = {};
  return {
    children: [],
    attributes: {},
    dataset: {},
    style: { setProperty() {} },
    addEventListener: (type, listener) => (listeners[type] = listener),
    fire: (type, event) => listeners[type](event),
    setAttribute(key, value) {
      this.attributes[key] = value;
    },
    replaceChildren(...children) {
      this.children = children;
    },
    focus() {
      this.focused = true;
    },
  };
}

// The groups.
const nodes = {};
const $ = (selector) => (nodes[selector] ??= node());
const toolTabs = names.map((name) => Object.assign(node(), { dataset: { tools: name } }));
const hints = [];
const context = vm.createContext({
  $,
  toolTabs,
  otherIndex: null,
  motion: true,
  hangarHint: (name) => hints.push(name),
  drawPlane() {},
  document: { createElement: node },
});
vm.runInContext(functionSource('chooseTools'), context);
context.chooseTools(toolTabs[1]);
assert.deepEqual(
  names.map((name) => $(`#tools-${name}`).hidden),
  [true, false, true],
);
assert.deepEqual(
  toolTabs.map((tab) => [tab.attributes['aria-selected'], tab.tabIndex]),
  [
    ['false', -1],
    ['true', 0],
    ['false', -1],
  ],
);
context.chooseTools(toolTabs[2]);
context.otherIndex = 1;
context.chooseTools(toolTabs[2]);
assert.deepEqual(hints.splice(0), ['start', 'pick', 'compare']);

// The levers.
vm.runInContext(functionSource('lever'), context);
const moved = [];
const flaps = context.lever('flaps', (value) => moved.push(value));
const input = $('#flaps-lever'),
  steps = $('#flaps-steps');
flaps.show(['0', '1', '8', '20', '30', '45']);
assert.equal(input.max, '5');
assert.equal(input.attributes['aria-valuetext'], '0');
input.value = '2';
input.fire('input');
assert.equal(input.attributes['aria-valuetext'], '8', 'the name of the step, not its number');
steps.fire('click', { target: steps.children[5] });
assert.equal(input.value, '5');
assert.equal($('#flaps-output').textContent, '45');
steps.fire('click', { target: steps });
assert.deepEqual(moved, [0.4, 1], 'a press between the names moves nothing');
assert.deepEqual(hints, ['flaps', 'flaps']);
flaps.show(['0', '1', '2', '3', 'FULL']);
assert.deepEqual([input.value, input.max, steps.children.length], ['0', '4', 5]);

// A lever is folded behind its button and only one is open.
const leverButtons = ['flaps', 'speedbrake'].map((name) => {
  const button = Object.assign(node(), { dataset: { lever: name } });
  button.getAttribute = (key) => button.attributes[key];
  return button;
});
context.leverButtons = leverButtons;
vm.runInContext(functionSource('openLever'), context);
const folded = () => ['flaps', 'speedbrake'].map((name) => $(`#${name}-panel`).hidden);
context.openLever(leverButtons[0]);
assert.deepEqual(folded(), [false, true]);
context.openLever(leverButtons[1]);
assert.deepEqual(folded(), [true, false]);
assert.deepEqual(
  leverButtons.map((button) => button.attributes['aria-expanded']),
  ['false', 'true'],
);
context.openLever(leverButtons[1]);
assert.deepEqual(folded(), [true, true], 'a second press folds it');
console.log('ok - hangar controls');
