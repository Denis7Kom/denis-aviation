const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const vm = require('node:vm');

const manifest = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
assert.equal(manifest.start_url, './');
assert.equal(manifest.scope, './');
assert.equal(manifest.display, 'standalone');
for (const size of ['192x192', '512x512']) {
  const icon = manifest.icons.find((entry) => entry.sizes === size && entry.type === 'image/png');
  assert(icon && existsSync(icon.src), `Missing ${size} PNG icon`);
  const png = readFileSync(icon.src);
  const [width, height] = size.split('x').map(Number);
  assert.equal(png.readUInt32BE(16), width);
  assert.equal(png.readUInt32BE(20), height);
}

const handlers = {};
const entries = new Map();
let offline = false;
const resolve = (url) =>
  new URL(typeof url === 'string' ? url : url.url, 'https://example.com/denis-aviation/').href;
const response = (body) => ({
  ok: true,
  body,
  clone() {
    return response(this.body);
  },
});
const cache = {
  async addAll(urls) {
    assert.equal(new Set(urls.map(resolve)).size, urls.length, 'Duplicate precache entries');
    for (const { url, cache: mode } of urls) {
      assert.equal(mode, 'no-cache', 'An old copy of the browser is not stored');
      assert(existsSync(url.split('?')[0]), 'Missing offline resource ' + url);
      entries.set(resolve(url), response(`cached ${url}`));
    }
  },
  async match(url) {
    return entries.get(resolve(url));
  },
  async put(url, value) {
    entries.set(resolve(url), value);
  },
};
const caches = {
  async open() {
    return cache;
  },
  async match(url) {
    return entries.get(resolve(url));
  },
  async keys() {
    return ['denis-aviation-old', 'unrelated-app'];
  },
  async delete(key) {
    deleted.push(key);
  },
};
const deleted = [];
const pushed = [],
  opened = [];
const self = {
  location: { origin: 'https://example.com' },
  registration: {
    scope: 'https://example.com/denis-aviation/',
    async showNotification(title, options) {
      pushed.push({ title, options });
    },
  },
  clients: {
    async claim() {},
    async openWindow(url) {
      opened.push(url);
    },
  },
  addEventListener(type, fn) {
    handlers[type] = fn;
  },
};
vm.runInNewContext(readFileSync('sw.js', 'utf8'), {
  self,
  caches,
  URL,
  Request: class {
    constructor(url, options) {
      Object.assign(this, { url }, options);
    }
  },
  Response: { error: () => ({ ok: false }) },
  fetch: async () => {
    if (offline) throw new Error('offline');
    return response('network');
  },
});
(async () => {
  let task;
  handlers.install({
    waitUntil(promise) {
      task = promise;
    },
  });
  await task;
  assert(entries.has(resolve('./index.html')), 'Entry page is cached');
  // DA-FR-297: photos and the administrator page are not downloaded in advance.
  const stored = [...entries.keys()];
  assert(
    !stored.some((url) => /assets\/gallery\/|admin-page/.test(url)),
    'Heavy files wait for their use',
  );
  for (const src of ['style.css?v=live-415', 'app.js?v=415', 'assets/apron-at-sunset.webp']) {
    assert(entries.has(resolve(src)), `Missing offline resource ${src}`);
    assert(existsSync(src.split('?')[0]));
  }
  handlers.activate({
    waitUntil(promise) {
      task = promise;
    },
  });
  await task;
  assert.deepEqual(deleted, ['denis-aviation-old']);
  const handle = async (request) => {
    let result;
    handlers.fetch({
      request,
      respondWith(promise) {
        result = promise;
      },
    });
    return result ? await result : undefined;
  };
  const navigation = {
    method: 'GET',
    mode: 'navigate',
    url: resolve('./'),
    destination: 'document',
  };
  assert.equal((await handle(navigation)).body, 'network');
  const file = (path, destination) =>
    handle({ method: 'GET', mode: 'no-cors', url: resolve(path), destination });
  assert.equal((await file('./app.js?v=415', 'script')).body, 'cached ./app.js?v=415');
  assert.equal((await file('./vendor/gsap/gsap.min.js', 'script')).body, 'network');
  assert.equal((await file('./assets/gallery/moment-23.webp', 'image')).body, 'network');
  offline = true;
  assert.equal(
    (await file('./assets/gallery/moment-23.webp', 'image')).body,
    'network',
    'A photo that was seen stays offline',
  );
  assert.equal(
    (await handle(navigation)).body,
    'network',
    'Offline navigation returns the last online page',
  );
  assert.equal(
    (
      await handle({
        method: 'GET',
        mode: 'cors',
        url: resolve('./app.js?v=415'),
        destination: 'script',
      })
    ).ok,
    true,
  );
  assert.equal(await handle({ ...navigation, method: 'POST' }), undefined);
  assert.equal(await handle({ ...navigation, url: 'https://elsewhere.example/' }), undefined);
  assert.equal(
    await handle({ ...navigation, url: resolve('./assets/Denis-Komarov-Flight-Experience.pdf') }),
    undefined,
  );
  const { pageFiles } = await import('../src/pages/routes.mjs');
  for (const file of pageFiles) {
    const dir = file.slice(0, -'index.html'.length);
    const cached = await handle({ ...navigation, url: resolve('./' + file + '?offline=1') });
    assert(cached.ok, file);
    assert.equal((await handle({ ...navigation, url: resolve('./' + dir) })).body, cached.body);
  }
  assert.equal(
    await handle({ ...navigation, url: resolve('./requests.html?request=private') }),
    undefined,
  );
  assert.equal(await handle({ ...navigation, url: resolve('./unknown/') }), undefined);
  handlers.push({
    data: {
      json: () => ({
        data: { kind: 'message', requestId: 'safe-id', language: 'en', body: 'PRIVATE_MESSAGE' },
      }),
    },
    waitUntil(promise) {
      task = promise;
    },
  });
  await task;
  assert.equal(pushed.length, 1);
  assert(
    !JSON.stringify(pushed[0]).includes('PRIVATE_MESSAGE'),
    'Push does not expose the reply body',
  );
  handlers.notificationclick({
    notification: { data: { requestId: 'safe-id' }, close() {} },
    waitUntil(promise) {
      task = promise;
    },
  });
  await task;
  assert.equal(opened[0], 'https://example.com/denis-aviation/requests.html?request=safe-id');
  handlers.push({
    data: { json: () => ({ data: { kind: 'unknown' } }) },
    waitUntil() {
      throw Error('Unknown payload should be ignored');
    },
  });
  assert.equal(pushed.length, 1);
  console.log('PASS: PWA manifest, icons, cache lifecycle, online and offline requests');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
