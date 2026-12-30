const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

// TCS-NOT-23 (#456): the row «Telegram» of the cabinet waits for the bot and tells the truth.
const source = readFileSync('src/account/telegram.js', 'utf8')
  .replace(/^import .*$/m, '')
  .replaceAll('export ', '');

function open() {
  const element = () => ({
    dataset: {},
    attributes: {},
    listeners: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    addEventListener(name, listener) {
      this.listeners[name] = listener;
    },
  });
  const nodes = {
    '[data-channel-state]': element(),
    '[data-channel-hint]': element(),
    button: element(),
    '[data-telegram-open]': element(),
  };
  const state = {
    linked: false,
    down: false,
    now: 0,
    timer: null,
    user: { uid: 'anna' },
    lang: 'ru',
  };
  const calls = [];
  const document = Object.assign(element(), { hidden: false });
  const context = vm.createContext({
    document,
    Date: { now: () => state.now },
    setTimeout: (work, delay) => ((state.timer = { work, delay }), 1),
    clearTimeout: () => (state.timer = null),
    notifier: async (user, path, data) => {
      calls.push([user.uid, path, { ...data }]);
      if (state.down) throw new Error('notifier');
      if (data.action === 'unlink') state.linked = false;
      if (data.action === 'code') return { linked: false, url: 'https://t.me/bot?start=code' };
      return { linked: state.linked };
    },
  });
  vm.runInContext(source + '\nglobalThis.connect = telegramChannel;', context);
  const row = context.connect(
    { querySelector: (selector) => nodes[selector] },
    { language: () => state.lang, user: () => state.user },
  );
  const settle = () => new Promise((resolve) => setTimeout(resolve, 2));
  return {
    ...{ state, calls, row },
    link: nodes['[data-telegram-open]'],
    text: () => nodes['[data-channel-state]'].textContent,
    hint: () => !nodes['[data-channel-hint]'].hidden,
    on: () => nodes.button.attributes['aria-checked'],
    refresh: async () => (row.refresh(), await settle()),
    press: async () => (nodes.button.listeners.click(), await settle()),
    tick: async (ms = 3000) => {
      state.now += ms;
      state.timer?.work();
      await settle();
    },
    back: async () => (document.listeners.visibilitychange(), await settle()),
  };
}

(async () => {
  const page = open();
  await page.refresh();
  assert.deepEqual([page.on(), page.text(), page.link.hidden], ['false', '', true]);
  assert.equal(page.hint(), true, 'the hint is for those who are not connected');
  assert.equal(page.state.timer, null, 'nothing is asked while nobody waits');
  await page.press();
  assert.deepEqual(page.calls.at(-1), [
    'anna',
    '/telegram/link',
    { action: 'code', language: 'ru' },
  ]);
  assert.deepEqual([page.link.hidden, page.link.href], [false, 'https://t.me/bot?start=code']);
  assert.match(page.text(), /Start/);

  // The network is gone for a moment, meanwhile the passenger presses Start.
  page.state.down = true;
  await page.tick();
  assert.match(page.text(), /Нет связи/);
  assert.equal(page.link.hidden, false);
  page.state.down = false;
  page.state.linked = true;
  await page.tick();
  assert.deepEqual([page.on(), page.link.hidden], ['true', true]);
  assert.deepEqual([page.text(), page.hint()], ['Готово, Telegram подключён.', false]);
  assert.equal(page.state.timer, null);
  page.state.lang = 'it';
  page.row.draw();
  assert.equal(page.text(), 'Fatto, Telegram è collegato.');
  page.state.lang = 'en';
  page.row.draw();
  assert.equal(page.text(), 'Done, Telegram is connected.');
  await page.press();
  assert.deepEqual([page.on(), page.text(), page.hint()], ['false', '', true]);

  // The cabinet opened again says the same (#465).
  const again = open();
  again.state.linked = true;
  await again.refresh();
  assert.deepEqual(
    [again.on(), again.text(), again.hint()],
    ['true', 'Готово, Telegram подключён.', false],
  );

  // The row works although the page has not asked for the state yet.
  const early = open();
  await early.press();
  early.state.linked = true;
  await early.tick();
  assert.equal(early.on(), 'true');

  // The link expires; the phone has held the timer until the passenger is back.
  const late = open();
  await late.refresh();
  await late.press();
  late.state.now += 16 * 60 * 1000;
  await late.back();
  assert.match(late.text(), /больше не действует/);
  assert.deepEqual([late.link.hidden, late.state.timer], [true, null]);
  // The connection made in the last second still counts.
  await late.press();
  late.state.now += 16 * 60 * 1000;
  late.state.linked = true;
  await late.back();
  assert.deepEqual([late.on(), /Готово/.test(late.text())], ['true', true]);

  // A second press before Start takes the wish back; another account gets no foreign link.
  const other = open();
  await other.refresh();
  await other.press();
  await other.press();
  assert.deepEqual([other.link.hidden, other.text(), other.state.timer], [true, '', null]);
  await other.press();
  other.state.user = { uid: 'luca' };
  await other.refresh();
  assert.deepEqual([other.link.hidden, other.text()], [true, '']);
  other.state.down = true;
  await other.press();
  assert.match(other.text(), /недоступен/);
  console.log('PASS: the Telegram switch waits for the bot, survives a lost answer and expires');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
