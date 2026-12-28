import { aircraftName } from '../data/aircraft-types.js';
import { flightTime, placeName } from '../data/airframe-words.js';
import { fetchLog } from '../live-flight/sources.js';
import { createNetwork } from './network.ts';
import { groupBy, groups, summary } from './statistics.js';

const REFRESH = 5 * 60_000;
const SHOWN = 8;
const copy = {
  ru: {
    failed: 'Не удалось загрузить журнал полётов. Попробуйте позже.',
    since: (day) => `Рейсы с ${day}, которые сайт записал сам. Они не входят в итоги Volanta.`,
    flights: 'Рейсов',
    time: 'Налёт',
    distance: 'Расстояние',
    miles: (value) => `${value} NM`,
    passengers: 'Пассажиров',
    night: 'День и ночь',
    dayNight: (day, night) => `днём ${day}, ночью ${night}`,
    departures: 'Вылет вовремя',
    arrivals: 'Прибытие вовремя',
    share: (onTime, of) => `${onTime} из ${of}`,
    block: 'Время в пути и план',
    against: (actual, planned) => `в среднем ${actual}, по плану ${planned}`,
    landing: 'Посадки',
    rate: (average, softest) => `в среднем ${average} фут/мин, самая мягкая ${softest} фут/мин`,
    unknown: 'Не указано',
    count: (value) => `рейсов: ${value}`,
    more: (value) => `и ещё ${value}`,
  },
  en: {
    failed: 'Could not load the flight log. Try again later.',
    since: (day) =>
      `Flights since ${day}, recorded by the site itself. The Volanta totals do not include them.`,
    flights: 'Flights',
    time: 'Flight time',
    distance: 'Distance',
    miles: (value) => `${value} NM`,
    passengers: 'Passengers',
    night: 'Day and night',
    dayNight: (day, night) => `${day} by day, ${night} at night`,
    departures: 'Departures on time',
    arrivals: 'Arrivals on time',
    share: (onTime, of) => `${onTime} of ${of}`,
    block: 'Block time and plan',
    against: (actual, planned) => `${actual} on average, ${planned} planned`,
    landing: 'Landings',
    rate: (average, softest) => `${average} ft/min on average, ${softest} ft/min the softest`,
    unknown: 'Not given',
    count: (value) => `flights: ${value}`,
    more: (value) => `and ${value} more`,
  },
  it: {
    failed: 'Impossibile caricare il diario dei voli. Riprova più tardi.',
    since: (day) =>
      `Voli dal ${day}, registrati dal sito stesso. Non sono inclusi nei totali di Volanta.`,
    flights: 'Voli',
    time: 'Ore di volo',
    distance: 'Distanza',
    miles: (value) => `${value} NM`,
    passengers: 'Passeggeri',
    night: 'Giorno e notte',
    dayNight: (day, night) => `${day} di giorno, ${night} di notte`,
    departures: 'Partenze in orario',
    arrivals: 'Arrivi in orario',
    share: (onTime, of) => `${onTime} su ${of}`,
    block: 'Durata e piano',
    against: (actual, planned) => `in media ${actual}, previste ${planned}`,
    landing: 'Atterraggi',
    rate: (average, softest) => `in media ${average} ft/min, il più morbido ${softest} ft/min`,
    unknown: 'Non indicato',
    count: (value) => `voli: ${value}`,
    more: (value) => `e altri ${value}`,
  },
};
const root = document.querySelector('[data-flight-log]');
const find = (name) => root.querySelector(`[data-flight-log-${name}]`);
const [since, note, body, facts, details, rows, rest] = [
  ...['since', 'note', 'body', 'facts', 'details', 'rows', 'rest'].map(find),
];
const choices = [...root.querySelectorAll('[data-flight-log-group]')];
const connect = createNetwork(document.querySelector('[data-route-network]'));
let flights = null;
let failed = false;
let loading = false;
let group = 'aircraft';

function element(tag, className, ...content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...content);
  return node;
}
const fact = ([name, value]) =>
  element('div', '', element('dt', '', name), element('dd', '', value));

function groupName(key, locale, words) {
  if (!key) return words.unknown;
  if (group === 'aircraft') return aircraftName(key);
  if (group === 'airport') return placeName(key, locale);
  if (group === 'country') return new Intl.DisplayNames([locale], { type: 'region' }).of(key);
  return key;
}

function renderGroup(locale, words) {
  for (const choice of choices)
    choice.setAttribute('aria-pressed', String(choice.dataset.flightLogGroup === group));
  const all = groupBy(flights, group);
  const most = all[0].flights;
  rows.replaceChildren(
    ...all.slice(0, SHOWN).map(({ key, flights: count, durationMs }) => {
      const bar = element('span', 'flight-log-bar', element('i', ''));
      bar.setAttribute('aria-hidden', 'true');
      bar.firstChild.style.width = `${(count / most) * 100}%`;
      const time = durationMs ? `, ${flightTime(durationMs, locale)}` : '';
      return element(
        'li',
        '',
        element('strong', '', groupName(key, locale, words)),
        element('span', '', words.count(count) + time),
        bar,
      );
    }),
  );
  rest.textContent = all.length > SHOWN ? words.more(all.length - SHOWN) : '';
}

function render() {
  const { lang } = document.documentElement;
  const locale = Object.hasOwn(copy, lang) ? lang : 'ru';
  const words = copy[locale];
  const down = failed && !flights;
  root.hidden = !down && !flights?.length;
  note.hidden = !down;
  note.textContent = down ? words.failed : '';
  body.hidden = !flights?.length;
  if (body.hidden) return;
  const number = new Intl.NumberFormat(locale);
  const time = (value) => flightTime(value, locale);
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
  const total = summary(flights);
  since.textContent = words.since(day.format(flights.at(-1).onAt));
  facts.replaceChildren(
    ...[
      [words.flights, number.format(total.flights)],
      ...(total.durationMs ? [[words.time, time(total.durationMs)]] : []),
      [words.distance, words.miles(number.format(total.distance))],
      [words.passengers, number.format(total.passengers)],
    ].map(fact),
  );
  const { night, departures, arrivals, block, landing } = total;
  details.replaceChildren(
    ...[
      departures && [words.departures, words.share(departures.onTime, departures.of)],
      arrivals && [words.arrivals, words.share(arrivals.onTime, arrivals.of)],
      night && [words.night, words.dayNight(time(night.of - night.ms), time(night.ms))],
      block && [words.block, words.against(time(block.actualMs), time(block.plannedMs))],
      landing && [
        words.landing,
        words.rate(number.format(landing.average), number.format(landing.softest)),
      ],
    ]
      .filter(Boolean)
      .map(fact),
  );
  renderGroup(locale, words);
}

async function load() {
  if (loading || document.hidden) return;
  loading = true;
  const fresh = await fetchLog(AbortSignal.timeout(15_000)).catch(() => null);
  loading = false;
  failed = !fresh;
  flights = fresh ?? flights;
  connect(flights ?? []);
  render();
}

for (const choice of choices)
  choice.addEventListener('click', () => {
    group = Object.hasOwn(groups, choice.dataset.flightLogGroup)
      ? choice.dataset.flightLogGroup
      : group;
    render();
  });
document.addEventListener('aviation:language', render);
new IntersectionObserver(
  (entries, observer) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    connect([]);
    load();
    setInterval(load, REFRESH);
  },
  { rootMargin: '600px' },
).observe(document.querySelector('#logbook'));
