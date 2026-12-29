// DA-FR-277, 278 / TCS-CONTROL-01, TCS-FLOW-01 (#391): controls told apart, smooth movement that can be stopped.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

(async () => {
  const { figure } = await import('../src/motion/arrive.ts');
  assert.equal(figure('329,8k', 0.5), '164,9k');
  assert.equal(figure('329.8k', 0), '0.0k');
  assert.equal(figure('246', 0.25), '62');

  const page = readFileSync('game/index.html', 'utf8');
  const block = page.slice(
    page.indexOf('class="atc-links"'),
    page.indexOf('class="atc-source-note"'),
  );
  const count = (needle) => block.split(needle).length - 1;
  assert.equal(count('class="atc-go"'), 1, 'one main action');
  assert.equal(count('class="atc-plan"'), 1, 'one second action');
  assert.equal(count('class="atc-link-tile"'), 3, 'links have a tile');
  assert.doesNotMatch(block, /class="button/, 'no control looks like another one');
  for (const words of ['PDF на русском', 'PDF на английском'])
    assert.ok(block.includes(words), `the guide says its language: ${words}`);

  const css = readFileSync('style.css', 'utf8');
  assert.match(css, /html:not\(\.motion-off\) \.comes \{/, 'rows stand still without animation');
  assert.match(css, /html:not\(\.motion-off\) main details::details-content/);
  console.log('PASS: controls of the controller and smooth movement');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
