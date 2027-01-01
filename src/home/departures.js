import { watchOwnFlights } from '../booking/own-flights.js';
import { placeName } from '../data/airframe-words.js';
import { fetchSchedule } from '../live-flight/sources.js';
import { upcoming } from './upcoming.js';

// The board of the next departures on the home page (DA-FR-259). The data are those of
// «Расписание»; the board is read when it comes near and then every minute.
const REFRESH = 60_000;
const copy = {
  ru: {
    loading: 'Загружаем вылеты…',
    failed: 'Табло сейчас недоступно. Попробуйте позже.',
    empty: 'Новые рейсы появятся здесь, как только их опубликуют.',
    planned: 'По расписанию',
    cancelled: 'Отменён',
    buy: 'Купить билет',
    own: 'Мой билет',
    check: 'Проверить билет',
    remaining: 'Получить оставшиеся билеты',
    released: 'Допущен к вылету',
  },
  en: {
    loading: 'Loading departures…',
    failed: 'The board is not available now. Try again later.',
    empty: 'New flights appear here as soon as they are published.',
    planned: 'On schedule',
    cancelled: 'Cancelled',
    buy: 'Buy a ticket',
    own: 'My ticket',
    check: 'Check ticket',
    remaining: 'Get remaining tickets',
    released: 'Released for departure',
  },
  it: {
    loading: 'Caricamento delle partenze…',
    failed: 'Il tabellone non è disponibile. Riprova più tardi.',
    empty: 'I nuovi voli appaiono qui appena vengono pubblicati.',
    planned: 'In orario',
    cancelled: 'Cancellato',
    buy: 'Compra il biglietto',
    own: 'Il mio biglietto',
    check: 'Verifica biglietto',
    remaining: 'Ottieni i biglietti rimanenti',
    released: 'Autorizzato alla partenza',
  },
};
const root = document.querySelector('[data-departures]');
const rows = root.querySelector('tbody');
const note = root.querySelector('[data-departures-note]');
let flights;
let near = false;
const ownership = watchOwnFlights(render, () =>
  flights ? upcoming(flights, Date.now()).map(({ id }) => id) : [],
);

// Letters turn one after another; a screen reader gets the whole word.
function flaps(text, start) {
  const whole = document.createElement('span');
  whole.className = 'sr-only';
  whole.textContent = text;
  const cells = document.createElement('span');
  cells.setAttribute('aria-hidden', 'true');
  cells.append(
    ...[...text].map((sign, index) => {
      const cell = document.createElement('i');
      cell.textContent = sign;
      cell.style.setProperty('--flap', start + index);
      return cell;
    }),
  );
  return [whole, cells];
}

function row(flight, locale, labels, index) {
  const { id, departsAt, departure, arrival, aircraft, status, bookable, released } = flight;
  const line = document.createElement('tr');
  const moment = new Date(departsAt);
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const cell = (name, ...content) => {
    const node = document.createElement('td');
    node.className = name;
    node.append(...content);
    line.append(node);
    return node;
  };
  const time = document.createElement('time');
  time.dateTime = moment.toISOString();
  time.append(...flaps(moment.toISOString().slice(11, 16), index * 3));
  const date = document.createElement('small');
  date.textContent = day.format(moment);
  cell('board-time', time, date);
  const from = document.createElement('small');
  from.textContent = `${departure} → ${arrival}`;
  const place = cell('board-place', ...flaps(placeName(arrival, locale), index * 3 + 4), from);
  if (released) {
    const mark = document.createElement('small');
    mark.className = 'released';
    mark.textContent = labels.released;
    place.append(mark);
  }
  cell('board-type', aircraft);
  const offer = ownership.offer([id]);
  if (bookable || (offer === 'own' && status !== 'cancelled')) {
    const buy = document.createElement('a');
    buy.className = 'button primary';
    buy.href = `flights/?flight=${encodeURIComponent(id)}#sim-reservations`;
    buy.textContent = labels[offer];
    buy.setAttribute('aria-label', `${labels[offer]}: ${departure} → ${arrival}`);
    cell('board-state', buy);
  } else cell('board-state', status === 'cancelled' ? labels.cancelled : labels.planned);
  line.dataset.status = status;
  return line;
}

let drawn = '';
function render() {
  const { lang } = document.documentElement;
  const labels = copy[lang] ?? copy.ru;
  const shown = flights ? upcoming(flights, Date.now()) : [];
  const state = JSON.stringify([
    lang,
    !flights && String(flights),
    shown,
    shown.map(({ id }) => ownership.offer([id])),
  ]);
  if (state === drawn) return;
  drawn = state;
  rows.replaceChildren(...shown.map((flight, index) => row(flight, lang, labels, index)));
  root.querySelector('table').hidden = !shown.length;
  note.hidden = Boolean(shown.length);
  note.textContent =
    flights === undefined ? labels.loading : flights === null ? labels.failed : labels.empty;
}

async function load() {
  if (!near || document.hidden) return;
  const fresh = await fetchSchedule(AbortSignal.timeout(15_000)).catch(() => null);
  flights = fresh ?? flights ?? null;
  ownership.refresh();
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
  { rootMargin: '500px' },
).observe(root);
