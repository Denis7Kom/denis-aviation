const assert = require('node:assert/strict');
const { existsSync, readFileSync, statSync } = require('node:fs');
const { resolve, relative, sep } = require('node:path');
const vm = require('node:vm');

const root = resolve(__dirname, '..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const site = 'https://example.test/denis-aviation/';
const checked = new Set();

function checkResource(url, base = site) {
  const targetUrl = new URL(url, base);
  if (targetUrl.origin !== new URL(site).origin) return;
  assert(targetUrl.href.startsWith(site), 'URL escapes project base: ' + targetUrl.href);
  let file = decodeURIComponent(targetUrl.pathname.slice(new URL(site).pathname.length));
  if (!file || file.endsWith('/')) file += 'index.html';
  const target = resolve(root, file);
  assert(!relative(root, target).startsWith('..' + sep), 'Resource outside project: ' + url);
  assert(
    existsSync(target) && statSync(target).isFile(),
    'Missing local resource: ' + url + ' on ' + base,
  );
  if (file.endsWith('.html') && targetUrl.hash) {
    const fragment = decodeURIComponent(targetUrl.hash.slice(1));
    const ids = [...read(file).matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
    assert(ids.includes(fragment), 'Missing HTML anchor: ' + targetUrl.href);
  }
  checked.add(file);
}

(async () => {
  const { pageFiles, parts, requestPath, routes } = await import('../src/pages/routes.mjs');
  for (const file of [...pageFiles, requestPath]) {
    const html = read(file);
    const base = new URL(file, site);
    for (const [, url] of html.matchAll(/\b(?:src|href)="([^"]+)"/g)) checkResource(url, base);
    for (const [, sources] of html.matchAll(/\bdata-photo-slideshow="([^"]+)"/g))
      for (const src of sources.split(/\s+/)) checkResource(src, base);
    const scripts = [...html.matchAll(/<script\b([^>]*\bsrc="[^"]+"[^>]*)>/g)].map(
      ([, attrs]) => attrs,
    );
    for (const attrs of scripts) {
      if (attrs.includes('legacy-navigation.js')) continue;
      assert(/\bdefer\b|type="module"/.test(attrs), file + ': blocking startup script');
    }
    const route = Object.values(routes).find(
      ({ path }) => new URL(path + 'index.html', site).href === base.href,
    );
    if (!route) continue;
    if (route.redirect) {
      // Old address of a part of a long page (#162).
      assert(html.includes(`url=../${route.redirect}`), file + ': redirect target');
      continue;
    }
    const scriptNames = scripts.map((attrs) => attrs.match(/src="[^"]*?([^/"]+\.(?:js))\?/)[1]);
    const featureScripts = [
      ...new Set(
        [route, ...(route.parts ?? []).map((part) => routes[part] ?? parts[part])].flatMap(
          ({ scripts = [] }) => scripts.map((script) => script.split('?')[0]),
        ),
      ),
    ];
    assert.deepEqual(
      scriptNames,
      [
        ...(html.includes('id="legacy-links"') ? ['legacy-navigation.js'] : []),
        ...([
          'index.html',
          'flights/index.html',
          'fleet/index.html',
          'destinations/index.html',
          'account/index.html',
          'admin/index.html',
        ].includes(file)
          ? ['airport-place-labels.js']
          : []),
        'page-shell.js',
        'glass.js',
        'site-guide.js',
        ...featureScripts,
        'pwa.js',
        'request-status.js',
      ],
      file + ': startup order',
    );
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
    assert.equal(new Set(ids).size, ids.length, file + ': duplicate IDs');
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1, file + ': page heading count');
  }
  for (const [, url] of read('style.css').matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)) {
    checkResource(url);
  }
  const context = { window: {} };
  vm.runInNewContext(read('gallery-data.js'), context, { timeout: 1000 });
  assert(Array.isArray(context.window.DK_GALLERY), 'Gallery manifest must be an array');
  for (const entry of context.window.DK_GALLERY) {
    checkResource(entry.src);
    for (const language of ['ru', 'en']) assert(entry.alt?.[language]?.trim());
  }
  for (const file of checked) {
    const bytes = readFileSync(resolve(root, file));
    if (file.endsWith('.pdf')) assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
    if (file.endsWith('.png'))
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    if (file.endsWith('.jpg')) assert.equal(bytes.subarray(0, 3).toString('hex'), 'ffd8ff');
  }
  console.log('PASS: ' + checked.size + ' local resources and page startup scripts');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
