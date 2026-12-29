const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');

// TCS-CMD-01 to 03: search over the site.
(async () => {
  const { buildEntries } = await import('../src/palette/entries.ts');
  const { search } = await import('../src/palette/search.ts');
  const { publicPageFiles, requestPath } = await import('../src/pages/routes.mjs');
  const first = (query, lang = 'ru') => search(buildEntries(lang, true), query)[0];

  for (const [query, lang, id] of [
    ['журнал', 'ru', 'page-destinations/#logbook'],
    ['Flight log', 'en', 'page-destinations/#logbook'],
    ['diario', 'it', 'page-destinations/#logbook'],
    ['купить билет', 'ru', 'page-flights/#sim-reservations'],
    ['самолеты', 'ru', 'page-fleet/'],
    ['lirf', 'ru', 'airport-LIRF'],
    ['FCO', 'en', 'airport-LIRF'],
    ['777', 'it', 'aircraft-B77W'],
    ['english', 'ru', 'lang-en'],
  ])
    assert.equal(first(query, lang)?.id, id, `${lang}: ${query}`);
  for (const query of ['кебл', 'rt,k', 'kefl'])
    assert.equal(first(query).id, 'flight-0', `the flight to Keflavík by «${query}»`);
  assert.equal(first('zzz'), undefined);
  assert.equal(first('').id, 'page-./', 'the main pages come before a query');

  const files = new Set([...publicPageFiles, requestPath]);
  for (const lang of ['ru', 'en', 'it']) {
    const entries = buildEntries(lang, false);
    assert.equal(new Set(entries.map(({ id }) => id)).size, entries.length, 'ids are unique');
    for (const { id, title, path, setting } of entries) {
      assert(title && !title.includes('undefined'), `${lang}: ${id} has a title`);
      if (setting) continue;
      const url = new URL(path, 'https://example.test/site/');
      let file = url.pathname.slice('/site/'.length);
      if (!file || file.endsWith('/')) file += 'index.html';
      assert(files.has(file) && existsSync(file), `${id}: ${file}`);
      if (url.hash)
        assert(readFileSync(file, 'utf8').includes(`id="${url.hash.slice(1)}"`), id + ': anchor');
    }
  }
  const motion = (on) => buildEntries('en', on).find(({ id }) => id === 'motion');
  assert.deepEqual(motion(true).setting, { motion: false });
  assert.equal(motion(false).title, 'Enable animations');

  // Nothing of the search is read with the page; every page has its button.
  for (const file of files) {
    const html = readFileSync(file, 'utf8');
    assert(html.includes('id="search-open"'), file + ': button of the search');
    assert(!html.includes('palette.js'), file + ': the search is read on demand');
  }
  assert.match(readFileSync('page-shell.js', 'utf8'), /event\.code !== 'KeyK'/);
  console.log('PASS: search over the site in three languages, two layouts, addresses and settings');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
