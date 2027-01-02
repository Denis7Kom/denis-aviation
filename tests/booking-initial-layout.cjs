const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// TCS-BOOK-20: reserve during the existing first two loads, not the home dock.
const source = fs.readFileSync('src/booking/main.js', 'utf8');
const lifecycle = source.slice(
  source.indexOf('const initialBookingEvents'),
  source.indexOf('async function start()'),
);
const startup = source.slice(
  source.indexOf('async function start()'),
  source.indexOf(
    '  const [app, sdk] = await Promise.all([',
    source.indexOf('async function start()'),
  ),
);
const setup = source.slice(
  source.indexOf('if (root.dataset.bookingInitial !== undefined)'),
  source.indexOf('start().catch('),
);
assert.ok(
  fs
    .readFileSync('src/pages/booking.html', 'utf8')
    .includes('data-booking-root data-booking-initial'),
);
assert.ok(
  !fs.readFileSync('index.html', 'utf8').includes('data-booking-root data-booking-initial'),
);
assert.match(
  fs.readFileSync('style.css', 'utf8'),
  /#sim-reservations\[data-booking-initial\]\s*\{\s*min-block-size: var\(--booking-initial-space, 100svh\)/,
);

assert.match(
  fs.readFileSync('style.css', 'utf8'),
  /booking-initial-expiry 0s 25s forwards !important/,
);

async function check(home, early) {
  const listeners = new Map();
  const calls = [];
  let timer;
  let rank, availability;
  const root = { dataset: home ? {} : { bookingInitial: '' } };
  const context = vm.createContext({
    root,
    docked: home ? {} : null,
    document: {
      body: { dataset: { siteRoot: '../' } },
      addEventListener: (event, fn) => listeners.set(event, fn),
      removeEventListener: (event) => listeners.delete(event),
    },
    location: { href: 'https://site.example/flights/#sim-reservations' },
    fetch: async () => ({ json: async () => ({ apiBase: 'https://booking.example' }) }),
    URL,
    endpoint: '',
    render() {},
    waiting: () => false,
    loadTop() {
      calls.push('rank');
      return new Promise((resolve) => (rank = resolve));
    },
    openFlight() {
      calls.push('availability');
      return new Promise((resolve) => (availability = resolve));
    },
    followFlight() {
      calls.push('home');
    },
    setTimeout(fn) {
      timer = fn;
      return 1;
    },
    clearTimeout() {
      timer = null;
    },
  });
  await vm.runInContext(lifecycle + startup + '\n}\n' + setup + '\nstart()', context);
  assert.deepEqual(calls, ['rank', home ? 'home' : 'availability']);
  if (home) {
    assert.equal(listeners.size, 0);
    assert.equal(timer, undefined);
    rank();
    return;
  }
  assert.equal(root.dataset.bookingInitial, '');
  rank();
  await new Promise(setImmediate);
  assert.equal(root.dataset.bookingInitial, '');
  if (early === 'interaction') listeners.get('keydown')();
  if (early === 'timeout') timer();
  if (early) assert.equal(root.dataset.bookingInitial, undefined);
  availability();
  await new Promise(setImmediate);
  assert.equal(root.dataset.bookingInitial, undefined);
  assert.equal(timer, null);
  assert.equal(listeners.size, 0);
}
(async () => {
  await check(true);
  await check(false);
  await check(false, 'interaction');
  await check(false, 'timeout');
  console.log(
    'PASS: standalone initial booking reservation settles once; Home and early input stay unaffected',
  );
})();
