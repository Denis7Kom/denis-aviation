const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('src/account/main.js', 'utf8');
const lifecycle = source.slice(
  source.indexOf('const initialAccountEvents'),
  source.indexOf('// The installed site stays open'),
);
const setup = source.slice(
  source.indexOf('if (root.dataset.accountInitial !== undefined)'),
  source.indexOf("setStatus('loading');\nstart().catch"),
);
assert.match(
  fs.readFileSync('src/pages/account.html', 'utf8'),
  /data-account-initial>[\s\S]*?class="account-initial-status"/,
);
assert.match(
  fs.readFileSync('style.css', 'utf8'),
  /account-initial-expiry 0s 25s forwards !important/,
);
assert.match(
  source,
  /if \(id === generation\) setStatus\(error.message\);\s*\} finally \{\s*if \(id === generation\) finishInitialAccount\(true\);/,
);
const flush = () => new Promise(setImmediate);
async function scenario(mode) {
  const root = { dataset: { accountInitial: '' }, contains: () => true, querySelector: () => ({}) };
  const listeners = new Map(),
    asked = [],
    actions = [];
  const target = { scrollIntoView: () => actions.push('anchor') };
  let timer;
  const ctx = vm.createContext({
    root,
    location: { hash: '#club' },
    document: {
      getElementById: () => target,
      addEventListener: (key, fn) => listeners.set(key, fn),
      removeEventListener: (key) => listeners.delete(key),
    },
    setTimeout(fn) {
      timer = fn;
      return 1;
    },
    clearTimeout() {
      timer = null;
    },
    user: { uid: 'a' },
    generation: 1,
    readAt: 0,
    POLICY_VERSION: 'fixture',
    api(path, payload, requester) {
      return new Promise((resolve) => asked.push({ path, requester, resolve }));
    },
    setStatus: (key) => actions.push(key),
    localStorage: { setItem() {}, removeItem() {} },
    ticketGroups: () => [],
    replacements: { isNew: () => false },
    render: (data) => actions.push('render:' + data.nickname),
    openLinked: () => actions.push('link'),
    telegram: { refresh() {} },
    channels: { refresh() {} },
  });
  const task = vm.runInContext(lifecycle + setup + '\nrefresh()', ctx);
  assert.equal(asked.length, 1);
  assert.equal(root.dataset.accountInitial, '');
  if (mode === 'early') listeners.get('wheel')();
  if (mode === 'timeout') timer();
  if (mode === 'switch') {
    ctx.generation++;
    ctx.user = { uid: 'b' };
  }
  asked[0].resolve(
    mode === 'switch' || mode === 'fallback'
      ? {}
      : { account: { nickname: 'a', tickets: [], journeys: [], consentVersion: 'fixture' } },
  );
  await flush();
  if (mode === 'fallback') {
    assert.equal(asked[1].path, '/account');
    assert.equal(asked[1].requester.uid, 'a');
    ctx.generation++;
    ctx.user = { uid: 'b' };
    asked[1].resolve({ nickname: 'a', tickets: [], journeys: [], consentVersion: 'old' });
  }
  await task;
  if (mode === 'switch' || mode === 'fallback') {
    assert.equal(asked.length, mode === 'switch' ? 1 : 2);
    assert.deepEqual(actions, ['loading']);
    assert.equal(root.dataset.accountInitial, '');
  } else {
    assert.equal(root.dataset.accountInitial, undefined);
    assert.equal(timer, null);
    assert.equal(listeners.size, 0);
    assert.deepEqual(actions, ['loading', 'render:a', '', ...(mode ? [] : ['anchor']), 'link']);
  }
}
(async () => {
  for (const mode of ['', 'early', 'timeout', 'switch', 'fallback']) await scenario(mode);
  console.log(
    'PASS: Cabinet initial settlement, direct anchor, user/timeout release and stale account isolation',
  );
})();
