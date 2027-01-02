const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const iconPaths = [
  'favicon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/apple-touch-icon.png',
];
const iconURL = (path) =>
  path + '?r=' + createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16);

const manifest = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
assert.equal(manifest.id, './');
assert.equal(manifest.start_url, './');
assert.equal(manifest.scope, './');
assert.equal(manifest.display, 'standalone');
for (const size of ['192x192', '512x512']) {
  const icon = manifest.icons.find((entry) => entry.sizes === size && entry.type === 'image/png');
  assert(icon && icon.purpose === 'any maskable', `Missing maskable ${size} PNG icon`);
  const path = icon.src.split('?')[0];
  assert.equal(icon.src, iconURL(path));
  const png = readFileSync(path);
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
const windows = [];
let slow = false;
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
    async matchAll() {
      return windows;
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
  setTimeout: (done) => setTimeout(done, 5),
  fetch: async () => {
    if (slow) await new Promise((resolve) => setTimeout(resolve, 40));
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
  // The actual shared stylesheet has one content-revised URL across all pages.
  const { publicPageFiles, requestPath } = await import('../src/pages/routes.mjs');
  const cssKeys = new Set();
  for (const page of [...publicPageFiles, requestPath]) {
    const css = readFileSync(page, 'utf8').match(/href="(?:\.\.\/|\.\/)?(style\.css\?v=[^"]+)"/);
    assert(css && entries.has(resolve(css[1])), page + ': offline stylesheet key');
    cssKeys.add(css[1]);
  }
  assert.equal(cssKeys.size, 1, 'every page uses the same content-revised global CSS URL');
  for (const page of [...publicPageFiles, requestPath, 'admin/index.html']) {
    const html = readFileSync(page, 'utf8');
    for (const path of ['favicon.svg', 'assets/icons/apple-touch-icon.png']) {
      const match = html.match(
        new RegExp(
          'href="(?:\\.\\.\\/|\\.\\/)?(' + path.replaceAll('.', '\\.') + '\\?r=[a-f0-9]{16})"',
        ),
      );
      assert(match && match[1] === iconURL(path), page + ': exact icon content key');
    }
  }
  for (const path of iconPaths) {
    assert(entries.has(resolve(iconURL(path))), path + ': canonical precache');
    assert.equal(
      stored.filter((url) => new URL(url).pathname.endsWith('/' + path)).length,
      1,
      path + ': one canonical key',
    );
    assert(!entries.has(resolve(path)), path + ': no duplicate unversioned key');
  }

  const directory = readFileSync('index.html', 'utf8').match(
    /airport-place-labels\.js\?v=1&r=[a-f0-9]+/,
  )[0];
  assert(entries.has(resolve(directory)), 'airport directory is available offline');
  for (const page of [
    'about/index.html',
    'game/index.html',
    'privacy/index.html',
    'requests.html',
  ]) {
    const html = readFileSync(page, 'utf8');
    assert(!html.includes('airport-place-labels.js?'), page + ': no eager directory');
    assert.equal(
      'airport-place-labels.js?v=1&r=' + html.match(/data-airport-revision="([a-f0-9]{16})"/)[1],
      directory,
      page + ': lazy URL matches offline precache',
    );
  }
  assert.equal(
    stored.filter((url) => new URL(url).pathname.endsWith('/airport-place-labels.js')).length,
    1,
    'one shared airport directory cache entry',
  );

  assert.equal(
    stored.filter((url) => new URL(url).pathname.endsWith('/style.css')).length,
    1,
    'PWA stores the stylesheet only once',
  );
  const app = readFileSync('fleet/index.html', 'utf8').match(
    /src="(?:\.\.\/|\.\/)?(app\.js\?v=[^"]+)"/,
  );
  assert(app, 'fleet references the app bundle');
  const appPath = './' + app[1];
  const runtimeRevision = readFileSync('index.html', 'utf8').match(
    /data-runtime-revision="([^"]+)"/,
  )[1];
  for (const [loader, resource] of [
    ['page-shell.js', 'palette'],
    ['request-status.js', 'profile-ticket'],
  ]) {
    const key = readFileSync(loader, 'utf8').match(new RegExp(resource + '\\.js\\?v=\\d+'));
    assert(
      key && entries.has(resolve('./' + key[0] + '&r=' + runtimeRevision)),
      resource + ': lazy loader and precache keys agree',
    );
  }
  for (const src of [app[1], 'assets/apron-at-sunset.webp']) {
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
  let kept;
  const handle = async (request) => {
    let result;
    handlers.fetch({
      request,
      waitUntil(promise) {
        kept = promise;
      },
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
  assert.equal((await file(appPath, 'script')).body, 'cached ' + appPath);
  assert.equal((await file('./vendor/gsap/gsap.min.js', 'script')).body, 'network');
  assert.equal((await file('./assets/gallery/moment-23.webp', 'image')).body, 'network');
  offline = true;
  for (const path of iconPaths) {
    const canonical = await file('./' + iconURL(path), 'image');
    const legacy = await file('./' + path, 'image');
    assert.equal(canonical.body, 'cached ./' + iconURL(path));
    assert.equal(legacy.body, canonical.body, 'legacy offline icon resolves current canonical key');
    assert(!entries.has(resolve(path)), 'legacy alias does not create cache duplicate');
  }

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
        url: resolve(appPath),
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
  // TCS-PWA-01: the requests page opens without a network and without the words after «?».
  const requests = { ...navigation, url: resolve('./requests.html?request=private') };
  assert.equal((await handle(requests)).body, 'cached ./requests.html');
  for (const src of ['requests.js', 'requests.css', 'requests-fluid.js', 'glass.js', 'glass.css']) {
    const link = readFileSync('requests.html', 'utf8').match(
      new RegExp(src.replace('.', '\\.') + '\\?v=[^"]+'),
    )[0];
    assert(entries.has(resolve(link)), `Missing offline resource ${link}`);
  }
  // TCS-PWA-02: a weak network. The saved page opens first, the late answer is kept.
  offline = false;
  slow = true;
  assert.equal((await handle(requests)).body, 'cached ./requests.html');
  await kept;
  slow = false;
  assert.equal(entries.get(resolve('./requests.html')).body, 'network');
  assert(![...entries.keys()].some((url) => url.includes('private')), 'No address is kept');
  offline = true;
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
  assert.equal(pushed[0].options.icon, resolve(iconURL('assets/icons/icon-192.png')));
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
  const address = 'https://example.com/denis-aviation/requests.html?request=safe-id';
  assert.equal(opened[0], address);
  // TCS-NOT-18: an open window shows the page, one with the request form is left alone.
  const click = async (data) => {
    handlers.notificationclick({
      notification: { data, close() {} },
      waitUntil(promise) {
        task = promise;
      },
    });
    await task;
  };
  const moved = [];
  const page = (path, works = true) => ({
    url: resolve(path),
    async navigate(url) {
      if (!works) throw new TypeError('not controlled');
      moved.push([path, url]);
      return this;
    },
    async focus() {
      moved.push([path, 'focus']);
    },
  });
  windows.push(page('./requests.html'), page('./flights/'));
  await click({ requestId: 'safe-id' });
  assert.deepEqual(moved, [
    ['./flights/', address],
    ['./flights/', 'focus'],
  ]);
  windows.splice(0, 2, page('./requests.html'));
  await click({ requestId: 'safe-id' });
  windows.splice(0, 1, page('./flights/', false));
  await click({ requestId: 'safe-id' });
  assert.deepEqual([opened.length, moved.length], [3, 2]);
  // TCS-NOT-19: the test notice says in the language of the device that notices work.
  for (const [language, words] of [
    ['ru', /работают/],
    ['en', /work/],
    ['it', /funzionano/],
  ]) {
    handlers.push({
      data: { json: () => ({ data: { kind: 'test', requestId: '', language } }) },
      waitUntil(promise) {
        task = promise;
      },
    });
    await task;
    const { options } = pushed.pop();
    assert.match(options.body, words);
    assert.deepEqual([options.image, options.data.target], [undefined, './account/#profile']);
  }
  const day = new Date().toISOString().slice(0, 10);
  for (const [language, words] of [
    ['ru', /попытка/],
    ['en', /attempt/],
    ['it', /tentativo/],
  ]) {
    handlers.push({
      data: {
        json: () => ({
          data: {
            kind: 'daily-reward-ready',
            requestId: day,
            language,
            detail: JSON.stringify({ day }),
          },
        }),
      },
      waitUntil(promise) {
        task = promise;
      },
    });
    await task;
    const { options } = pushed.pop();
    assert.match(options.body, words);
    assert.equal(options.silent, true);
    assert.equal(options.renotify, false);
    assert.equal(options.image, undefined);
    assert.equal(options.data.target, './account/#overview');
  }
  handlers.push({
    data: {
      json: () => ({
        data: {
          kind: 'daily-reward-ready',
          requestId: '2000-01-01',
          language: 'en',
          detail: '{"day":"2000-01-01"}',
        },
      }),
    },
    waitUntil() {
      throw Error('expired reminder');
    },
  });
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
