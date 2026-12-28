const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

// TCS-BOOK-20 (#339): the shipped bundle starts on a page that is opened without a flight.
function element() {
  const found = new Map();
  const node = {
    hidden: false,
    dataset: {},
    children: [],
    elements: {},
    style: { setProperty() {}, removeProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    querySelector(selector) {
      if (!found.has(selector)) found.set(selector, element());
      return found.get(selector);
    },
    querySelectorAll: () => [],
    closest: () => null,
    contains: () => false,
    append: (...nodes) => node.children.push(...nodes),
    replaceChildren(...nodes) {
      node.children = nodes;
    },
    getBoundingClientRect: () => ({ width: 0, height: 0, top: 0, left: 0 }),
  };
  for (const name of ['setAttribute', 'removeAttribute', 'addEventListener', 'remove', 'focus'])
    node[name] = () => {};
  for (const name of ['prepend', 'before', 'after', 'scrollIntoView', 'reset', 'toggleAttribute'])
    node[name] = () => {};
  node.getAttribute = () => null;
  return node;
}

const wait = () => new Promise((resolve) => setTimeout(resolve, 20));

async function open(home, search = '') {
  const document = element();
  document.body = element();
  document.body.dataset.siteRoot = '../';
  document.documentElement = element();
  document.documentElement.lang = 'ru';
  document.head = element();
  document.createElement = element;
  document.createElementNS = element;
  const root = document.querySelector('[data-booking-root]');
  const docked = document.querySelector('#booking-block');
  if (!home) {
    const query = document.querySelector;
    document.querySelector = (selector) => (selector === '#booking-block' ? null : query(selector));
  }
  docked.dataset.flight = 'none';
  const asked = [];
  const answers = {
    '/booking-config.json': { apiBase: 'https://booking.example' },
    '/leaderboard': { passengers: [] },
  };
  const context = vm.createContext({
    ...{ console, URL, URLSearchParams, Intl, AbortSignal, Response, setTimeout, clearTimeout },
    crypto: globalThis.crypto,
    document,
    location: { href: 'https://site.example/tickets/' + search, search },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    ResizeObserver: class {
      observe() {}
    },
    matchMedia: () => ({ matches: true, addEventListener() {} }),
    fetch: async (url) => {
      const { pathname } = new URL(url);
      asked.push(pathname);
      return answers[pathname]
        ? Response.json(answers[pathname])
        : Response.json({ error: 'notReady' }, { status: 409 });
    },
  });
  vm.runInContext(readFileSync('booking-page.js', 'utf8'), context);
  await wait();
  return { asked, podium: root.querySelector('[data-top-passengers]') };
}

(async () => {
  process.on('unhandledRejection', (error) => {
    console.error(error);
    process.exit(1);
  });
  for (const [home, search] of [
    [true, ''],
    [false, ''],
    [false, '?flight=nonsense'],
    [false, '?flight=c0b12c34-6d78-4123-a4f6-fabc123defab'],
  ]) {
    const { asked, podium } = await open(home, search);
    const name = (home ? 'home page' : 'tickets') + ' ' + search;
    assert.ok(asked.includes('/leaderboard'), name + ': the block has started');
    assert.equal(podium.hidden, false, name + ': the podium is shown');
    assert.equal(asked.includes('/availability'), !home, name + ': the flight on sale is asked');
  }
  console.log('PASS: the booking block starts without a flight in the address');
  process.exit(0);
})();
