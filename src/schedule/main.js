import { airportCity } from '../live-flight/city.js';
import { fetchSchedule } from '../live-flight/sources.js';

const REFRESH = 60_000;
const copy = {
  ru: {
    loading: 'Загружаем расписание…',
    failed: 'Не удалось загрузить расписание. Попробуйте позже.',
    empty: 'Пока нет опубликованных рейсов.',
    cancelled: 'Отменён',
  },
  en: {
    loading: 'Loading the schedule…',
    failed: 'Could not load the schedule. Try again later.',
    empty: 'No published flights yet.',
    cancelled: 'Cancelled',
  },
  it: {
    loading: 'Caricamento dell’orario…',
    failed: 'Impossibile caricare l’orario. Riprova più tardi.',
    empty: 'Ancora nessun volo pubblicato.',
    cancelled: 'Cancellato',
  },
};
const root = document.querySelector('[data-flight-schedule]');
const list = root.querySelector('[data-schedule-list]');
const note = root.querySelector('[data-schedule-note]');
let flights = null;
let failed = false;
let near = false;
let loading = false;

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

function flightRow({ departsAt, departure, arrival, aircraft, status }, locale, labels) {
  const row = element('li', 'event');
  const place = (code) => {
    const city = airportCity(code, locale);
    return city ? `${city} (${code})` : code;
  };
  const time = element('time', 'event-time', new Date(departsAt).toISOString().slice(11, 16));
  time.dateTime = new Date(departsAt).toISOString();
  time.append(' UTC');
  const route = element('span', 'schedule-route', `${place(departure)} → ${place(arrival)}`);
  row.append(time, route);
  if (status === 'cancelled') {
    row.classList.add('schedule-cancelled');
    row.append(element('span', 'schedule-mark', labels.cancelled));
  } else row.append(element('span', 'schedule-type', aircraft));
  return row;
}

function render() {
  const locale = Object.hasOwn(copy, document.documentElement.lang)
    ? document.documentElement.lang
    : 'ru';
  const labels = copy[locale];
  note.hidden = Boolean(flights?.length);
  const message = flights ? labels.empty : failed ? labels.failed : labels.loading;
  if (note.textContent !== message) note.textContent = message;
  const month = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
  const days = new Map();
  for (const flight of flights ?? []) {
    const day = Math.floor(flight.departsAt / 86_400_000);
    days.set(day, [...(days.get(day) ?? []), flight]);
  }
  list.replaceChildren(
    ...[...days.values()].map((items) => {
      const day = items[0].departsAt;
      const group = element('li', 'event-day');
      const date = element('p', 'event-date');
      date.append(
        element('strong', '', String(new Date(day).getUTCDate())),
        element('span', '', month.format(day)),
        element('small', '', weekday.format(day)),
      );
      const rows = element('ul', 'event-rows');
      rows.append(...items.map((flight) => flightRow(flight, locale, labels)));
      group.append(date, rows);
      return group;
    }),
  );
}

async function load() {
  if (!near || loading || document.hidden) return;
  loading = true;
  const fresh = await fetchSchedule(AbortSignal.timeout(15_000)).catch(() => null);
  loading = false;
  failed = !fresh;
  if (fresh) flights = fresh;
  render();
}

document.addEventListener('aviation:language', render);
document.addEventListener('visibilitychange', load);
setInterval(load, REFRESH);
render();
new IntersectionObserver(
  (entries, observer) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    near = true;
    load();
  },
  { rootMargin: '600px' },
).observe(root);
