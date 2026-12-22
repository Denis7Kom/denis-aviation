import { airportCity } from '../live-flight/city.js';
import { EVENTS_URL, eventDays, upcomingEvents } from './calendar.js';

const FIRST = 8;
const STEP = 12;
const AIRPORTS = 4;
const REFRESH = 600_000;
const copy = {
  ru: {
    loading: 'Загружаем события…',
    failed: 'Календарь VATSIM сейчас не отвечает. Попробуйте позже.',
    empty: 'Ближайших событий нет.',
    now: 'Идёт сейчас',
    until: 'до',
    more: 'Показать ещё',
    today: 'Сегодня',
  },
  en: {
    loading: 'Loading events…',
    failed: 'The VATSIM calendar does not answer now. Try again later.',
    empty: 'No events are coming.',
    now: 'On now',
    until: 'until',
    more: 'Show more',
    today: 'Today',
  },
  it: {
    loading: 'Caricamento degli eventi…',
    failed: 'Il calendario VATSIM non risponde. Riprova più tardi.',
    empty: 'Nessun evento in arrivo.',
    now: 'In corso',
    until: 'fino al',
    more: 'Mostra altri',
    today: 'Oggi',
  },
};

const root = document.querySelector('[data-events]');
const list = root.querySelector('[data-events-list]');
const note = root.querySelector('[data-events-note]');
const more = root.querySelector('[data-events-more]');
let events = null;
let failed = false;
let shown = FIRST;
let loadedAt = -Infinity;
let loading = false;

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

function eventRow(event, now, locale, labels) {
  const row = element('li', 'event');
  const hour = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  });
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const long = event.end - event.start >= 86_400_000;
  const time = element(
    'span',
    'event-time',
    long
      ? `${labels.until} ${date.format(event.end)}, ${hour.format(event.end)}`
      : `${hour.format(event.start)}–${hour.format(event.end)}`,
  );
  const link = element('a', 'event-name', event.name);
  link.href = event.link;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const places = event.airports.slice(0, AIRPORTS).map((code) => {
    const city = airportCity(code, locale);
    return city ? `${city} (${code})` : code;
  });
  if (event.airports.length > AIRPORTS) places.push('+' + (event.airports.length - AIRPORTS));
  row.append(time, link);
  if (event.start <= now) row.append(element('span', 'event-now', labels.now));
  if (places.length) row.append(element('span', 'event-places', places.join(', ')));
  return row;
}

function render() {
  const locale = Object.hasOwn(copy, document.documentElement.lang)
    ? document.documentElement.lang
    : 'ru';
  const labels = copy[locale];
  const now = Date.now();
  const coming = (events ?? []).filter(({ end }) => end > now);
  note.hidden = coming.length > 0;
  note.textContent = events ? labels.empty : failed ? labels.failed : labels.loading;
  const dayName = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
  const monthName = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
  list.replaceChildren(
    ...eventDays(coming.slice(0, shown), now).map(({ day, items }) => {
      const group = element('li', 'event-day');
      const date = element('p', 'event-date');
      const today = day <= now && now < day + 86_400_000;
      date.append(
        element('strong', '', String(new Date(day).getUTCDate())),
        element('span', '', monthName.format(day)),
        element('small', '', today ? labels.today : dayName.format(day)),
      );
      const rows = element('ul', 'event-rows');
      rows.append(...items.map((event) => eventRow(event, now, locale, labels)));
      group.append(date, rows);
      return group;
    }),
  );
  more.hidden = coming.length <= shown;
  more.textContent = labels.more;
}

async function load() {
  if (loading || Date.now() - loadedAt < REFRESH) return;
  loading = true;
  try {
    const result = await fetch(EVENTS_URL, {
      credentials: 'omit',
      signal: AbortSignal.timeout(15_000),
    });
    if (!result.ok) throw new Error('VATSIM HTTP ' + result.status);
    const fresh = upcomingEvents(await result.json(), Date.now());
    if (!fresh) throw new Error('Unknown answer of the VATSIM calendar');
    events = fresh;
    loadedAt = Date.now();
  } catch (_) {
    failed = true;
  } finally {
    loading = false;
  }
  render();
}

more.addEventListener('click', () => {
  const before = shown;
  shown += STEP;
  render();
  // The keyboard goes on from the first added event.
  list.querySelectorAll('.event-name')[before]?.focus();
});
document.addEventListener('aviation:language', render);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && (events || failed)) load();
});
render();
// The list weighs about 270 KB, so it is asked for only when the visitor comes near.
new IntersectionObserver(
  (entries, observer) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    load();
  },
  { rootMargin: '600px' },
).observe(root);
