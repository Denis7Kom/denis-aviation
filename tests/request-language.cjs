const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function boot(values, blocked = false) {
  const storage = new Map(Object.entries(values));
  const element = (dataset = {}) => ({
    dataset,
    textContent: '',
    attributes: {},
    listeners: {},
    children: [],
    value: '',
    replaceChildren(...items) {
      this.children = items;
    },
    append(...items) {
      this.children.push(...items);
    },
    addEventListener(type, handler) {
      this.listeners[type] = handler;
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
  });
  const ru = element({ lang: 'ru' }),
    en = element({ lang: 'en' }),
    it = element({ lang: 'it' });
  const translated = element({ ru: 'Заявка', en: 'Request', it: 'Richiesta' });
  const named = new Map([
    ['#form', { ...element(), elements: { timezone: element() } }],
    ['#list-title', element()],
    ['#notice', element()],
    ['#send', element()],
    ['#send-label', element()],
    ['#login', element()],
    ['#logout', element()],
    ['#switch-account', element()],
    ['#form-auth-hint', element()],
    ['#new-form', element()],
    ['#status-filter', element()],
    ['#save-draft', element()],
    ['#request-search', element()],
    ['#request-groups', element()],
    ['#group-active', element()],
    ['#group-archive', element()],
    ['#requests-more', element()],
    ['#show-new-requests', element()],
    ['#enable-browser-alerts', element()],
    ['#browser-alert-status', element()],
    ['#admin-alert-count', element()],
    ['#admin-alert-preview', element()],
    ['#admin-alert-details', element()],
    ['#admin-cancellation-alert', element()],
    ['#enable-visitor-alerts', element()],
    ['#visitor-alert-status', element()],
    ['#time-hours', element()],
    ['#time-minutes', element()],
  ]);
  const document = {
    title: '',
    documentElement: {},
    createElement: () => element(),
    querySelector: (selector) => named.get(selector),
    querySelectorAll: (selector) =>
      selector === '[data-lang]' ? [ru, en, it] : selector === '[data-ru]' ? [translated] : [],
  };
  const localStorage = {
    getItem: (key) => {
      if (blocked) throw Error('storage blocked');
      return storage.get(key) || null;
    },
    setItem: (key, value) => {
      if (blocked) throw Error('storage blocked');
      storage.set(key, value);
    },
  };
  const context = vm.createContext({ document, localStorage, Intl });
  const source = fs.readFileSync('requests.js', 'utf8').split('async function start()')[0];
  vm.runInContext(source, context);
  return { document, storage, ru, en, it, translated, context, named };
}

const test = boot({ 'dk-aviation-lang': 'en', 'requests-language': 'ru' });
assert.equal(test.document.documentElement.lang, 'en');
assert.equal(test.en.attributes['aria-pressed'], 'true');
assert.equal(test.ru.attributes['aria-pressed'], 'false');
assert.equal(test.translated.textContent, 'Request');
const timezone = test.named.get('#form').elements.timezone;
const selectedZone = timezone.value;
assert(selectedZone, 'Device time zone is selected');
const zoneLabel = timezone.children[0].textContent;
assert.match(zoneLabel, /^UTC[+-]\d+(?::\d{2})? · /);
assert.equal(zoneLabel.split(' · ')[1], selectedZone);
assert.equal(timezone.children[1].textContent, 'ZULU (UTC+0)');
assert.equal(selectedZone, Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
assert.deepEqual(
  timezone.children.map((option) => option.value),
  [...new Set([selectedZone, 'Zulu'])],
  'Only automatic device time and ZULU are offered',
);
vm.runInContext("notice('Сохранено', 'Saved');", test.context);
test.ru.listeners.click();
assert.equal(test.document.documentElement.lang, 'ru');
assert.equal(test.ru.attributes['aria-pressed'], 'true');
assert.equal(test.en.attributes['aria-pressed'], 'false');
assert.equal(test.translated.textContent, 'Заявка');
assert.equal(timezone.value, selectedZone, 'Switching language preserves the selected zone');
assert(timezone.children.some((option) => option.value === selectedZone));
assert.equal(test.named.get('#notice').textContent, 'Сохранено');
assert.equal(test.storage.get('dk-aviation-lang'), 'ru');
assert.equal(timezone.children[0].textContent, zoneLabel);
test.it.listeners.click();
assert.equal(test.document.documentElement.lang, 'it');
assert.equal(test.translated.textContent, 'Richiesta');
assert.equal(timezone.value, selectedZone, 'Switching to Italian preserves the selected zone');
assert.equal(test.storage.get('dk-aviation-lang'), 'it');
assert.equal(timezone.children[0].textContent, zoneLabel);
timezone.value = 'Zulu';
test.en.listeners.click();
assert.equal(timezone.value, 'Zulu', 'Switching language preserves the explicit Zulu choice');
assert.equal(boot({ 'dk-aviation-lang': 'it' }).document.documentElement.lang, 'it');
const savedUtc = boot({ 'dk-flight-request-draft-v1': JSON.stringify({ timezone: 'UTC' }) });
assert.equal(
  savedUtc.named.get('#form').elements.timezone.value,
  selectedZone === 'UTC' ? 'UTC' : 'Zulu',
  'An older explicit UTC draft keeps its meaning without adding another option',
);
const old = boot({ 'requests-language': 'en' });
assert.equal(old.document.documentElement.lang, 'en');
const restricted = boot({}, true);
restricted.en.listeners.click();
assert.equal(restricted.document.documentElement.lang, 'en');
console.log('PASS: language selection, shared preference, translated feedback and blocked storage');
