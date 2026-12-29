import { aircraftName } from '../data/aircraft-types.js';
import { fleet as models } from '../data/aircraft.js';
import { airframeWords, flightTime, placeName } from '../data/airframe-words.js';
import { fetchFleet } from '../live-flight/sources.js';
import './ties.js';

const REFRESH = 60_000;
const copy = {
  ru: {
    failed: 'Не удалось загрузить авиапарк. Попробуйте позже.',
    log: 'Последние рейсы',
    model: 'Показать модель',
    untimed: 'время не определено',
  },
  en: {
    failed: 'Could not load the fleet. Try again later.',
    log: 'Last flights',
    model: 'Show the model',
    untimed: 'time unknown',
  },
  it: {
    failed: 'Impossibile caricare la flotta. Riprova più tardi.',
    log: 'Ultimi voli',
    model: 'Mostra il modello',
    untimed: 'durata sconosciuta',
  },
};
const root = document.querySelector('[data-airframes]');
const list = root.querySelector('[data-airframes-list]');
const note = root.querySelector('[data-airframes-note]');
const opened = new Set();
let aircraft = null;
let near = false;
let loading = false;

function element(tag, className, ...content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...content);
  return node;
}

function logOf({ id, log }, locale, labels) {
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const details = element('details', 'airframe-log', element('summary', '', labels.log));
  details.open = opened.has(id);
  details.addEventListener('toggle', () => opened[details.open ? 'add' : 'delete'](id));
  const flights = log.map((flight) =>
    element(
      'li',
      '',
      element('strong', '', `${flight.departure} → ${flight.arrival}`),
      ` ${day.format(flight.departedAt)}, `,
      flight.durationMs ? flightTime(flight.durationMs, locale) : labels.untimed,
    ),
  );
  details.append(element('ul', '', ...flights));
  return details;
}

function showModel(index) {
  const choice = document.querySelector(`[data-aircraft="${index}"]`);
  choice.click();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  choice.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  choice.focus({ preventScroll: true });
}

function card(item, locale, labels) {
  const words = airframeWords[locale];
  const state = element('span', 'airframe-state', words[item.state]);
  const [last] = item.log;
  const facts = [
    item.route
      ? [words.route, item.route.join(' → ')]
      : [words.place, placeName(item.location, locale)],
    [words.time, flightTime(item.durationMs, locale)],
    [words.flights, new Intl.NumberFormat(locale).format(item.flights)],
    ...(last ? [[words.last, `${last.departure} → ${last.arrival}`]] : []),
  ];
  const node = element(
    'li',
    'airframe',
    element('div', 'airframe-head', element('h4', '', item.registration), state),
    element(
      'p',
      'airframe-type',
      [aircraftName(item.aircraft), item.name].filter(Boolean).join(' · '),
    ),
    element(
      'dl',
      '',
      ...facts.map(([name, value]) =>
        element('div', '', element('dt', '', name), element('dd', '', value)),
      ),
    ),
  );
  node.dataset.state = item.state;
  if (last) node.append(logOf(item, locale, labels));
  const index = models.findIndex(({ code, next }) => code === item.aircraft && !next);
  if (index >= 0) {
    const button = element('button', 'button', labels.model);
    button.type = 'button';
    button.setAttribute('aria-label', `${labels.model}: ${aircraftName(item.aircraft)}`);
    button.addEventListener('click', () => showModel(index));
    node.append(button);
  }
  return node;
}

let failed = false;
function render() {
  const { lang } = document.documentElement;
  const locale = Object.hasOwn(copy, lang) ? lang : 'ru';
  const labels = copy[locale];
  const down = failed && !aircraft;
  root.hidden = !down && !aircraft?.length;
  note.hidden = !down;
  note.textContent = down ? labels.failed : '';
  list.replaceChildren(...(aircraft ?? []).map((item) => card(item, locale, labels)));
}

async function load() {
  if (!near || loading || document.hidden) return;
  loading = true;
  const fresh = await fetchFleet(AbortSignal.timeout(15_000)).catch(() => null);
  loading = false;
  failed = !fresh;
  // An unchanged answer leaves the page alone: the focus stays where it is.
  if (fresh && JSON.stringify(fresh) === JSON.stringify(aircraft)) return;
  if (!fresh && aircraft) return;
  aircraft = fresh;
  render();
}

document.addEventListener('aviation:language', render);
document.addEventListener('visibilitychange', load);
setInterval(load, REFRESH);
new IntersectionObserver(
  (entries, observer) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    near = true;
    load();
  },
  { rootMargin: '600px' },
).observe(document.querySelector('#flying'));
