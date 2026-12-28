import { animate } from 'motion/mini';
import { language, pick, type Words } from '../data/language.ts';
import { enter } from '../motion/enter.ts';
import { buildEntries, type Entry, type Kind } from './entries.ts';
import css from './palette.css';
import { search } from './search.ts';

const TITLE: Words = ['Поиск по сайту', 'Search the site', 'Cerca nel sito'];
const FIELD: Words = [
  'Страница, рейс, аэропорт или самолёт',
  'Page, flight, airport or aircraft',
  'Pagina, volo, aeroporto o aereo',
];
const NOTHING: Words = [
  'Ничего не найдено. Попробуйте город, код аэропорта или название страницы.',
  'Nothing found. Try a city, an airport code or the name of a page.',
  'Nessun risultato. Prova con una città, il codice di un aeroporto o il nome di una pagina.',
];
const CLOSE: Words = ['Закрыть', 'Close', 'Chiudi'];
const KEYS: Words = [
  '↑ ↓ выбрать · Enter открыть · Esc закрыть',
  '↑ ↓ choose · Enter open · Esc close',
  '↑ ↓ scegli · Invio apri · Esc chiudi',
];
const KINDS: Record<Kind, Words> = {
  page: ['Страницы', 'Pages', 'Pagine'],
  flight: ['Рейсы из журнала', 'Flights of the log', 'Voli del diario'],
  airport: ['Аэропорты', 'Airports', 'Aeroporti'],
  aircraft: ['Самолёты', 'Aircraft', 'Aerei'],
  setting: ['Настройки сайта', 'Site settings', 'Impostazioni del sito'],
};

// The root of the site is where this file lies, also under a project address of GitHub Pages.
const root = new URL('.', (document.currentScript as HTMLScriptElement).src);

function element<Name extends keyof HTMLElementTagNameMap>(
  name: Name,
  attributes: Record<string, string>,
  text = '',
): HTMLElementTagNameMap[Name] {
  const node = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.textContent = text;
  return node;
}

const dialog = element('dialog', { class: 'palette' });
const field = element('input', {
  type: 'text',
  role: 'combobox',
  'aria-autocomplete': 'list',
  'aria-controls': 'palette-list',
  'aria-expanded': 'true',
  autocomplete: 'off',
  autocapitalize: 'none',
  spellcheck: 'false',
  enterkeyhint: 'go',
  maxlength: '60',
});
const close = element('button', { type: 'button', class: 'palette-close' }, '×');
const list = element('div', { id: 'palette-list', role: 'listbox' });
const mark = element('div', { class: 'palette-mark', 'aria-hidden': 'true' });
const empty = element('p', { class: 'palette-empty', role: 'status' });
const keys = element('p', { class: 'palette-keys', 'aria-hidden': 'true' });
const top = element('div', { class: 'palette-top' });
top.append(field, close);
dialog.append(top, empty, list, keys);

let entries: Entry[] = [];
let shown: Entry[] = [];
let rows: HTMLElement[] = [];
let chosen = 0;

const address = (entry: Entry) => new URL(entry.path ?? '', root).href;

function choose(index: number, glide = true): void {
  chosen = index;
  rows.forEach((row, at) => row.setAttribute('aria-selected', String(at === index)));
  const row = rows[index];
  mark.hidden = !row;
  if (!row) return field.removeAttribute('aria-activedescendant');
  field.setAttribute('aria-activedescendant', row.id);
  const place = { transform: `translateY(${row.offsetTop}px)`, height: `${row.offsetHeight}px` };
  if (glide && window.DKAviation.motion) animate(mark, place, { duration: 0.14, ease: 'easeOut' });
  else {
    for (const animation of mark.getAnimations()) animation.cancel();
    Object.assign(mark.style, place);
  }
  row.scrollIntoView({ block: 'nearest' });
}

function run(entry: Entry | undefined): void {
  if (!entry) return;
  if (!entry.setting) {
    dialog.close();
    location.assign(address(entry));
  } else if ('lang' in entry.setting) window.DKAviation.setLang(entry.setting.lang);
  else window.DKAviation.setMotion(entry.setting.motion);
}

function show(): void {
  shown = search(entries, field.value);
  const lang = language();
  rows = shown.map((entry, index) => {
    const row = element('div', { role: 'option', id: 'palette-' + index, class: 'palette-row' });
    row.append(element('span', {}, entry.title), element('small', {}, entry.note));
    row.addEventListener('pointermove', () => index !== chosen && choose(index));
    row.addEventListener('click', () => run(entry));
    return row;
  });
  const groups = [...new Set(shown.map(({ kind }) => kind))].map((kind) => {
    const group = element('div', { role: 'group', 'aria-labelledby': 'palette-kind-' + kind });
    const members = rows.filter((_, index) => shown[index]?.kind === kind);
    group.append(element('p', { id: 'palette-kind-' + kind }, pick(KINDS[kind], lang)), ...members);
    return group;
  });
  list.replaceChildren(mark, ...groups);
  list.hidden = !shown.length;
  empty.textContent = shown.length ? '' : pick(NOTHING, lang);
  list.scrollTop = 0;
  choose(0, false);
}

// The words of the window follow the site; the query stays (DA-FR-233).
function translate(): void {
  const lang = language();
  entries = buildEntries(lang, window.DKAviation.motion);
  dialog.setAttribute('aria-label', pick(TITLE, lang));
  field.setAttribute('aria-label', pick(TITLE, lang));
  field.placeholder = pick(FIELD, lang);
  close.setAttribute('aria-label', pick(CLOSE, lang));
  list.setAttribute('aria-label', pick(TITLE, lang));
  keys.textContent = pick(KEYS, lang);
  show();
}

field.addEventListener('input', show);
field.addEventListener('keydown', (event) => {
  if (event.isComposing || !rows.length) return;
  const last = rows.length - 1;
  const next: Record<string, number> = {
    ArrowDown: chosen === last ? 0 : chosen + 1,
    ArrowUp: chosen === 0 ? last : chosen - 1,
    ...(field.value ? {} : { Home: 0, End: last }),
  };
  const index = next[event.key];
  if (index !== undefined) choose(index);
  else if (event.key === 'Enter') run(shown[chosen]);
  else return;
  event.preventDefault();
});
close.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => event.target === dialog && dialog.close());

function toggle(): void {
  if (dialog.open) return dialog.close();
  // Another window of the page keeps its place.
  if (document.querySelector('dialog[open]')) return;
  field.value = '';
  dialog.showModal();
  translate();
  field.focus();
  enter(dialog);
}

const sheet = new CSSStyleSheet();
sheet.replaceSync(css);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
document.body.append(dialog);
document.addEventListener('aviation:search', toggle);
for (const name of ['aviation:language', 'aviation:motion'])
  document.addEventListener(name, () => dialog.open && translate());
