const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// DA-FR-248, 303 / TCS-NAV-08, 12: the signed-in person on the button and at the top of the cabinet.
const element = () => ({
  hidden: true,
  textContent: '',
  children: [],
  setAttribute() {},
  addEventListener(name, call) {
    this[name] = call;
  },
  append(...nodes) {
    this.children.push(...nodes);
  },
  replaceChildren(...nodes) {
    this.children = nodes;
  },
});
const parts = Object.fromEntries(
  ['face', 'name', 'admin', 'signout'].map((name) => [`[data-cabinet-${name}]`, element()]),
);
const items = Object.fromEntries(
  ['signed', 'guest', 'face', 'name', 'tier', 'admin', 'signout'].map((name) => [
    `[data-profile-${name}]`,
    element(),
  ]),
);
const menu = {
  querySelector: (selector) => items[selector],
  parentElement: element(),
};
const person = { hidden: true, querySelector: (selector) => parts[selector] };
const storage = new Map();
let authChanged;
let signedOut = 0;
const tab = new Map();
const context = vm.createContext({
  URL,
  sessionStorage: {
    getItem: (key) => tab.get(key) ?? null,
    removeItem: (key) => tab.delete(key),
  },
  localStorage: { getItem: (key) => storage.get(key) ?? null },
  document: {
    querySelector: (selector) =>
      ({ '[data-cabinet-person]': person, '.profile-menu': menu })[selector] ?? null,
    createElement: element,
  },
  appSdk: { getApps: () => [], initializeApp: () => ({}) },
  authSdk: {
    getAuth: () => ({}),
    onAuthStateChanged: (_auth, call) => {
      authChanged = call;
    },
    signOut: () => signedOut++,
  },
});
const file = fs.readFileSync('request-status.js', 'utf8');
assert.doesNotMatch(file, /firestore/i, 'no request is read on every page');
vm.runInContext(
  file.replace(
    /const \[appSdk, authSdk\] = await Promise.all\(\[[\s\S]*?\]\);/,
    'const { appSdk, authSdk } = globalThis;',
  ),
  context,
);

const owner = {
  uid: 'denis',
  displayName: 'Denis Komarov',
  email: 'deniska7best@gmail.com',
  emailVerified: true,
  providerData: [{ providerId: 'google.com' }],
};
// DA-FR-177: «Админка» for the owner and the staff only.
const isOwner = vm.runInContext('isOwner', context);
assert.equal(isOwner(owner), true);
assert.equal(isOwner({ ...owner, email: 'other@example.com' }), false);
assert.equal(isOwner({ ...owner, emailVerified: false }), false);
assert.equal(isOwner({ ...owner, providerData: [{ providerId: 'password' }] }), false);
assert.equal(isOwner({ uid: 'alice' }), false);

// DA-FR-320 / TCS-NAV-15: the menu of a person, the tier of this account only.
tab.set('dk-aviation-tier', 'denis Gold');
authChanged(owner);
const item = (name) => items[`[data-profile-${name}]`];
assert.deepEqual(
  [item('signed').hidden, item('guest').hidden, item('admin').hidden],
  [false, true, false],
);
assert.equal(item('name').textContent, 'Denis Komarov');
assert.equal(item('tier').textContent, 'SkyClub Gold');
item('signout').click();
assert.equal(signedOut, 1);
signedOut = 0;
assert.equal(person.hidden, false);
assert.equal(parts['[data-cabinet-name]'].textContent, 'Denis Komarov');
assert.equal(parts['[data-cabinet-admin]'].hidden, false);
parts['[data-cabinet-signout]'].click();
assert.equal(signedOut, 1);
authChanged({ uid: 'alice', email: 'alice@example.com' });
assert.equal(item('tier').textContent, '', 'not the tier of another account');
assert.equal(item('admin').hidden, true);
assert.equal(parts['[data-cabinet-name]'].textContent, 'alice@example.com');
assert.equal(parts['[data-cabinet-admin]'].hidden, true);
storage.set('dk-aviation-staff', 'alice');
authChanged({ uid: 'alice', email: 'alice@example.com' });
assert.equal(parts['[data-cabinet-admin]'].hidden, false, 'a member of the staff');
authChanged(null);
assert.equal(person.hidden, true);
assert.deepEqual(
  [item('signed').hidden, item('guest').hidden, item('admin').hidden],
  [true, false, true],
);
assert.equal(item('name').textContent + item('tier').textContent, '');
assert.equal(tab.size, 0, 'the tier is forgotten after signing out');
assert.equal(parts['[data-cabinet-name]'].textContent, '', 'nothing of the former account stays');
assert.equal(parts['[data-cabinet-face]'].children.length, 0);

// Only the photo of a Google account, never another address.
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
console.log('PASS: the signed-in person, «Админка» only for the owner and the staff, own photo');
