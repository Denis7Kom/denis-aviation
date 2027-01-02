const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// TCS-BRF-04: idle preparation uses the schedule already loaded, not another query.
class Node {
  constructor(tag = 'div') {
    this.tag = tag;
    this.dataset = {};
    this.handlers = {};
    this.children = [];
    this.textContent = '';
    this.hidden = false;
    this.value = '';
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes) {
    this.children = nodes;
  }
  removeAttribute(key) {
    delete this[key];
  }
  addEventListener(name, fn) {
    this.handlers[name] = fn;
  }
  focus() {}
  scrollIntoView() {}
  reset() {
    this.elements.pilot.value = '';
  }
  emit(name) {
    return this.handlers[name]?.({ preventDefault() {} });
  }
}
(async () => {
  const { createBriefing } = await import('../src/admin/briefing.js');
  const nodes = Object.fromEntries(
    [
      'form',
      'tools',
      'status',
      'body',
      'plan',
      'picker',
      'selection',
      'choose',
      'hint',
      'idle',
      'flight',
      'checks',
      'facts',
      'create',
      'pdf',
      'close',
      'take',
      'change',
    ].map((key) => [key, new Node()]),
  );
  const heading = new Node('h2');
  nodes.form.elements = { pilot: new Node('input') };
  global.document = {
    documentElement: { lang: 'ru' },
    createElement: (tag) => new Node(tag),
    querySelector: () => null,
  };
  global.Option = class {
    constructor(text, value) {
      this.text = text;
      this.value = value;
    }
  };
  const card = new Node();
  card.querySelector = (selector) =>
    selector === 'h2' ? heading : nodes[selector.slice('[data-briefing-'.length, -1)];
  const base = { departsAt: 1799910000000, departure: 'LIRN', arrival: 'EGLL', aircraft: 'B763' };
  const flights = ['draft', 'scheduled', 'published', 'departed', 'completed', 'cancelled'].map(
    (status) => ({ ...base, status, id: status }),
  );
  const pending = [];
  let backs = 0;
  const briefing = createBriefing(
    card,
    (path, payload) => new Promise((resolve) => pending.push({ path, payload, resolve })),
    () => backs++,
  );
  briefing.reset();
  assert.equal(card.hidden, false);
  assert.equal(nodes.idle.hidden, false);
  assert.equal(nodes.form.hidden, true);
  assert.equal(pending.length, 0);
  briefing.setFlights([]);
  assert.match(nodes.hint.textContent, /нет рейсов/);
  assert.equal(nodes.picker.hidden, true);
  briefing.setFlights(flights);
  assert.deepEqual(
    nodes.selection.children.map(({ value }) => value),
    ['', 'draft', 'scheduled', 'published'],
  );
  assert.equal(nodes.picker.hidden, false);
  assert.equal(nodes.choose.disabled, true);
  nodes.selection.value = 'published';
  nodes.selection.emit('change');
  assert.equal(nodes.choose.disabled, false);
  assert.equal(pending.length, 0);
  for (const [lang, word] of [
    ['it', 'Scegli un volo'],
    ['en', 'Choose a flight'],
    ['ru', 'Выберите рейс'],
  ]) {
    document.documentElement.lang = lang;
    briefing.render();
    assert.match(nodes.hint.textContent, new RegExp(word));
    assert.equal(nodes.selection.value, 'published');
  }
  nodes.picker.emit('submit');
  assert.equal(pending[0].path, '/admin/briefing?flight=published');
  assert.equal(pending[0].payload, null);
  assert.equal(nodes.idle.hidden, true);
  briefing.close();
  const next = briefing.open('published');
  pending[0].resolve({
    flight: { ...base, arrival: 'LFPG' },
    pilot: 'old',
    checks: [],
    plan: null,
  });
  await Promise.resolve();
  assert.equal(nodes.form.hidden, true);
  assert.equal(nodes.flight.textContent, '');
  assert.equal(card.inert, true);
  pending[1].resolve({ flight: base, pilot: '', checks: [], plan: null });
  await next;
  assert.equal(card.inert, false);
  assert.equal(nodes.form.hidden, false);
  assert.ok(nodes.flight.textContent.includes('EGLL'));
  nodes.close.emit('click');
  assert.equal(backs, 1);
  assert.equal(nodes.idle.hidden, false);
  assert.equal(nodes.flight.textContent, '');
  const stale = briefing.open('draft');
  briefing.reset();
  pending[2].resolve({ flight: base, pilot: 'old', checks: [], plan: null });
  await stale;
  assert.equal(nodes.form.hidden, true);
  assert.equal(nodes.picker.hidden, true);
  assert.equal(nodes.form.elements.pilot.value, '');
  assert.equal(pending.length, 3);
  const html = readFileSync('src/pages/admin.html', 'utf8');
  assert.match(html, /id="admin-briefing">/);
  assert.match(html, /data-briefing-form hidden/);
  console.log(
    'PASS: idle briefing, existing schedule, explicit selection, three languages, same-flight stale response, back and account reset',
  );
})();
