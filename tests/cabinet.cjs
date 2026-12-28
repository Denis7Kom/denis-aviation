const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// DA-FR-175 / TCS-NAV-05 (#272): order of the cabinet, switches, quiet removal, requests.
const html = fs.readFileSync('account/index.html', 'utf8');
const order = ['overview', 'club', 'tickets', 'requests', 'profile', 'notifications'].map((id) =>
  html.indexOf(`id="${id}"`),
);
assert.ok(
  order.every((place, index) => place > 0 && (index === 0 || place > order[index - 1])),
  'journeys, tiers, tickets, requests, settings',
);
assert.ok(!html.includes('Пока нет завершённых рейсов'), 'no note about missing journeys');
assert.equal(
  (html.split('<main')[1].match(/role="switch"/g) || []).length,
  4,
  'three channels and the topic of new flights',
);
assert.equal((html.match(/id="booking-data"/g) || []).length, 1);
const removal = html.slice(html.indexOf('<details id="booking-data"'));
assert.ok(
  removal.indexOf('</summary') < removal.indexOf('data-booking-removal'),
  'the removal form is closed behind the link',
);

// Requests: run the shipped list with a small fake DOM and database.
const element = (tag) => ({
  tag,
  textContent: '',
  className: '',
  dataset: {},
  children: [],
  attributes: {},
  append(...nodes) {
    this.children.push(...nodes);
  },
  replaceChildren(...nodes) {
    this.children = nodes;
  },
  setAttribute(name, value) {
    this.attributes[name] = value;
  },
});
const storage = new Map();
const nodes = {
  '[data-account-requests]': element('ul'),
  '[data-requests-status]': element('p'),
  '[data-requests-more]': element('a'),
};
const listeners = [];
let stopped = 0;
const sdk = {
  getFirestore: () => ({}),
  collection: (_db, ...path) => path.join('/'),
  query: (path, ...rest) => ({ path, rest }),
  where: (...rule) => rule,
  orderBy: () => 'order',
  limitToLast: () => 'last',
  onSnapshot(query, next, fail) {
    listeners.push({ query, next, fail });
    return () => stopped++;
  },
};
const source = fs
  .readFileSync('src/account/requests.js', 'utf8')
  .replace('await import(SDK)', 'await Promise.resolve(fakeSdk)')
  .replaceAll('export ', '');
const context = vm.createContext({
  fakeSdk: sdk,
  Intl,
  Date,
  document: { createElement: element },
  localStorage: { getItem: (key) => storage.get(key) ?? null },
});
vm.runInContext(source + '\nglobalThis.requestList = requestList;', context);
const settle = () => new Promise((resolve) => setImmediate(resolve));
const snapshot = (items) => ({ docs: items.map((item) => ({ id: item.id, data: () => item })) });
const texts = (node) => [node.textContent, ...node.children.flatMap(texts)].filter(Boolean);
const request = (id, seconds, rest = {}) => ({
  id,
  type: 'flight',
  route: 'LIRF → LFPG',
  date: '2026-12-28',
  time: '20:00',
  timezone: 'Zulu',
  status: 'confirmed',
  createdAt: { seconds },
  ...rest,
});

(async () => {
  let language = 'ru';
  const list = context.requestList(
    { querySelector: (selector) => nodes[selector] },
    () => language,
  );
  const rows = () => nodes['[data-account-requests]'].children;
  const status = nodes['[data-requests-status]'];
  list.show({ uid: 'anna' }, {});
  assert.match(status.textContent, /Загружаем/);
  await settle();
  assert.deepEqual([...listeners[0].query.rest[0]], ['owner', '==', 'anna'], 'own requests only');

  listeners[0].next(snapshot([]));
  assert.match(status.textContent, /Пока нет заявок/);

  listeners[0].next(
    snapshot([request('old', 1, { type: 'atc', status: 'review' }), request('fresh', 2)]),
  );
  assert.equal(status.textContent, '');
  assert.equal(rows().length, 2);
  assert.ok(texts(rows()[0]).includes('Подтверждена'), 'newest first, with its status');
  assert.ok(texts(rows()[0]).some((text) => /28 дек.*20:00 \(UTC\)/.test(text)));
  assert.ok(texts(rows()[1]).includes('Рассматривается'));
  assert.equal(nodes['[data-requests-more]'].hidden, true);
  assert.equal(rows()[0].children[2].href, '../requests.html?request=fresh');

  // A reply is new until the requests page marks the message as read; own messages never are.
  const chat = listeners.find(({ query }) => query.path === 'flightRequests/fresh/messages');
  chat.next(snapshot([{ id: 'm1', authorUid: 'denis' }]));
  assert.ok(texts(rows()[0]).includes('Новый ответ'));
  storage.set('dk-message-read-v1:anna:fresh', 'm1');
  list.draw();
  assert.ok(!texts(rows()[0]).includes('Новый ответ'));
  chat.next(snapshot([{ id: 'm2', authorUid: 'anna' }]));
  assert.ok(!texts(rows()[0]).includes('Новый ответ'));

  language = 'it';
  list.draw();
  assert.ok(texts(rows()[0]).includes('Confermata'));

  listeners[0].next(snapshot([1, 2, 3, 4, 5].map((n) => request('r' + n, n))));
  assert.equal(rows().length, 4, 'the first four');
  assert.equal(nodes['[data-requests-more]'].hidden, false);

  // Another account sees nothing of the first one, late answers included.
  const before = stopped;
  list.show({ uid: 'marco' }, {});
  assert.equal(rows().length, 0);
  assert.ok(stopped > before);
  listeners[0].next(snapshot([request('fresh', 2)]));
  assert.equal(rows().length, 0);
  await settle();
  listeners.at(-1).fail();
  assert.equal(status.dataset.tone, 'error');
  list.show(null, {});
  assert.equal(status.textContent, '');
  console.log('PASS: cabinet order, switches, quiet removal and own requests with unread replies');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
