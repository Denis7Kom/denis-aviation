const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const read = (file) => fs.readFileSync(file, 'utf8');
const cells = (line) =>
  line
    .split(/(?<!\\)\|/)
    .slice(1, -1)
    .map((cell) => cell.trim());
const rad = read('docs/RAD.md').split('\n');
const ids = new Map();
for (const [start, end, width] of [
  ['## Existing functional requirements', '## Future functional requirements', 6],
  ['## Future functional requirements', '### 3.2 Nonfunctional requirements', 5],
  ['### 3.2 Nonfunctional requirements', '### 3.3 Phase visibility and loyalty business rules', 2],
]) {
  const first = rad.indexOf(start),
    last = rad.indexOf(end);
  assert.ok(first >= 0 && last > first, start);
  for (const line of rad.slice(first, last)) {
    if (!/^\|\s*DA-(FR|NFR)-/.test(line)) continue;
    const row = cells(line);
    assert.equal(row.length, width, row[0] + ': malformed requirement row');
    assert.ok(!ids.has(row[0]), row[0] + ': duplicate ID');
    if (width > 2) assert.match(row[2], /^(I|P|F|U)$/, row[0] + ': invalid status');
    ids.set(row[0], width > 2 ? row[2] : '—');
  }
}
assert.ok(ids.size >= 306, 'requirement inventory unexpectedly shrank');
const inventory = read('docs/IMPLEMENTATION_INVENTORY.md').split('\n');
const seen = new Set();
for (const line of inventory) {
  if (!/^\|\s*DA-(FR|NFR)-/.test(line)) continue;
  const row = cells(line);
  assert.equal(row.length, 6, row[0] + ': malformed evidence row');
  assert.ok(!seen.has(row[0]), row[0] + ': duplicate evidence');
  assert.ok(ids.has(row[0]), row[0] + ': unknown requirement');
  assert.equal(row[1], ids.get(row[0]), row[0] + ': mismatched status');
  seen.add(row[0]);
  for (const field of row.slice(2, 4)) {
    if (field === '—') continue;
    for (const path of field.split('; '))
      assert.ok(fs.existsSync(path), row[0] + ': missing evidence ' + path);
  }
}
assert.deepEqual([...seen].sort(), [...ids.keys()].sort(), 'RAD/evidence coverage differs');
const documented = new Set(
  inventory.flatMap((line) => {
    const match = /^\|\s*`([^\x60]+\.md)`\s*\|/.exec(line);
    return match ? [match[1]] : [];
  }),
);
for (const file of execFileSync('git', ['ls-files', '*.md'], { encoding: 'utf8' })
  .trim()
  .split('\n'))
  assert.ok(documented.has(file), 'Markdown inventory missing ' + file);
for (const file of documented)
  assert.ok(fs.existsSync(file), 'Missing inventoried document ' + file);
const baseline = read('docs/CURRENT_BASELINE.md');
for (const match of baseline.matchAll(/\]\((\.\.\/[^)#]+)\)/g))
  assert.ok(fs.existsSync('docs/' + match[1]), 'Missing baseline path ' + match[1]);
console.log(
  'PASS: documentation requirements, traceability, evidence paths and Markdown inventory',
);
