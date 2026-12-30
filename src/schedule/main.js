import { flightTime, placeName } from '../data/airframe-words.js';
import { aircraftMark } from '../pages/fleet-links.js';
import { fetchTimetable } from '../live-flight/sources.js';
import { ownFlights, OWN_FLIGHTS_KEY } from '../booking/own-flights.js';

const REFRESH = 60_000;
const DAY = 86_400_000;
const copy = {
  ru: {
    loading: 'Загружаем расписание…',
    failed: 'Не удалось загрузить расписание. Попробуйте позже.',
    empty: 'Пока нет опубликованных рейсов.',
    cancelled: 'Отменён',
    buy: 'Купить билет',
    view: 'Посмотреть мой билет',
    released: 'Допущен к вылету',
    buyAll: 'Купить билеты',
    transfer: 'пересадка',
    hangar: 'Самолёт и салон в ангаре',
  },
  en: {
    loading: 'Loading the schedule…',
    failed: 'Could not load the schedule. Try again later.',
    empty: 'No published flights yet.',
    cancelled: 'Cancelled',
    buy: 'Buy a ticket',
    view: 'View my ticket',
    released: 'Released for departure',
    buyAll: 'Buy tickets',
    transfer: 'transfer',
    hangar: 'Aircraft and cabin in the hangar',
  },
  it: {
    loading: 'Caricamento dell’orario…',
    failed: 'Impossibile caricare l’orario. Riprova più tardi.',
    empty: 'Ancora nessun volo pubblicato.',
    cancelled: 'Cancellato',
    buy: 'Compra il biglietto',
    view: 'Vedi il mio biglietto',
    released: 'Autorizzato alla partenza',
    buyAll: 'Compra i biglietti',
    transfer: 'scalo',
    hangar: 'Aereo e cabina nell’hangar',
  },
};
const root = document.querySelector('[data-flight-schedule]');
const list = root.querySelector('[data-schedule-list]');
const note = root.querySelector('[data-schedule-note]');
const journeyPart = root.querySelector('[data-schedule-journeys]');
let flights = null;
let journeys = [];
let failed = false;
let near = false;
let loading = false;

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

function typeMark({ aircraft, registration }, labels) {
  const name = [aircraft, registration].filter(Boolean).join(' · ');
  const mark = aircraftMark(aircraft, labels.hangar, name);
  mark.className = 'schedule-type';
  return mark;
}

function flightRow(flight, locale, labels) {
  const { id, departsAt, departure, arrival, status, bookable, arrivesAt } = flight;
  const row = element('li', 'event');
  const place = (code) => placeName(code, locale);
  const time = element('time', 'event-time', new Date(departsAt).toISOString().slice(11, 16));
  time.dateTime = new Date(departsAt).toISOString();
  if (arrivesAt) time.append(' – ' + new Date(arrivesAt).toISOString().slice(11, 16));
  time.append(' UTC');
  // As in the timetable of an airline: the arrival is on the next day.
  const nights = arrivesAt ? Math.floor(arrivesAt / DAY) - Math.floor(departsAt / DAY) : 0;
  if (nights) time.append(` (+${nights})`);
  const route = element('span', 'schedule-route', `${place(departure)} → ${place(arrival)}`);
  row.append(time, route);
  if (status === 'cancelled') {
    row.classList.add('schedule-cancelled');
    row.append(element('span', 'schedule-mark', labels.cancelled));
  } else row.append(typeMark(flight, labels));
  // The mark of the supervisor, without the name (DA-FR-288).
  if (flight.released) route.append(element('small', 'released', labels.released));
  if (bookable) {
    // DA-FR-189: the block of tickets opens with this flight.
    // DA-FR-406: a flight with the passenger's ticket is not offered again.
    const label = ownFlights().has(id) ? labels.view : labels.buy;
    const buy = element('a', 'button primary schedule-buy', label);
    buy.href =
      document.body.dataset.siteRoot + `flights/?flight=${encodeURIComponent(id)}#sim-reservations`;
    buy.setAttribute('aria-label', `${label}: ${route.textContent}`);
    row.append(buy);
  }
  return row;
}

// Two or three flights with transfers, booked one after another (DA-FR-217, 218).
function journeyRow({ flights: ids, transfers }, locale, labels) {
  const legs = ids.map((id) => flights.find((flight) => flight.id === id));
  const row = element('li', 'event schedule-journey');
  const [first] = legs;
  const format = { day: 'numeric', month: 'short', timeZone: 'UTC' };
  const day = new Intl.DateTimeFormat(locale, format).format(first.departsAt);
  const clock = new Date(first.departsAt).toISOString().slice(11, 16);
  const time = element('time', 'event-time', `${day}, ${clock} UTC`);
  time.dateTime = new Date(first.departsAt).toISOString();
  const stops = [first.departure, ...legs.map(({ arrival }) => arrival)];
  const names = stops.map((code) => placeName(code, locale)).join(' → ');
  const route = element('span', 'schedule-route', names);
  const waits = transfers.map(
    (minutes, index) => `${legs[index].arrival} ${flightTime(minutes * 60_000, locale)}`,
  );
  const about = element('span', 'schedule-type', `${labels.transfer}: ${waits.join(', ')}`);
  const own = ownFlights();
  const label = ids.every((id) => own.has(id)) ? labels.view : labels.buyAll;
  const buy = element('a', 'button primary schedule-buy', label);
  const [flight, ...onward] = ids.map(encodeURIComponent);
  buy.href = `${document.body.dataset.siteRoot}flights/?flight=${flight}&onward=${onward.join(',')}#sim-reservations`;
  buy.setAttribute('aria-label', `${label}: ${names}`);
  row.append(time, route, about, buy);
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
    const day = Math.floor(flight.departsAt / DAY);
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
  journeyPart.hidden = !journeys.length;
  journeyPart
    .querySelector('ul')
    .replaceChildren(...journeys.map((journey) => journeyRow(journey, locale, labels)));
}

async function load() {
  if (!near || loading || document.hidden) return;
  loading = true;
  const fresh = await fetchTimetable(AbortSignal.timeout(15_000)).catch(() => null);
  loading = false;
  failed = !fresh;
  if (fresh) ({ flights, journeys } = fresh);
  render();
  if (fresh) root.removeAttribute('data-await-flights');
}

document.addEventListener('aviation:language', render);
addEventListener('storage', (event) => {
  if (event.key === OWN_FLIGHTS_KEY || event.key === null) render();
});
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
