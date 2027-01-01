const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

(async () => {
  const { skyclubWords } = await import('../src/data/skyclub-words.js');
  const source = fs.readFileSync('account-page.js', 'utf8');
  const html = fs.readFileSync('account/index.html', 'utf8');
  const profile = html.indexOf('id="profile"');
  const setting = html.indexOf('id="skyclub-ranking"');
  assert(profile >= 0 && setting > profile, 'ranking setting is inside profile settings');
  const section = html.slice(setting, html.indexOf('</section>', setting));
  for (const attr of [
    'data-skyclub-ranking-setting',
    'hidden',
    'role="switch"',
    'aria-checked="false"',
    'disabled',
    'aria-labelledby="skyclub-ranking-label"',
    'aria-describedby="skyclub-ranking-description"',
  ])
    assert.ok(section.includes(attr), attr);
  for (const words of Object.values(skyclubWords))
    assert.ok(section.replace(/\s+/g, ' ').includes(words.join), 'all three languages');
  const wallet = source.slice(
    source.indexOf('function renderWallet(wallet)'),
    source.indexOf('function render(data)'),
  );
  assert.doesNotMatch(
    wallet,
    /checkbox|skyclub-ranking|words\.join/,
    'no rating control in progress',
  );
  const view = { hidden: true };
  const button = {
    disabled: true,
    value: 'false',
    setAttribute(key, value) {
      assert.equal(key, 'aria-checked');
      this.value = value;
    },
    addEventListener(event, callback) {
      this.click = callback;
    },
  };
  const message = { textContent: '' };
  view.querySelector = (selector) => (selector === 'button' ? button : message);
  const requests = [];
  let resolve, reject;
  let locale = 'ru';
  const context = vm.createContext({
    root: { querySelector: () => view },
    skyclubWords,
    language: () => locale,
    generation: 1,
    lastData: null,
    api: (path, payload) => {
      requests.push([path, payload.enabled]);
      return new Promise((ok, fail) => {
        resolve = ok;
        reject = fail;
      });
    },
  });
  const start = source.indexOf('var rankingSetting = root.querySelector(');
  const end = source.indexOf('function renderWallet(wallet)', start);
  assert(start >= 0 && end > start);
  vm.runInContext(
    source.slice(start, end) +
      '\nglobalThis.draw = renderRanking; globalThis.reset = () => { rankingRequest = null; rankingFailure = false; renderRanking(); };',
    context,
  );
  context.draw();
  assert.equal(view.hidden, true);
  context.lastData = { skyclub: {}, skyclubRanking: false };
  context.draw(false);
  assert.equal(view.hidden, false);
  assert.equal(button.value, 'false');
  const pending = button.click();
  assert.equal(button.disabled, true);
  await button.click();
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0], ['/account/skyclub-ranking', true]);
  resolve({ enabled: true });
  await pending;
  assert.equal(button.value, 'true');
  assert.equal(context.lastData.skyclubRanking, true);
  const failed = button.click();
  locale = 'it';
  reject(new Error('unavailable'));
  await failed;
  assert.equal(button.value, 'true');
  assert.equal(button.disabled, false);
  assert.equal(message.textContent, skyclubWords.it.failed);
  const stale = button.click();
  context.generation++;
  context.lastData = null;
  context.reset();
  resolve({ enabled: false });
  await stale;
  assert.equal(view.hidden, true);
  assert.equal(button.disabled, true);
  assert.equal(message.textContent, '');
  const stalePage = vm.createContext({ root: { querySelector: () => null } });
  vm.runInContext(source.slice(start, end) + '\nrenderRanking();', stalePage);
  console.log('PASS: SkyClub ranking setting is separate, accessible, translated and session-safe');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
