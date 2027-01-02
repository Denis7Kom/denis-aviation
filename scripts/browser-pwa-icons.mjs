// Actual isolated Chromium service-worker migration; no provider/network or app data.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve, extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const files = [
  'favicon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/apple-touch-icon.png',
];
const bytes = Object.fromEntries(
  await Promise.all(files.map(async (file) => [file, await readFile(file)])),
);
const hash = (body) => createHash('sha256').update(body).digest('hex');
const keys = Object.fromEntries(
  files.map((file) => [file, file + '?r=' + hash(bytes[file]).slice(0, 16)]),
);
// A deterministic synthetic old icon (never installed on the user's device).
const legacyBytes = Object.fromEntries(
  files.map((file) => [
    file,
    file === 'favicon.svg'
      ? Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="red"/></svg>',
        )
      : Buffer.concat([bytes[file], Buffer.from('synthetic previous icon cache')]),
  ]),
);
const manifest = await readFile('manifest.webmanifest', 'utf8');
const oldManifest = JSON.parse(manifest);
oldManifest.icons.forEach((icon) => (icon.src = icon.src.split('?')[0]));
const worker = await readFile('sw.js', 'utf8');
const table = JSON.parse(worker.match(/const ASSET_REVISIONS = (\{[^}]*\});/)[1]);
files.forEach((file) => delete table[file]);
const oldWorker = worker
  .replace(
    /const ASSET_REVISIONS = \{[^}]*\};/,
    `const ASSET_REVISIONS = ${JSON.stringify(table)};`,
  )
  .replace(/const BUILD_REVISION = '[^']+';/, "const BUILD_REVISION = '0000000000000000';");
const currentRevision = worker.match(/const BUILD_REVISION = '([^']+)'/)[1];
let upgraded = false;
const root = resolve('.');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};
const fixture = () =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ARC icon upgrade fixture</title><link rel="manifest" href="./manifest.webmanifest"><link rel="icon" type="image/svg+xml" href="./${upgraded ? keys['favicon.svg'] : 'favicon.svg'}"><link rel="apple-touch-icon" href="./${upgraded ? keys['assets/icons/apple-touch-icon.png'] : 'assets/icons/apple-touch-icon.png'}"><main>Static local PWA fixture</main><script defer src="./pwa.js?v=67"></script>`;
const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET') return res.writeHead(405).end();
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/outside.html')
      return res
        .writeHead(200, { 'content-type': 'text/html' })
        .end('<!doctype html><title>Outside PWA scope</title>');
    if (!url.pathname.startsWith('/denis-aviation/')) return res.writeHead(404).end();
    const path = url.pathname.slice('/denis-aviation/'.length);
    let body, type;
    if (!path || path === 'index.html') {
      body = fixture();
      type = 'text/html; charset=utf-8';
    } else if (path === 'sw.js') {
      body = upgraded ? worker : oldWorker;
      type = 'text/javascript';
    } else if (path === 'manifest.webmanifest') {
      body = upgraded ? manifest : JSON.stringify(oldManifest);
      type = 'application/manifest+json';
    } else if (files.includes(path)) {
      body = upgraded ? bytes[path] : legacyBytes[path];
      type = mime[extname(path)];
    } else {
      const file = resolve(root, path);
      assert(file.startsWith(root + '/'));
      body = await readFile(file);
      type = mime[extname(path)] || 'application/octet-stream';
    }
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`,
  base = origin + '/denis-aviation/';
const profile = await mkdtemp(join(tmpdir(), 'aviation-icon-browser-'));
const child = spawn(process.env.CHROME_BIN || 'google-chrome', [
  '--headless',
  '--disable-dev-shm-usage',
  '--no-first-run',
  '--disable-background-networking',
  '--disable-features=BackForwardCache',
  '--user-data-dir=' + profile,
  '--remote-debugging-port=0',
  'about:blank',
]);
const closed = once(child, 'close');
child.stdout.resume();
let ws,
  debugPort,
  stderr = '';
child.stderr.on('data', (data) => {
  stderr = (stderr + data).slice(-2000);
  debugPort ??= stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1];
});
const pause = (t) => new Promise((r) => setTimeout(r, t));
try {
  for (let i = 0; i < 100 && !debugPort; i++) await pause(100);
  assert(debugPort, 'Chromium debugger did not start: ' + stderr);
  const tabs = await fetch('http://127.0.0.1:' + debugPort + '/json').then((r) => r.json());
  ws = new WebSocket(tabs.find((tab) => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok, fail) => {
    ws.addEventListener('open', ok, { once: true });
    ws.addEventListener('error', fail, { once: true });
  });
  let id = 0;
  const cmd = (method, params = {}) =>
    new Promise((ok, fail) => {
      const n = ++id;
      const listener = (e) => {
        const v = JSON.parse(e.data);
        if (v.id === n) {
          ws.removeEventListener('message', listener);
          v.error ? fail(Error(JSON.stringify(v.error))) : ok(v.result);
        }
      };
      ws.addEventListener('message', listener);
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const evalPage = async (expression) => {
    const r = await cmd('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails)
      throw Error(r.exceptionDetails.exception?.description ?? 'Browser evaluation');
    return r.result.value;
  };
  const until = async (expression, label) => {
    for (let i = 0; i < 160; i++) {
      try {
        const result = await evalPage(expression);
        if (result) return result;
      } catch {}
      await pause(100);
    }
    throw Error('Timed out: ' + label);
  };
  const nav = async (url) => {
    const r = await cmd('Page.navigate', { url });
    assert(!r.errorText, r.errorText);
    await until(`location.href===${JSON.stringify(url)}&&document.readyState==='complete'`, url);
  };
  const images = (paths) =>
    evalPage(
      `Promise.all(${JSON.stringify(paths)}.map(path=>new Promise((ok,fail)=>{const im=new Image();im.onload=()=>ok([im.naturalWidth,im.naturalHeight]);im.onerror=()=>fail(Error(path));im.src=new URL(path,${JSON.stringify(base)}).href;})))`,
    );
  const cacheHashes = async (cache, paths) =>
    evalPage(
      `(async()=>{const c=await caches.open(${JSON.stringify(cache)});return Promise.all(${JSON.stringify(paths)}.map(async path=>{const r=await c.match(new URL(path,${JSON.stringify(base)}));if(!r)return null;return [...new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('')}))})()`,
    );
  await cmd('Page.enable');
  await cmd('Network.enable');
  await cmd('Network.setBlockedURLs', { urls: ['https://*'] });
  await nav(base);
  await until('!!navigator.serviceWorker.controller', 'old controller');
  const oldKey = await until(
    `caches.keys().then(keys=>keys.find(k=>k.endsWith('0000000000000000')))`,
    'old cache',
  );
  assert.deepEqual(
    await cacheHashes(oldKey, files),
    files.map((file) => hash(legacyBytes[file])),
    'old cache really contains stale synthetic icon bytes',
  );
  upgraded = true;
  await cmd('Page.reload', { ignoreCache: false });
  await until(
    `document.querySelector('link[rel=icon]')?.href.includes('?r=')`,
    'new HTML delivered through old worker',
  );
  // The older active worker must fetch the revised keys rather than returning stale aliases.
  const currentPaths = files.map((file) => keys[file]);
  assert.deepEqual(await images(currentPaths), [
    [64, 64],
    [192, 192],
    [512, 512],
    [180, 180],
  ]);
  assert.deepEqual(
    await cacheHashes(oldKey, currentPaths),
    files.map((file) => hash(bytes[file])),
    'old active worker retrieves exact new bytes under revised keys',
  );
  assert.deepEqual(
    await cacheHashes(oldKey, files),
    files.map((file) => hash(legacyBytes[file])),
    'legacy cache truly existed while update was waiting',
  );
  await evalPage(`navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)`);
  await until(
    `navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)`,
    'new worker waits rather than force reloading',
  );
  await nav(origin + '/outside.html');
  await until(
    `navigator.serviceWorker.getRegistration(${JSON.stringify(base)}).then(r=>r?.active?.state==='activated'&&!r.waiting)`,
    'activation after old client navigation',
  );
  await nav(base);
  await until('!!navigator.serviceWorker.controller', 'new controller');
  const newKey = await until(
    `caches.keys().then(keys=>keys.find(k=>k.endsWith(${JSON.stringify(currentRevision)})))`,
    'current cache',
  );
  assert(
    !(await evalPage('caches.keys()')).includes(oldKey),
    'previous cache cleaned only on activation',
  );
  assert.deepEqual(
    await cacheHashes(newKey, currentPaths),
    files.map((file) => hash(bytes[file])),
    'all four exact canonical icon bytes',
  );
  const appManifest = await cmd('Page.getAppManifest');
  assert(!appManifest.errors?.length, JSON.stringify(appManifest.errors));
  const parsed = JSON.parse(appManifest.data);
  assert.deepEqual(
    parsed.icons.map((i) => i.src),
    JSON.parse(manifest).icons.map((i) => i.src),
  );
  assert.equal(parsed.id, './');
  let installability = 'protocol unavailable';
  try {
    const result = await cmd('Page.getInstallabilityErrors');
    assert.deepEqual(result.installabilityErrors, [], 'PWA installability');
    installability = '0 errors';
  } catch (error) {
    if (
      !String(error).includes("wasn't found") &&
      !String(error).includes('not supported') &&
      !String(error).includes('not found')
    )
      throw error;
  }
  await cmd('Network.emulateNetworkConditions', {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await nav(base);
  assert.deepEqual(
    await images([...currentPaths, ...files]),
    [
      [64, 64],
      [192, 192],
      [512, 512],
      [180, 180],
      [64, 64],
      [192, 192],
      [512, 512],
      [180, 180],
    ],
    'offline revised and legacy alias icon images decode',
  );
  const iconEntries = await evalPage(
    `(async()=>{const c=await caches.open(${JSON.stringify(newKey)});return (await c.keys()).map(r=>r.url).filter(u=>${JSON.stringify(files)}.some(p=>new URL(u).pathname.endsWith('/'+p)))})()`,
  );
  assert.equal(iconEntries.length, 4, 'no duplicate legacy icon keys');
  assert(iconEntries.every((u) => new URL(u).searchParams.has('r')));
  console.log(
    'PASS: actual Chromium icon cache upgrade, four exact icon keys, offline legacy alias, manifest ' +
      installability +
      ', no forced reload',
  );
} finally {
  ws?.close();
  child.kill();
  await closed.catch(() => {});
  await rm(profile, { recursive: true, force: true });
  await new Promise((r) => server.close(r));
}
