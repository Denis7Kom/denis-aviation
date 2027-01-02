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
  assert.doesNotMatch(css, /(?:\.reveal\b|\.comes\b|@keyframes comes|::details-content)/);
  const shell = readFileSync('page-shell.js', 'utf8');
  assert.doesNotMatch(shell, /\.reveal|reveal\.observe|reveal\.unobserve/);
  assert.match(shell, /scenes\.observe\(node\)/, 'scene visibility still limits expensive motion');
  // Ordinary lists do not install observers while the distinct log figures keep their animation.
  const { arrivals } = await import('../src/motion/arrive.ts');
  let observerCount = 0;
  const metrics = [{}];
  const observed = [];
  global.window = { IntersectionObserver: true };
  global.IntersectionObserver = class {
    constructor() {
      observerCount++;
    }
    observe(node) {
      observed.push(node);
    }
  };
  global.document = {
    querySelectorAll(selector) {
      assert.equal(selector, '.log-metric strong');
      return [];
    },
  };
  arrivals();
  assert.equal(observerCount, 0, 'non-log pages create no arrivals observer');
  document.querySelectorAll = () => metrics;
  arrivals();
  assert.equal(observerCount, 1);
  assert.deepEqual(observed, metrics);
  const help = readFileSync('src/pages/ticket-help.html', 'utf8').replace(/\s+/g, ' ');
  for (const phrase of [
    'без оплаты реальными деньгами',
    'no real money charged',
    'senza denaro reale',
  ])
    assert.ok(help.includes(phrase), 'virtual-flight payment clarification stays');
  const request = readFileSync('src/pages/requests.html', 'utf8').replace(/\s+/g, ' ');
  for (const phrase of [
    'Для отправки и ответа нужен аккаунт Google.',
    'Google is needed to submit and see the reply.',
    'Serve Google per inviare e leggere la risposta.',
  ])
    assert.ok(request.includes(phrase), 'sign-in requirement stays');
  assert.match(request, /Политикой конфиденциальности и уведомлений/);
  console.log(
    'PASS: controls, static generic blocks/lists/disclosures and retained log/scene motion',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
