const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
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
let directTestEvidence = 0;
for (const line of inventory) {
  if (!/^\|\s*DA-(FR|NFR)-/.test(line)) continue;
  const row = cells(line);
  assert.equal(row.length, 6, row[0] + ': malformed evidence row');
  assert.ok(!seen.has(row[0]), row[0] + ': duplicate evidence');
  assert.ok(ids.has(row[0]), row[0] + ': unknown requirement');
  assert.equal(row[1], ids.get(row[0]), row[0] + ': mismatched status');
  seen.add(row[0]);
  if (row[3] !== '—') directTestEvidence++;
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
const markdown = execFileSync('git', ['ls-files', '*.md'], { encoding: 'utf8' }).trim().split('\n');
for (const file of markdown) assert.ok(documented.has(file), 'Markdown inventory missing ' + file);
for (const file of documented)
  assert.ok(fs.existsSync(file), 'Missing inventoried document ' + file);

// Check simple inline local Markdown links and images. Anchors, externally hosted URLs,
// reference-style links and fenced examples are outside this filesystem-only check.
function localLinks(source) {
  const links = [];
  let fence = '';
  for (const line of source.split('\n')) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length) fence = '';
      continue;
    }
    if (fence) continue;
    for (const match of line.matchAll(
      /!?\[[^\]\n]+\]\((<[^>]+>|[^\s()]+)(?:\s+["'][^"']*["'])?\)/g,
    )) {
      const target = match[1].replace(/^<|>$/g, '').split(/[?#]/)[0];
      if (!target || /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(target)) continue;
      links.push(decodeURIComponent(target));
    }
  }
  return links;
}
assert.deepEqual(
  localLinks(
    '[doc](guide.md#topic) [external](https://example.com) ![pic](<some image.png>) [anchor](#top)\n```md\n[fake](missing.md)\n```',
  ),
  ['guide.md', 'some image.png'],
);
let localLinkCount = 0;
for (const file of markdown) {
  for (const target of localLinks(read(file))) {
    localLinkCount++;
    assert.ok(
      fs.existsSync(path.resolve(path.dirname(file), target)),
      file + ': missing local link ' + target,
    );
  }
}
console.log(
  `Inventory: ${ids.size} requirements; ${directTestEvidence} with direct test evidence paths; ${ids.size - directTestEvidence} without; ${localLinkCount} local links. Evidence paths are not acceptance results.`,
);
console.log(
  'PASS: documentation requirements, traceability, evidence paths and Markdown inventory',
);
