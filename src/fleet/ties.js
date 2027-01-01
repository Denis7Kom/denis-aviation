import { watchOwnFlights } from '../booking/own-flights.js';
import { createSeatMap, seatLegend } from '../booking/seat-map.js';
import { fleet } from '../data/aircraft.js';
import { placeName } from '../data/airframe-words.js';
import { resolveCabinLayout } from '../data/cabin-layouts.js';
import { fetchSchedule } from '../live-flight/sources.js';
import { upcoming } from '../home/upcoming.js';

// The chosen aircraft with its cabin and its next flights (DA-FR-299).
const MOST = 3;
const copy = {
  ru: {
    seats: 'Всего мест',
    none: 'На этом самолёте рейсов в расписании пока нет.',
    failed: 'Не удалось загрузить расписание. Попробуйте позже.',
    buy: 'Купить билет',
    own: 'Посмотреть мой билет',
    check: 'Проверить билет',
  },
  en: {
    seats: 'Seats in total',
    none: 'No flights on this aircraft in the schedule yet.',
    failed: 'Could not load the schedule. Try again later.',
    buy: 'Buy a ticket',
    own: 'View my ticket',
    check: 'Check ticket',
  },
  it: {
    seats: 'Posti in totale',
    none: 'Ancora nessun volo con questo aereo nell’orario.',
    failed: 'Impossibile caricare l’orario. Riprova più tardi.',
    buy: 'Compra il biglietto',
    own: 'Vedi il mio biglietto',
    check: 'Verifica biglietto',
  },
};
const root = document.querySelector('[data-aircraft-ties]');
const find = (name) => root.querySelector(`[data-ties-${name}]`);
const scheme = find('scheme');
const map = createSeatMap(find('map'), () => {}, { view: true });
const picks = [...document.querySelectorAll('[data-aircraft]')];
let near = false;
const ownership = watchOwnFlights(renderFlights, () => shownFlights().map(({ id }) => id));
let schedule; // undefined until the service answers, null when it does not

const locale = () => {
  const { lang } = document.documentElement;
  return Object.hasOwn(copy, lang) ? lang : 'ru';
};
const chosen = () =>
  fleet[picks.find((pick) => pick.getAttribute('aria-pressed') === 'true')?.dataset.aircraft ?? 0];

function element(tag, className, ...content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...content);
  return node;
}

function flightRow({ id, departsAt, departure, arrival, bookable }) {
  const day = new Intl.DateTimeFormat(locale(), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  });
  const time = element('time', '', day.format(departsAt) + ' UTC');
  time.dateTime = new Date(departsAt).toISOString();
  const route = [departure, arrival].map((code) => placeName(code, locale())).join(' → ');
  const row = element('li', '', element('strong', '', route), time);
  const offer = ownership.offer([id]);
  if (bookable || offer === 'own') {
    const buy = element('a', 'button primary', copy[locale()][offer]);
    buy.href = `${document.body.dataset.siteRoot}flights/?flight=${encodeURIComponent(id)}#sim-reservations`;
    buy.setAttribute('aria-label', `${copy[locale()][offer]}: ${route}`);
    row.append(buy);
  }
  return row;
}

function shownFlights() {
  const { code } = chosen();
  return upcoming(
    (schedule ?? []).filter(({ aircraft, status }) => aircraft === code && status === 'published'),
    Date.now(),
  ).slice(0, MOST);
}

function renderFlights() {
  const labels = copy[locale()];
  const flights = shownFlights();
  find('flights').replaceChildren(...flights.map(flightRow));
  const note = schedule === null ? labels.failed : schedule && !flights.length ? labels.none : '';
  find('note').textContent = note;
  find('note').hidden = !note;
}

function renderCabin() {
  const layout = resolveCabinLayout(chosen().code);
  const classes = seatLegend(layout, locale());
  const total = layout.sections
    .flatMap(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()))
    .length.toString();
  find('seats').textContent = `${chosen().name}. ${copy[locale()].seats}: ${total}`;
  find('classes').replaceChildren(
    ...classes.map(({ name, about }) =>
      element('li', '', element('b', '', name), ' ' + about.split(',')[0]),
    ),
  );
  if (scheme.open) map.show(layout, new Map(), '', locale(), chosen().code);
}

function render() {
  root.hidden = false;
  renderCabin();
  renderFlights();
}

scheme.addEventListener('toggle', renderCabin);
for (const pick of picks)
  pick.addEventListener('click', () => {
    render();
    refreshOwnership();
  });
document.addEventListener('aviation:language', render);
const refreshOwnership = () => {
  if (near && !document.hidden) ownership.refresh();
};
document.addEventListener('visibilitychange', refreshOwnership);
setInterval(refreshOwnership, 60_000);
render();
new IntersectionObserver(
  async (entries, observer) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    near = true;
    schedule = await fetchSchedule(AbortSignal.timeout(15_000)).catch(() => null);
    refreshOwnership();
    renderFlights();
  },
  { rootMargin: '400px' },
).observe(root);
