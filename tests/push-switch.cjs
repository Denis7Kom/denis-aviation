const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

// TCS-NOT-15 (#48): the push switch of the cabinet follows the registration on the server.
const source = readFileSync('src/account/channels.js', 'utf8')
  .replace(/^import .*$/m, '')
  .replace('await import(SDK)', 'await fakeSdk()')
  .replaceAll('export ', '');

function open({ permission = 'granted', opted = false, down = false } = {}) {
  const calls = [];
  const storage = new Map(opted ? [['request-push-opt-in:anna', '1']] : []);
  const state = { permission, token: 'token-1', down };
  const rows = {};
  const element = () => {
    const attributes = {};
    const node = {
      dataset: {},
      textContent: '',
      attributes,
      setAttribute: (name, value) => (attributes[name] = value),
      addEventListener: (_, listener) => (node.click = listener),
    };
    return node;
  };
  const root = {
    querySelector(selector) {
      return (rows[selector] ??= {
        nodes: { '[data-channel-state]': element(), button: element() },
        querySelector(inner) {
          return this.nodes[inner];
        },
      });
    },
  };
  class Notification {
    static get permission() {
      return state.permission;
    }
    static async requestPermission() {
      return (state.permission = 'granted');
    }
  }
  const registration = { register: async () => ({}), ready: Promise.resolve() };
  const window = { Notification, PushManager: class {} };
  const context = vm.createContext({
    ...{ window, Notification, URL, AbortSignal, Promise },
    navigator: { serviceWorker: registration },
    document: { body: { dataset: { siteRoot: './' } } },
    location: { href: 'https://site.example/account/' },
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
    NOTIFIER: 'https://notifier.example',
    fetch: async () => Response.json({ vapidKey: 'key' }),
    notifier: async (user, path, data) => {
      if (path !== '/push/device') return { available: true, enabled: false };
      if (state.down) throw new Error('notifier');
      calls.push([user.uid, { ...data }]);
      return {};
    },
    fakeSdk: async () => ({
      getMessaging: () => ({}),
      getToken: async () => state.token,
      deleteToken: async () => calls.push(['deleted']),
    }),
  });
  vm.runInContext(source + '\nglobalThis.connect = notificationChannels;', context);
  const channels = context.connect(root, {
    language: () => 'ru',
    context: () => ({ user: { uid: 'anna' }, app: {}, language: 'ru' }),
  });
  const { button, '[data-channel-state]': line } =
    root.querySelector('[data-channel="push"]').nodes;
  const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
  return {
    ...{ calls, state, storage, line, button },
    on: () => button.attributes['aria-checked'],
    refresh: async () => (channels.refresh(), await settle()),
    press: async () => (button.click(), await settle()),
  };
}

(async () => {
  const fresh = open({ permission: 'default' });
  await fresh.refresh();
  assert.deepEqual([fresh.on(), fresh.calls.length], ['false', 0], 'nothing without a choice');
  await fresh.press();
  assert.equal(fresh.on(), 'true');
  assert.deepEqual(fresh.calls, [['anna', { token: 'token-1', language: 'ru' }]]);

  // The browser has changed the token since the last visit.
  fresh.state.token = 'token-2';
  await fresh.refresh();
  assert.equal(fresh.on(), 'true');
  assert.equal(fresh.calls.at(-1)[1].token, 'token-2', 'the new one is registered');
  await fresh.press();
  assert.equal(fresh.on(), 'false');
  assert.deepEqual(fresh.calls.slice(-2), [
    ['anna', { token: 'token-2', remove: true }],
    ['deleted'],
  ]);
  await fresh.refresh();
  assert.equal(fresh.on(), 'false', 'switched off stays off');

  // The service does not answer: the choice stays and the line says it.
  const down = open({ opted: true, down: true });
  await down.refresh();
  assert.equal(down.on(), 'true');
  assert.match(down.line.textContent, /недоступен/);
  down.state.down = false;
  await down.refresh();
  assert.deepEqual([down.on(), down.line.textContent], ['true', '']);

  const denied = open({ opted: true, permission: 'denied' });
  await denied.refresh();
  assert.deepEqual([denied.on(), denied.calls.length], ['false', 0]);
  assert.match(denied.line.textContent, /запрещены/);
  console.log('PASS: the push switch registers this device again and tells the truth');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
