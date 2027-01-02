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
  const run = ({
    store = new Map(),
    preference = null,
    media = false,
    blocked = false,
    late = false,
  } = {}) => {
    const classes = new Set();
    vm.runInNewContext(gate, {
      motion: preference !== 'off',
      light: store.get('dk-aviation-light') === 'on',
      sessionStorage: {
        getItem: (key) => {
          if (blocked) throw Error();
          return store.get(key);
        },
        setItem: (key, v) => store.set(key, v),
      },
      matchMedia: () => ({ matches: media }),
      performance: { getEntriesByName: () => (late ? [{ startTime: 1 }] : []), now: () => 200 },
      root: { classList: { add: (key) => classes.add(key) } },
    });
    return classes.has('arc-entry');
  };
  const store = new Map();
  assert.equal(run({ store }), true);
  assert.equal(run({ store }), false);
  for (const options of [
    { preference: 'off' },
    { media: true },
    { blocked: true },
    { late: true },
    { store: new Map([['dk-aviation-light', 'on']]) },
  ])
    assert.equal(run(options), false);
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
    'PASS: exact approved ARC paths, static all-page header, one entry per session, reduced/disabled motion, icons and pass/email brand',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
