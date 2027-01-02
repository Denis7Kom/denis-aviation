const assert = require('node:assert/strict');
const fs = require('node:fs');
const { tmpdir } = require('node:os');
const { join, dirname } = require('node:path');
const vm = require('node:vm');

(async () => {
  const { assetRevisions, stampAssets, reviseWorker, reviseManifest } =
    await import('../scripts/asset-revisions.mjs');
  const { pageFiles, requestPath } = await import('../src/pages/routes.mjs');
  const root = process.cwd();
  const temp = fs.mkdtempSync(join(tmpdir(), 'aviation-release-'));
  try {
    const source = fs.readFileSync('sw.js', 'utf8');
    const shell = source.slice(
      source.indexOf('const SHELL = ['),
      source.indexOf("self.addEventListener('install'"),
    );
    const files = new Set([
      ...fs.readdirSync('.').filter((file) => /\.(js|css)$/.test(file)),
      ...pageFiles,
      requestPath,
      'manifest.webmanifest',
      ...[...shell.matchAll(/'\.\/([^'?]+)(?:\?[^']*)?'/g)].map(([, file]) => file),
    ]);
    for (const file of files) {
      fs.mkdirSync(dirname(join(temp, file)), { recursive: true });
      fs.copyFileSync(file, join(temp, file));
    }
    process.chdir(temp);
    const markup =
      '<body data-site-root="./"><script src="booking-page.js?v=578"></script><link href="style.css?v=578"><link href="favicon.svg"><link href="../assets/icons/apple-touch-icon.png">';
    const initial = await assetRevisions();
    const first = stampAssets(markup, initial);
    await reviseManifest();
    await reviseWorker();
    const oldManifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
    const oldWorker = fs.readFileSync('sw.js', 'utf8');
    // Formatting the generated revision object onto several lines must not
    // freeze the cached stylesheet or change the semantic build hash.
    const formattedWorker = oldWorker.replace(
      /const ASSET_REVISIONS = (\{[^\n]*\});/,
      (_, table) => `const ASSET_REVISIONS = ${JSON.stringify(JSON.parse(table), null, 2)};`,
    );
    assert.notEqual(formattedWorker, oldWorker, 'fixture actually expands the table');
    fs.writeFileSync('sw.js', formattedWorker);
    await reviseWorker();
    assert.equal(
      fs.readFileSync('sw.js', 'utf8'),
      oldWorker,
      'multiline revision table normalizes',
    );

    const key = (html, file) => html.match(new RegExp(file.replace('.', '\\.') + '\\?v=[^"]+'))[0];
    const oldURL = key(first, 'booking-page.js');
    fs.appendFileSync('booking-page.js', '\n// changed contents at the same semantic version\n');
    const oldIcon = oldManifest.icons[0].src;
    const iconPath = oldIcon.split('?')[0];
    fs.appendFileSync(iconPath, 'synthetic changed PNG bytes');
    fs.appendFileSync('favicon.svg', '<!-- changed artwork bytes -->');
    await assert.rejects(
      reviseManifest({ check: true }),
      /stale/,
      'icon change requires a fresh manifest URL',
    );
    await reviseManifest();
    await reviseManifest({ check: true });
    const newManifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
    assert.notEqual(newManifest.icons[0].src, oldIcon);
    assert.equal(newManifest.icons[1].src, oldManifest.icons[1].src);
    for (const field of ['id', 'scope', 'start_url', 'display'])
      assert.equal(newManifest[field], oldManifest[field]);
    const after = await assetRevisions();
    const next = stampAssets(markup, after);
    assert.notEqual(
      next.match(/favicon\.svg\?r=[a-f0-9]+/)[0],
      first.match(/favicon\.svg\?r=[a-f0-9]+/)[0],
    );
    assert.equal(
      next.match(/apple-touch-icon\.png\?r=[a-f0-9]+/)[0],
      first.match(/apple-touch-icon\.png\?r=[a-f0-9]+/)[0],
    );

    await reviseWorker();
    const newWorker = fs.readFileSync('sw.js', 'utf8');
    assert.notEqual(key(next, 'booking-page.js'), oldURL, 'changed asset must get a new URL');
    assert.equal(
      key(next, 'style.css'),
      key(first, 'style.css'),
      'unchanged asset retains its URL',
    );
    assert.notEqual(
      oldWorker.match(/const BUILD_REVISION = '[^']+';/)[0],
      newWorker.match(/const BUILD_REVISION = '[^']+';/)[0],
    );
    assert.equal(
      oldWorker.match(/release-[\d.]+-/)[0],
      newWorker.match(/release-[\d.]+-/)[0],
      'same SemVer',
    );
    await reviseWorker({ check: true });
    const origin = 'https://example.test/denis-aviation/';
    const response = (body) => ({
      ok: true,
      body,
      clone() {
        return response(body);
      },
    });
    const stored = new Map([
      [origin + oldURL, response('old script')],
      [origin + oldIcon, response('old icon')],
    ]);
    const cache = {
      match: async (req) => stored.get(req.url),
      put: async (req, res) => stored.set(req.url, res),
    };
    const handlers = {};
    vm.runInNewContext(oldWorker, {
      URL,
      Request,
      Response,
      setTimeout,
      self: {
        location: { origin: 'https://example.test' },
        registration: { scope: origin },
        addEventListener: (type, f) => (handlers[type] = f),
      },
      caches: { open: async () => cache },
      fetch: async () => response('new script'),
    });
    let result;
    handlers.fetch({
      request: {
        method: 'GET',
        mode: 'cors',
        destination: 'script',
        url: origin + key(next, 'booking-page.js'),
      },
      respondWith: (p) => (result = p),
    });
    assert.equal(
      (await result).body,
      'new script',
      'existing worker does not return the prior cached bundle for a new URL',
    );
    handlers.fetch({
      request: {
        method: 'GET',
        mode: 'no-cors',
        destination: 'image',
        url: origin + newManifest.icons[0].src,
      },
      respondWith: (p) => (result = p),
    });
    assert.equal(
      (await result).body,
      'new script',
      'old worker cannot return prior cached icon for the new URL',
    );
    fs.appendFileSync('index.html', '\n<!-- changed page -->\n');
    await assert.rejects(
      reviseWorker({ check: true }),
      /stale/,
      'HTML-only edits also require a new worker revision',
    );
    await reviseWorker();
    await reviseWorker({ check: true });
    console.log(
      'PASS: deterministic same-version PWA updates, unchanged keys, old worker and HTML-only release',
    );
  } finally {
    process.chdir(root);
    fs.rmSync(temp, { recursive: true, force: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
