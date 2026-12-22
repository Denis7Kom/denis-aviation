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
// #261: the English text has the same version, sections and rows of data, word for word on the page.
const english = readFileSync('docs/PRIVACY_POLICY_EN.md', 'utf8');
assert.equal(/Version (\d+\.\d+)/.exec(english)[1], version, 'both texts have one version');
const count = (text, pattern) => text.match(pattern).length;
for (const pattern of [/^## /gm, /^\| /gm, /^- /gm])
  assert.equal(count(english, pattern), count(doc, pattern), `same number of ${pattern}`);
const words = (text) => text.replace(/\s+/g, '');
// Only the text between the tags is compared.
const shown = words(
  [...page.slice(page.indexOf('class="policy-text" lang="en"')).matchAll(/>([^<]+)/g)]
    .map(([, text]) => text)
    .join(''),
);
for (const line of english.split('\n').filter((text) => text && !text.startsWith('This is the')))
  for (const part of line.split('|').map((cell) => cell.replace(/^(#+|-) /, '').trim()))
    if (part && !/^-+$/.test(part) && part !== 'Privacy and notification policy')
      assert.ok(shown.includes(words(part.replaceAll('`', ''))), `English page has «${part}»`);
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
