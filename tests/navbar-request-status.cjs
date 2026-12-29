const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const statusLink = {
  listeners: {},
  addEventListener(name, cb) {
    this.listeners[name] = cb;
  },
  dataset: {},
  setAttribute(name, value) {
    this[name] = value;
  },
};
let authChanged,
  received,
  stopped = 0,
  languageChanged;
const caption = { textContent: '' };
const root = { lang: 'ru' };
const context = vm.createContext({
  URL,
  document: {
    documentElement: root,
    querySelector: (selector) =>
      selector === '.nav-cabinet'
        ? null
        : selector === '#request-status-link'
          ? statusLink
          : caption,
    body: { dataset: {} },
  },
  MutationObserver: class {
    constructor(cb) {
      languageChanged = cb;
    }
    observe() {}
  },
  appSdk: { getApps: () => [], initializeApp: () => ({}) },
  authSdk: {
    getAuth: () => ({}),
    onAuthStateChanged: (_auth, cb) => {
      authChanged = cb;
    },
  },
  fs: {
    getFirestore: () => ({}),
    collection: (...args) => args,
    where: (...args) => args,
    query: (...args) => args,
    onSnapshot: (_query, next) => {
      received = next;
      return () => stopped++;
    },
  },
});
const source = fs
  .readFileSync('request-status.js', 'utf8')
  .replace(
    /const \[appSdk, authSdk, fs\] = await Promise.all\(\[[\s\S]*?\]\);/,
    'const {appSdk,authSdk,fs}=globalThis;',
  );
vm.runInContext(source, context);
const item = (id, status, ms) => ({
  id,
  data: () => ({
    status,
    createdAt: {
      seconds: Math.floor(ms / 1000),
      nanoseconds: (ms % 1000) * 1000000,
      toMillis: () => ms,
    },
  }),
});
// DA-FR-177: «Админка» is in the menu of the owner only.
const isOwner = vm.runInContext('isOwner', context);
const owner = {
  email: 'deniska7best@gmail.com',
  emailVerified: true,
  providerData: [{ providerId: 'google.com' }],
};
assert.equal(isOwner(owner), true);
assert.equal(isOwner({ ...owner, email: 'other@example.com' }), false);
assert.equal(isOwner({ ...owner, emailVerified: false }), false);
assert.equal(isOwner({ ...owner, providerData: [{ providerId: 'password' }] }), false);
assert.equal(isOwner({ uid: 'alice' }), false);
assert.equal(statusLink.dataset.status, 'none');
authChanged({ uid: 'alice' });
const oldCallback = received;
received({
  docs: [item('older', 'new', Date.now() - 1000), item('latest', 'confirmed', Date.now())],
});
assert.equal(statusLink.dataset.status, 'confirmed');
root.lang = 'it';
languageChanged();
assert.equal(statusLink['aria-label'], 'Le mie richieste. Ultima: Confermata');
assert.equal(caption.textContent, 'Ultima: Confermata');
received({ docs: [item('expired', 'review', Date.now() - 366 * 86400000)] });
assert.equal(
  statusLink.dataset.status,
  'review',
  'Old requests remain available without automatic retention',
);
authChanged(null);
assert.equal(stopped, 1);
oldCallback({ docs: [item('private', 'declined', Date.now())] });
assert.equal(
  statusLink.dataset.status,
  'none',
  'Stale account snapshot cannot restore private status',
);
// DA-FR-248 / TCS-NAV-08: only the photo of a Google account, never another address.
const photoOf = vm.runInContext('photoOf', context);
assert.equal(
  photoOf('https://lh3.googleusercontent.com/a/abc=s96-c'),
  'https://lh3.googleusercontent.com/a/abc=s192-c',
);
for (const address of [
  null,
  '',
  'x',
  'http://lh3.googleusercontent.com/a',
  'https://googleusercontent.com.example.org/a',
  'javascript:alert(1)',
])
  assert.equal(photoOf(address), '', String(address));
console.log('PASS: navbar newest status, translation, old requests and account isolation');
