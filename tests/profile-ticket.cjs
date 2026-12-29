const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

// DA-FR-320 / TCS-NAV-15 (#444): the nearest ticket in the menu of the profile.
const element = () => ({
  textContent: '',
  dataset: {},
  children: [],
  append(...nodes) {
    this.children.push(...nodes);
  },
  replaceChildren(...nodes) {
    this.children = nodes;
  },
});
const words = (node) =>
  typeof node === 'string'
    ? node
    : [node.textContent, ...node.children.map(words)].filter(Boolean).join(' | ');
const place = element();
const tier = element();
const events = {};
const DAY = 86_400_000;
const departsAt = Date.UTC(2099, 0, 10, 20, 15);
const ticket = (reference, more) => ({
  reference,
  departure: 'LIRF',
  arrival: 'EGLL',
  seat: '12A',
  status: 'confirmed',
  departsAt,
  ...more,
});
let answer;
let reads = 0;
const context = vm.createContext({
  URL,
  AbortSignal,
  Intl,
  Date,
  document: {
    documentElement: { lang: 'ru' },
    body: { dataset: { siteRoot: '../' } },
    querySelector: (selector) => (selector.includes('ticket') ? place : tier),
    createElement: element,
    addEventListener: (name, call) => (events[name] = call),
  },
  fetch: async (address) => {
    if (address.endsWith('booking-config.json'))
      return { json: async () => ({ apiBase: 'https://service.example/' }) };
    assert.equal(address, 'https://service.example/account');
    reads++;
    if (!answer) throw new Error('down');
    const data = answer;
    return { ok: true, json: async () => data };
  },
});
vm.runInContext(readFileSync('profile-ticket.js', 'utf8'), context);
const user = (uid) => ({ uid, getIdToken: async () => 'token' });
const open = async (person) => {
  events['aviation:profile']({ detail: person });
  for (let i = 0; i < 20; i++) await null;
};
const account = (tickets, journeys = []) => ({ tickets, journeys, summary: { tier: 'Gold' } });

(async () => {
  assert.equal(reads, 0, 'nothing is read before the menu is reached for');
  answer = account(
    [
      ticket('later', { departsAt: departsAt + DAY, seat: '2C' }),
      ticket('cancelled', { status: 'cancelled', departsAt: departsAt - DAY, seat: '3C' }),
      ticket('flown', { departsAt: departsAt - 2 * DAY, seat: '4C' }),
      ticket('next'),
    ],
    [{ reference: 'flown' }],
  );
  await open(user('anna'));
  assert.equal(place.children[0].href, '../account/#ticket');
  assert.match(words(place), /Рим → Лондон.*20:15 UTC.*LIRF → EGLL · место 12A/);
  assert.equal(tier.textContent, 'SkyClub Gold');
  await open(user('anna'));
  assert.equal(reads, 1, 'not again within a minute');
  context.document.documentElement.lang = 'en';
  events['aviation:language']();
  assert.match(words(place), /Rome → London.*seat 12A/);
  context.document.documentElement.lang = 'ru';

  // Another account never sees the former ticket, even while its own is on the way.
  answer = account([]);
  events['aviation:profile']({ detail: user('marco') });
  assert.doesNotMatch(words(place) + tier.textContent, /12A|Gold/);
  await open(user('marco'));
  assert.match(words(place), /Билетов пока нет/);
  assert.equal(place.children[0].href, '../flights/#schedule');

  answer = null;
  await open(user('olga'));
  assert.match(words(place), /не загрузился/);
  answer = account([ticket('next')]);
  await open(user('olga'));
  assert.match(words(place), /12A/, 'the next opening asks again');
  await open(null);
  assert.equal(words(place) + tier.textContent, '', 'nothing stays after signing out');
  console.log('PASS: the nearest ticket in the menu, its states and another account');
})();
