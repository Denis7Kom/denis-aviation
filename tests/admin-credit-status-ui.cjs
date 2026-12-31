const assert = require('node:assert/strict');

(async () => {
  // Minimal DOM fixture for the actual planner component: no network or private browser session.
  class Node {
    constructor() {
      this.children = [];
      this.dataset = {};
      this.attributes = {};
      this.listeners = {};
      this.textContent = '';
    }
    append(...nodes) {
      this.children.push(...nodes);
    }
    replaceChildren(...nodes) {
      this.children = nodes;
    }
    setAttribute(name, value) {
      this.attributes[name] = value;
    }
    addEventListener(name, fn) {
      this.listeners[name] = fn;
    }
    focus() {}
    contains(node) {
      return this === node || this.children.some((child) => child.contains?.(node));
    }
    querySelector(selector) {
      const match = /^\[data-([\w-]+)(?:="([^"]+)")?\]$/.exec(selector);
      if (!match) return null;
      const name = match[1].replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      for (const child of this.children) {
        if (
          Object.hasOwn(child.dataset, name) &&
          (match[2] === undefined || child.dataset[name] === match[2])
        )
          return child;
        const nested = child.querySelector(selector);
        if (nested) return nested;
      }
      return null;
    }
  }
  const dialog = { querySelector: () => new Node() };
  globalThis.document = {
    createElement: () => new Node(),
    documentElement: { lang: 'ru' },
    querySelector: (selector) => (selector === '[data-plan-dialog]' ? dialog : null),
    activeElement: null,
  };
  globalThis.Option = class extends Node {};
  const { createSchedule } = await import('../src/admin/schedule.js');
  const card = new Node();
  const nodes = {};
  for (const name of ['form', 'list', 'add', 'status', 'back']) {
    const node = new Node();
    node.dataset['schedule' + name[0].toUpperCase() + name.slice(1)] = '';
    nodes[name] = node;
    card.append(node);
  }
  nodes.form.elements = { aircraft: new Node(), airframe: new Node() };
  let owner = true;
  let calls = 0;
  let resolve;
  const flight = {
    id: 'one',
    departsAt: Date.parse('2027-01-10T12:00Z'),
    arrivesAt: Date.parse('2027-01-10T15:00Z'),
    departure: 'LIRN',
    arrival: 'EGLL',
    aircraft: 'A321',
    status: 'completed',
  };
  const planner = createSchedule(card, async () => assert.fail('no mutation'), {
    showAboard: () => {},
    canSeeAboard: () => false,
    prepare: () => {},
    changed: () => {},
    canSeeCreditProgress: () => owner,
    readCreditProgress: (id) => {
      assert.equal(id, flight.id);
      calls++;
      return new Promise((done) => {
        resolve = done;
      });
    },
  });
  const button = () => nodes.list.querySelector('[data-action="credit"]');
  const progress = () => nodes.list.querySelector('[data-credit-progress]');
  const data = {
    accounts: 4,
    credited: 3,
    pending: 1,
    reversed: 0,
    ineligible: 0,
    review: 0,
    duplicateTickets: 0,
    attempts: 2,
    retryAt: Date.parse('2027-01-10T15:05Z'),
    minimumBatches: 1,
    checkedAt: Date.parse('2027-01-10T15:02Z'),
    state: 'retry',
    recorded: true,
  };
  planner.show([flight]);
  assert.equal(calls, 0);
  assert(button().attributes['aria-label'].includes('LIRN → EGLL'));
  assert.equal(progress().attributes.role, 'status');
  const pending = button().listeners.click();
  assert.equal(calls, 1);
  assert(progress().textContent.includes('Проверяем'));
  await button().listeners.click();
  assert.equal(calls, 1, 'no duplicate in-flight request');
  resolve(data);
  await pending;
  assert(progress().textContent.includes('Начислено: 3 из 4'));
  await planner.refresh(async () => ({ flights: [{ ...flight, note: 'changed' }] }));
  assert.equal(calls, 1, 'normal minute refresh does not read credit details');
  assert(progress().textContent.includes('Начислено: 3 из 4'));
  document.documentElement.lang = 'en';
  planner.render();
  assert(progress().textContent.includes('Credited: 3 of 4'));

  const late = button().listeners.click();
  planner.wait();
  planner.show([flight]);
  resolve(data);
  await late;
  assert.equal(progress().textContent, '', 'late response cannot repopulate the new session');
  owner = false;
  planner.render();
  assert.equal(button(), null);
  assert.equal(progress(), null);
  console.log(
    'PASS: actual planner credit status button, accessible label, language, on-demand reads and stale response guard',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
