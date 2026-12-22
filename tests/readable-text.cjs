const assert = require('node:assert/strict');
const fs = require('node:fs');

// DA-FR-174 / TCS-NAV-04 (#256): no text below 10 px, tall disclosure rows, a table for the keyboard.
for (const file of ['style.css', 'site-guide.css', 'requests.css', 'aviation-resources.css']) {
  const css = fs.readFileSync(file, 'utf8');
  for (const [text, size] of css.matchAll(/font(?:-size)?:[^;{}]*?(?<![\w.-])(\d+(?:\.\d+)?)px/g))
    assert.ok(Number(size) === 0 || Number(size) >= 10, `${file}: ${text}`);
}
const style = fs.readFileSync('style.css', 'utf8');
for (const selector of ['.example-flights summary', '.booking-email summary']) {
  const start = style.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `${selector} rule exists`);
  assert.match(style.slice(start, style.indexOf('}', start)), /min-height: 44px/);
}
assert.match(fs.readFileSync('privacy/index.html', 'utf8'), /class="policy-table"\s+tabindex="0"/);

for (const file of fs.readdirSync('src/pages').filter((name) => name.endsWith('.html')))
  for (const [text] of fs
    .readFileSync(`src/pages/${file}`, 'utf8')
    .matchAll(/data-(?:aria-)?(?:en|it)="[^"]*"/g))
    assert.doesNotMatch(text, /[А-Яа-яЁё]/, `${file}: ${text}`);
