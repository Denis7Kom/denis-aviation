const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
class Node {
  constructor(tag) {
    this.tag = tag;
    this.dataset = {};
    this.attributes = {};
    this.children = [];
  }
  append(...children) {
    this.children.push(...children);
  }
  setAttribute(name, value) {
    this.attributes[name] = value;
  }
}
(async () => {
  global.document = { createElement: (tag) => new Node(tag) };
  const { clubRow } = await import('../src/admin/club-row.js');
  const item = {
    nickname: 'Fixture Very Long Passenger Name',
    tier: 'Legend',
    durationMs: 18000000,
  };
  const actions = new Node('div');
  const toggle = new Node('button');
  const adjust = new Node('button');
  actions.append(toggle, adjust);
  for (const [lang, words, hidden] of [
    ['ru', ['Место', 'Уровень', 'Часы'], 'скрыт'],
    ['en', ['Place', 'Tier', 'Hours'], 'hidden'],
    ['it', ['Posizione', 'Livello', 'Ore'], 'nascosto'],
  ]) {
    const row = clubRow(item, 7, hidden, actions, lang);
    assert.equal(row.attributes.role, 'row');
    assert.deepEqual(
      row.children.map((cell) => cell.dataset.clubField),
      ['place', 'name', 'tier', 'hours', 'actions'],
    );
    assert.ok(row.children.every((cell) => cell.attributes.role === 'cell'));
    assert.deepEqual(
      [0, 2, 3].map((i) => row.children[i].children[0].textContent),
      words,
    );
    assert.ok(
      [0, 2, 3].every((i) => row.children[i].children[0].attributes['aria-hidden'] === 'true'),
    );
    assert.deepEqual(
      row.children.map((cell) => cell.children.at(-1)),
      ['7', item.nickname, item.tier, '5', actions],
    );
    assert.equal(row.children.at(-1).children[0].children[1], adjust);
    const hiddenRow = clubRow({ ...item, hidden: true }, 7, hidden, actions, lang);
    assert.equal(hiddenRow.dataset.hiddenMember, 'true');
    assert.equal(hiddenRow.children[0].children.at(-1), hidden);
  }
  const html = readFileSync('src/pages/admin.html', 'utf8');
  assert.match(html, /class="admin-table club-members" role="table"/);
  assert.match(html, /<tbody role="rowgroup" data-admin-club-rows>/);
  const css = readFileSync('admin.css', 'utf8');
  assert.match(css, /\.club-mobile-label \{ display: none; \}/);
  assert.match(
    css,
    /grid-template-areas: 'name name name' 'place tier hours' 'actions actions actions'/,
  );
  console.log(
    'PASS: accessible SkyClub row, unchanged name/tier/hours/place/action nodes, three localized mobile labels and hidden marker',
  );
})();
