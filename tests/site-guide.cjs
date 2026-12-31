const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

// DA-FR-257, 258 / TCS-GUIDE-01: every stop of the guide has a block on its page in three
// languages, and the invitation stays hidden 90 days after reading and 14 days after closing.
const source = readFileSync('site-guide.js', 'utf8');
const part = source.slice(source.indexOf('const stops = ['), source.indexOf('  const $ ='));
const stops = vm.runInNewContext(`${part}; stops`, { innerWidth: 1440 });
assert.equal(stops.length, 6);
for (const { path, target, ru, en, it } of stops) {
  const page = readFileSync(path + 'index.html', 'utf8');
  const main = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
  // The last selector is the one that works before the data come.
  const [name] = target.at(-1).match(/[#.][\w-]+/);
  const found = name.startsWith('#')
    ? main.includes(`id="${name.slice(1)}"`)
    : new RegExp(`class="[^"]*\\b${name.slice(1)}\\b`).test(main);
  assert.ok(found, `${path}: ${name}`);
  for (const words of [ru, en, it]) assert.equal(words.length, 3);
  assert.ok(page.includes('id="site-guide"') && page.includes('site-guide.js'), path);
}
assert.match(source, /const QUIET = \{ read: 90, closed: 14 \};/);
const help = readFileSync('about/index.html', 'utf8');
assert.match(help, /<button[^>]*data-guide-start[^>]*hidden/, 'hidden until the guide is ready');
// A11Y-01/06/10: native ordered steps remain, only the numbered disc is decorative.
for (const path of ['src/pages/ticket-help.html', 'flights/index.html']) {
  const page = readFileSync(path, 'utf8');
  const help = page.match(/<article class="help-ticket">([\s\S]*?)<\/article>/)?.[1];
  assert(help, path);
  const items = [...help.matchAll(/<li>([\s\S]*?)<\/li>/g)];
  assert.equal(items.length, 3, path);
  assert.match(help, /<ol>/);
  for (const [, item] of items) {
    assert.match(item, /<span class="help-step-number" aria-hidden="true"><\/span>/);
    assert.match(item, /<b[^>]*data-en="[^"]+"[^>]*data-it="[^"]+"/);
    assert.match(item, /<span[^>]*data-en="[^"]+"[^>]*data-it="[^"]+"/);
    assert.equal((item.match(/aria-hidden="true"/g) || []).length, 1);
  }
}
const css = readFileSync('style.css', 'utf8');
assert.doesNotMatch(css, /\.help-ticket li::before\s*\{/);
assert.match(
  css,
  /\.help-ticket li > \.help-step-number::before\s*\{[^}]*content: counter\(help\)/,
);
console.log('PASS: six stops of the guide over real blocks, a quiet time after reading');
