const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const vm = require('node:vm');
const read = (file) => readFileSync(file, 'utf8');
const digest = (value) => createHash('sha256').update(value).digest('hex');
(async () => {
  const { arcPaths, arcSvg } = await import('../src/data/arc-brand.js');
  // Pin the owner-approved outline, independently of generated HTML.
  assert.equal(
    digest(arcPaths.join('\n')),
    '0c44f17cb661c8adb7b5dd05587763c0796d342b19884dd01bef2cc7e6641e9c',
  );
  const logo = arcSvg('dark', true);
  for (const path of arcPaths) assert.ok(logo.includes(`d="${path}"`));
  assert.doesNotMatch(arcSvg('light'), /<text|font-family|arc-trajectory|arc-highlight/);
  const pages = [
    'index.html',
    'about/index.html',
    'account/index.html',
    'admin/index.html',
    'destinations/index.html',
    'fleet/index.html',
    'flights/index.html',
    'game/index.html',
    'privacy/index.html',
    'requests.html',
  ];
  for (const page of pages) {
    const html = read(page);
    assert.equal(html.split(logo).length, 2, page);
    assert.match(html, /aria-label="Denis Aviation — на главную"/);
    assert.doesNotMatch(html, /\{\{arc-ticket-brand\}\}/);
  }
  const shell = read('page-shell.js');
  const gate = shell.slice(
    shell.indexOf('  function startArc()'),
    shell.indexOf('  function lighten()'),
  );
  const project = 'https://example.test/denis-aviation/';
  const run = ({
    store = new Map(),
    preference = null,
    media = false,
    blocked = false,
    preferenceBlocked = false,
    late = false,
    type = 'navigate',
    referrer = '',
    href = project,
    siteRoot = './',
    prerendering = false,
  } = {}) => {
    const classes = new Set();
    vm.runInNewContext(gate, {
      motion: preference !== 'off',
      light: store.get('dk-aviation-light') === 'on',
      motionKey: 'dk-aviation-motion',
      document: { referrer, prerendering, body: { dataset: { siteRoot } } },
      URL,
      location: { href },
      sessionStorage: {
        getItem: (key) => {
          if (blocked) throw Error();
          return store.get(key);
        },
        setItem: (key, v) => store.set(key, v),
      },
      localStorage: {
        getItem: () => {
          if (preferenceBlocked) throw Error();
          return preference;
        },
      },
      matchMedia: () => ({ matches: media }),
      performance: {
        getEntriesByName: () => (late ? [{ startTime: 1 }] : []),
        getEntriesByType: () => (type ? [{ type }] : []),
      },
      root: { classList: { add: (key) => classes.add(key), remove: (key) => classes.delete(key) } },
    });
    return [...classes].sort();
  };
  const store = new Map();
  assert.deepEqual(run({ store }), ['arc-entry']);
  assert.equal(store.get('dk-aviation-arc'), '1');
  assert.deepEqual(run({ store, type: 'reload', referrer: project }), ['arc-entry']);
  assert.deepEqual(run({ store, late: true, type: 'reload' }), ['arc-entry', 'arc-visible']);
  assert.deepEqual(run({ store, late: true }), ['arc-entry', 'arc-visible']);
  const lightStore = new Map([['dk-aviation-light', 'on']]);
  assert.deepEqual(run({ store: lightStore }), ['arc-entry', 'arc-visible']);
  assert.deepEqual(run({ store: lightStore, type: 'reload' }), ['arc-entry', 'arc-visible']);
  assert.deepEqual(run({ store: lightStore, referrer: project }), []);
  assert.deepEqual(run({ store: lightStore, preference: 'off' }), []);
  assert.deepEqual(run({ store: lightStore, media: true }), []);
  assert.deepEqual(run({ store, referrer: 'https://example.test/other/' }), ['arc-entry']);
  assert.deepEqual(run({ store, referrer: 'https://other.example/' }), ['arc-entry']);
  assert.deepEqual(run({ store, type: null }), []);
  assert.deepEqual(run({ type: null }), ['arc-entry']);
  for (const options of [
    { preference: 'off' },
    { media: true },
    { blocked: true },
    { preferenceBlocked: true },
    { type: 'back_forward' },
    { type: 'prerender' },
    { prerendering: true },
    { referrer: project },
    { href: project + 'flights/', siteRoot: '../', referrer: project },
    { href: project + 'flights/', siteRoot: '../', referrer: project + 'account/' },
  ]) {
    const seen = options.store ?? new Map();
    assert.deepEqual(run({ ...options, store: seen }), []);
    assert.equal(seen.has('dk-aviation-arc'), false, 'suppressed starts do not consume entry key');
  }
  const approvedIcons = {
    'favicon.svg': '8b2eae79ceda67e6d591f35ac89f8f705c000cfcd778b48dc7db51459b84eff0',
    'icon-192.png': '13351094acc348bc0f148b937f646dccd5a7db979377daddba79360dd7e7bf27',
    'icon-512.png': '788811cd6649458cecbe87d57683aa1ef394096bbf5a5db5ca764bcb59b28e80',
    'apple-touch-icon.png': '312a3ee56d8c0d3317b18cae8e848f805c0519fa1ee227178f01ed15a73c26f7',
  };
  assert.equal(digest(readFileSync('favicon.svg')), approvedIcons['favicon.svg']);
  const png = {
    'assets/icons/icon-192.png': 192,
    'assets/icons/icon-512.png': 512,
    'assets/icons/apple-touch-icon.png': 180,
  };
  for (const [path, size] of Object.entries(png)) {
    const data = readFileSync(path);
    assert.equal(digest(data), approvedIcons[path.split('/').at(-1)]);
    assert.equal(data.readUInt32BE(16), size);
    assert.equal(data.readUInt32BE(20), size);
  }
  const { passSvg, passFacts } = await import('../src/booking/boarding-pass.js');
  for (const layout of ['wide', 'tall'])
    for (const language of ['ru', 'en', 'it']) {
      const facts = passFacts(
        {
          departure: 'EGLL',
          arrival: 'LIRN',
          passenger: 'Synthetic',
          reference: '2a9f04cd-2222-4222-8222-222222222222',
          aircraft: 'A320',
          seat: '12A',
          cabin: 'economy',
          callsign: 'TEST1',
          confirmedAt: 1700000000000,
        },
        language,
      );
      const svg = passSvg(facts, { layout, outline: true });
      assert.match(svg, /class="pass-brand"/);
      for (const path of arcPaths) assert.ok(svg.includes(`d="${path}"`));
      assert.doesNotMatch(svg, /arc-trajectory|arc-highlight|<image/);
    }
  const { letter } = await import('../telegram-notifier/email.js');
  const mail = letter(
    'purchase',
    JSON.stringify({
      summary: true,
      sold: 0,
      departure: 'LIRN',
      arrival: 'EGLL',
      departsAt: 1700000000000,
    }),
    'en',
  );
  assert.match(mail.htmlContent, /assets\/icons\/icon-192\.png" width="32" height="32" alt=""/);
  assert.match(mail.htmlContent, />DENIS AVIATION<\/td>/);
  console.log(
    'PASS: exact approved ARC paths, static all-page header, direct/reload and nonrewinding late entry, internal/history static, reduced/disabled motion, icons and pass/email brand',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
