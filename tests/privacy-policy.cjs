const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');

// DA-FR-133 / DA-FR-134 / TCS-NOT-04: every sign-in screen links to the policy page and the page
// carries the same section headings and version as docs/PRIVACY_POLICY.md.
const doc = readFileSync('docs/PRIVACY_POLICY.md', 'utf8');
// #204: the policy has its own page; no other page or menu holds its text.
assert.ok(existsSync('privacy/index.html'), 'privacy/index.html exists');
const page = readFileSync('privacy/index.html', 'utf8');
assert.ok(!page.includes('http-equiv="refresh"') && page.includes('id="privacy"'));
assert.ok(!readFileSync('about/index.html', 'utf8').includes('id="privacy"'));
const menu = page.match(/<nav id="navigation"[\s\S]*?<\/nav>/)[0];
assert.ok(!menu.includes('privacy/'), 'the policy is not a menu item');
const headings = [...doc.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
assert.ok(headings.length >= 9, 'the policy has its sections');
for (const heading of headings)
  assert.ok(page.includes(`<h3>${heading}</h3>`), `page has «${heading}»`);
const version = /Версия (\d+\.\d+)/.exec(doc)[1];
assert.ok(page.includes(`Версия ${version}`), 'page shows the policy version');
for (const [file, href] of [
  ['tickets/index.html', '../privacy/'],
  ['index.html', './privacy/'],
  ['account/index.html', '../privacy/'],
  ['requests.html', './privacy/'],
]) {
  const html = readFileSync(file, 'utf8');
  assert.ok(html.includes(`href="${href}"`), `${file}: link to the policy page`);
  assert.ok(!html.includes('{{root}}'), `${file}: no unresolved placeholder`);
}
// The sentence is for people without an account: every screen hides it after sign-in.
assert.match(
  readFileSync('account/index.html', 'utf8'),
  /class="consent-note"\s+data-account-guest/,
  'account hides the sentence with the other guest hints',
);
assert.ok(readFileSync('requests.js', 'utf8').includes("$('#consent-note').hidden = !!u"));
assert.ok(readFileSync('src/booking/main.js', 'utf8').includes('consent.hidden = login.hidden'));
console.log('PASS: consent sentence links to the policy page; page matches the policy document');
