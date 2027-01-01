const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// DA-FR-142 / TCS-NAV-03 (#183): the podium marks the passenger's current tier.
const source = fs.readFileSync('account-page.js', 'utf8');
const start = source.indexOf('function markCurrentTier(tier) {');
assert(start >= 0, 'account bundle has markCurrentTier');
const end = source.indexOf('\n  }\n', start) + 4;
const script = source.slice(start, end) + '\nglobalThis.__hooks = { markCurrentTier };';

const step = (name) => ({
  attributes: {},
  querySelector: () => ({ textContent: ` ${name} ` }),
  setAttribute(key, value) {
    this.attributes[key] = value;
  },
  removeAttribute(key) {
    delete this.attributes[key];
  },
});
const steps = ['Explorer', 'Bronze', 'Silver'].map(step);
const context = vm.createContext({ document: { querySelectorAll: () => steps } });
vm.runInContext(script, context);

context.__hooks.markCurrentTier('Bronze');
assert.deepEqual(
  steps.map((item) => item.attributes['aria-current']),
  [undefined, 'step', undefined],
  'only the current tier is marked',
);
context.__hooks.markCurrentTier(null);
assert.ok(
  steps.every((item) => !item.attributes['aria-current']),
  'signed out clears the mark',
);

// The public podium and the authenticated legacy fallback use the correct contract in every locale.
(async () => {
  const { skyclubStatuses } = await import('../src/data/skyclub-economy.js');
  const { skyclubWords } = await import('../src/data/skyclub-words.js');
  const { tiers } = await import('../booking-service/loyalty.js');
  const html = fs.readFileSync('src/pages/skyclub.html', 'utf8');
  const podium = [
    ...html.matchAll(/<b>([^<]+)<\/b>\s*<span data-legacy-points="(\d+)">([^<]+)<\/span>/g),
  ];
  const rows = podium.map(([, title, points, range]) => {
    const name = { textContent: title };
    const label = { textContent: range, dataset: { legacyPoints: points } };
    return { name, label, querySelector: (selector) => (selector === 'b' ? name : label) };
  });
  assert.equal(rows.length, skyclubStatuses.length);
  const ranges = skyclubStatuses.map(({ firstLevel, discountPercent }, index) => {
    const end = skyclubStatuses[index + 1]?.firstLevel;
    return 'LVL ' + firstLevel + (end ? '–' + (end - 1) : '+') + ' · ' + discountPercent + '%';
  });
  assert.deepEqual(
    rows.map((row) => row.name.textContent),
    skyclubStatuses.map((s) => s.status),
  );
  assert.deepEqual(
    rows.map((row) => row.label.textContent),
    ranges,
  );
  assert.deepEqual(
    rows.map((row) => Number(row.label.dataset.legacyPoints)),
    tiers.map(([, h]) => h * 100),
  );
  const note = { textContent: '' };
  const line = { hidden: true, textContent: '' };
  const block = {
    querySelector: (selector) => (selector === '.club-note' ? note : line),
    querySelectorAll: () => rows,
  };
  let locale = 'ru';
  const ctx = vm.createContext({
    document: { querySelector: () => block },
    language: () => locale,
    skyclubStatuses,
    skyclubWords,
  });
  const body = source.slice(
    source.indexOf('function renderClub(wallet, legacy = false)'),
    source.indexOf('var rankingSetting = root.querySelector('),
  );
  vm.runInContext(body + '\nglobalThis.render = renderClub;', ctx);
  for (locale of ['ru', 'en', 'it']) {
    assert.ok(
      html.replace(/\s+/g, ' ').includes(skyclubWords[locale].points),
      'public description uses current formula',
    );
    ctx.render({ status: 'Legend', level: 31, discountPercent: 30 });
    assert.equal(note.textContent, skyclubWords[locale].points);
    assert.ok(line.textContent.includes('Legend · LVL 31'));
    ctx.render(null, true);
    assert.deepEqual(
      rows.map((row) => row.name.textContent),
      tiers.map(([name]) => name),
    );
    assert.match(note.textContent, /100 SkyClub Points/);
    ctx.render(null);
    assert.deepEqual(
      rows.map((row) => row.label.textContent),
      ranges,
    );
    assert.equal(rows.at(-1).name.textContent, 'Legend');
    assert.equal(note.textContent, skyclubWords[locale].points);
  }
  for (const path of ['home', 'booking-article', 'ticket-help']) {
    const copy = fs.readFileSync('src/pages/' + path + '.html', 'utf8');
    assert.doesNotMatch(
      copy,
      /SkyClub Points|from Explorer to Elite|da Explorer a Elite|от Explorer до Elite/,
    );
    assert.ok(copy.includes('SkyMiles') && copy.includes('SkyClub 2.0'));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
