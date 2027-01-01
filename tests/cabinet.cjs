const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// DA-FR-175 / TCS-NAV-05 (#272): order of the cabinet, switches, quiet removal, requests.
const html = fs.readFileSync('account/index.html', 'utf8');
const order = [
  'nearest-title',
  'requests',
  'overview',
  'club',
  'tickets',
  'profile',
  'skyclub-ranking',
  'notifications',
].map((id) => html.indexOf(`id="${id}"`));
assert.ok(
  order.every((place, index) => place > 0 && (index === 0 || place > order[index - 1])),
  'nearest ticket and newest request, journeys, tiers, tickets, settings',
);
assert.ok(!html.includes('Пока нет завершённых рейсов'), 'no note about missing journeys');
assert.equal(
  (html.split('<main')[1].match(/role="switch"/g) || []).length,
  7,
  'three channels, new flights, hidden owner topic, animation and ranking preference',
);
assert.match(html, /data-owner-purchase-notices hidden/);
assert.equal((html.match(/id="booking-data"/g) || []).length, 1);
assert.ok(
  !html.includes('href="#profile"'),
  'the settings are on the page, without a button to them',
);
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
// The wallet summary keeps its text/award announcement without the stray native progress bar.
const walletFile = fs.readFileSync('src/account/main.js', 'utf8');
const walletSource = walletFile.slice(
  walletFile.indexOf('function renderWallet(wallet)'),
  walletFile.indexOf('function render(data)'),
);
const member = {
  children: [],
  querySelector() {
    const item = this.children[0];
    return item ? { remove: () => (this.children = []) } : null;
  },
  append(item) {
    this.children.push(item);
  },
};
const progress = { parentElement: member, textContent: '' };
const xpContext = vm.createContext({
  root: { querySelector: () => progress },
  XP_PER_LEVEL: 300,
  skyclubWords: { ru: { next: 'до LVL', discount: 'Скидка' } },
  language: () => 'ru',
  user: { uid: 'tester' },
  awardAccount: '',
  seenAward: '',
  sessionStorage: { getItem: () => null, setItem() {} },
  node: element,
  still: () => true,
});
vm.runInContext(walletSource, xpContext);
const wallet = { levelXp: 173, level: 2, discountPercent: 0 };
xpContext.wallet = wallet;
vm.runInContext('renderWallet(wallet)', xpContext);
assert.equal(progress.textContent, '173 / 300 XP до LVL 3 · Скидка 0%');
assert.equal(member.children.length, 0, 'no progress bar or empty award container');
wallet.lastAward = { id: 'award-1', sm: 100, xp: 50 };
vm.runInContext('renderWallet(wallet)', xpContext);
assert.equal(member.children.length, 1);
assert.deepEqual(
  member.children[0].children.map(({ tag }) => tag),
  ['p'],
  'award has only its status text',
);
assert.equal(member.children[0].children[0].attributes.role, 'status');
assert.equal(member.children[0].children[0].textContent, '+100 SM · +50 XP · LVL 2');
vm.runInContext('renderWallet(wallet)', xpContext);
assert.equal(member.children.length, 0, 'award is never replayed');

const storage = new Map();
const card = element('div');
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
const waiting = fs.readFileSync('src/account/loading.js', 'utf8');
const source = (waiting + fs.readFileSync('src/account/requests.js', 'utf8'))
  .replace(/^import .*$/m, '')
  .replace('await import(SDK)', 'await Promise.resolve(fakeSdk)')
  .replaceAll('export ', '');
const context = vm.createContext({
  fakeSdk: sdk,
  Intl,
  Date,
  document: { createElement: element, createElementNS: (_space, tag) => element(tag) },
  localStorage: { getItem: (key) => storage.get(key) ?? null },
});
vm.runInContext(source + '\nObject.assign(globalThis, { requestCard, flightLoader });', context);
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
  const list = context.requestCard(card, () => language);
  const has = (text) => texts(card).includes(text);
  const links = () => card.children.at(-1).children.map(({ href }) => href);
  list.show({ uid: 'anna' }, {});
  // DA-FR-309 / TCS-NAV-14: one caption for the whole page, quiet lines in the cards.
  assert.equal(card.children[0].className, 'waiting-lines');
  assert.equal(card.children[0].attributes['aria-hidden'], 'true');
  assert.deepEqual(texts(card), [], 'the card repeats no words');
  const loader = context.flightLoader('Готовим ваш кабинет', 'Уже на подходе');
  assert.equal(loader.attributes['aria-hidden'], 'true', 'the line of status speaks for it');
  assert.ok(loader.children.some(({ children }) => children?.[0] === 'Готовим ваш кабинет'));
  assert.ok(!fs.readFileSync('src/account/main.js', 'utf8').includes('Загружаем'));
  await settle();
  assert.deepEqual([...listeners[0].query.rest[0]], ['owner', '==', 'anna'], 'own requests only');

  // DA-SC-132: nothing sent yet.
  listeners[0].next(snapshot([]));
  assert.match(card.children[0].textContent, /Пока нет заявок/);
  assert.deepEqual(links(), ['../requests.html#new-request']);

  listeners[0].next(
    snapshot([request('old', 1, { type: 'atc', status: 'review' }), request('fresh', 2)]),
  );
  assert.ok(has('Подтверждена'), 'the newest, with its status');
  assert.ok(!has('Рассматривается'), 'one request only');
  assert.ok(texts(card).some((text) => /28 дек.*20:00 \(UTC\)/.test(text)));
  assert.deepEqual(links(), ['../requests.html?request=fresh', '../requests.html#new-request']);

  // A reply is new until the requests page marks the message as read; own messages never are.
  const chat = (id) =>
    listeners.find(({ query }) => query.path === `flightRequests/${id}/messages`);
  chat('fresh').next(snapshot([{ id: 'm1', authorUid: 'denis' }]));
  assert.ok(has('Новый ответ') && has('Открыть ответ'));
  storage.set('dk-message-read-v1:anna:fresh', 'm1');
  list.draw();
  assert.ok(!has('Новый ответ') && has('Открыть заявку'));
  chat('fresh').next(snapshot([{ id: 'm2', authorUid: 'anna' }]));
  assert.ok(!has('Новый ответ'));
  // An unread reply to an earlier request is not hidden by a newer request.
  chat('old').next(snapshot([{ id: 'm3', authorUid: 'denis' }]));
  assert.equal(links()[0], '../requests.html?request=old');
  chat('old').next(snapshot([]));
  assert.equal(links()[0], '../requests.html?request=fresh');

  language = 'it';
  list.draw();
  assert.ok(has('Confermata'));

  // Another account sees nothing of the first one, late answers included.
  const before = stopped;
  list.show({ uid: 'marco' }, {});
  assert.ok(!has('LIRF → LFPG'));
  assert.ok(stopped > before);
  listeners[0].next(snapshot([request('fresh', 2)]));
  assert.ok(!has('LIRF → LFPG'));
  await settle();
  listeners.at(-1).fail();
  assert.equal(card.children[0].dataset.tone, 'error');
  list.show(null, {});
  assert.equal(card.children.length, 0);

  // DA-FR-303 / TCS-NAV-12: the nearest ticket is of a flight still to come.
  const { nearestTicket } = await import('../src/account/tickets.js');
  const now = Date.UTC(2026, 11, 29, 12);
  const ticket = (reference, hours, rest) => ({
    reference,
    departsAt: now + hours * 3600_000,
    status: 'confirmed',
    ...rest,
  });
  const tickets = [
    ticket('later', 90),
    ticket('cancelled', 5, { status: 'cancelled' }),
    ticket('flown', -3),
    ticket('past', -60),
    ticket('next', 30),
  ];
  assert.equal(nearestTicket(tickets, [{ reference: 'flown' }], now).reference, 'next');
  assert.equal(nearestTicket(tickets.slice(1, 4), [{ reference: 'flown' }], now), null);
  console.log('PASS: cabinet order, switches, quiet removal, nearest ticket and newest request');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
