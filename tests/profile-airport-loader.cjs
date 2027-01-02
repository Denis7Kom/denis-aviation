const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('request-status.js', 'utf8');
const loading = source.slice(
  source.indexOf('let ticketReady;'),
  source.indexOf('function renderMenu()'),
);
const flush = () => new Promise(setImmediate);

async function check(mode) {
  const scripts = [],
    events = [];
  let timeout;
  const context = vm.createContext({
    signedIn: null,
    CustomEvent: class {
      constructor(type, options) {
        this.type = type;
        this.detail = options.detail;
      }
    },
    document: {
      body: {
        dataset: {
          siteRoot: '../',
          runtimeRevision: 'runtime',
          airportRevision: '0123456789abcdef',
        },
      },
      createElement: () => ({
        addEventListener(key, fn) {
          this[key] = fn;
        },
      }),
      head: { append: (script) => scripts.push(script) },
      dispatchEvent: (event) => events.push(event.detail?.uid ?? null),
    },
    setTimeout(fn) {
      timeout = fn;
      return 1;
    },
    clearTimeout() {
      timeout = null;
    },
    ...(mode === 'eager' ? { DA_AIRPORT_PLACES: {} } : {}),
  });
  vm.runInContext(loading, context);
  await vm.runInContext('askTicket()', context);
  assert.equal(scripts.length, 0, 'guest never requests scripts');
  context.signedIn = { user: { uid: 'a' } };
  const a = vm.runInContext('askTicket()', context),
    b = vm.runInContext('askTicket()', context);
  const ticket = scripts.find((s) => s.src.includes('profile-ticket'));
  assert.equal(ticket.src, '../profile-ticket.js?v=565&r=runtime');
  assert.equal(scripts.length, mode === 'eager' ? 1 : 2);
  ticket.load();
  await flush();
  if (mode !== 'eager') {
    assert.equal(
      events.length,
      0,
      'do not dispatch private ticket until directory resolves or falls back',
    );
    const directory = scripts.find((s) => s.src.includes('airport-place-labels'));
    assert.equal(directory.src, '../airport-place-labels.js?v=1&r=0123456789abcdef');
    if (mode === 'switch') context.signedIn = { user: { uid: 'b' } };
    if (mode === 'error') directory.error();
    else if (mode === 'timeout') timeout();
    else directory.load();
  }
  await Promise.all([a, b]);
  assert.deepEqual(events, [mode === 'switch' ? 'b' : 'a', mode === 'switch' ? 'b' : 'a']);
  await vm.runInContext('askTicket()', context);
  assert.equal(scripts.length, mode === 'eager' ? 1 : 2, 'same promise even after fallback');
  context.signedIn = null;
  await vm.runInContext('askTicket()', context);
  assert.equal(events.at(-1), null);
}
(async () => {
  for (const mode of ['eager', 'lazy', 'switch', 'error', 'timeout']) await check(mode);
  console.log(
    'PASS: airport directory on-demand, one exact revision, guest/session/failure/timeout and dedupe',
  );
})();
