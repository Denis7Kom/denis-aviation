import {
  OWNER_CID,
  LIVE_MAX_AGE,
  POLL_INTERVAL,
  distanceTo,
  icao,
  observeNetwork,
  observePrefile,
  bookingState,
} from './state.js';
import { airportCity } from './city.js';
import {
  SCHEDULE_INTERVAL,
  WEATHER_INTERVAL,
  fetchNetwork,
  fetchSchedule,
  nextOfSchedule,
  fetchPilotMinutes,
  fetchPlaces,
  fetchRadio,
  fetchMetar,
  fetchManual,
} from './sources.js';
import { decodeMetar } from './weather.js';
import { weatherIcon } from './weather-icon.js';
import { fleet } from '../data/aircraft.js';
import { weatherWords } from './weather-words.js';
import {
  PHASES,
  isAirborne,
  estimateDeparturePhase,
  visibleGate,
  stationaryArrival,
  phasePermitsBooking,
  TELEMETRY_MAX_AGE,
} from '../flight-lifecycle/phase.js';
import { readPublicFlight, readPublicGates } from '../flight-lifecycle/store.js';
import pilotHours from './pilot-hours.json';
import { flightProgress, recordedHours } from './summary.js';
import { airportAtis, airportControllers } from './stations.js';
import { trackPlan, estimatedArrival, actualArrival, delayMinutes } from './eta.js';
import { watchOwnFlights } from '../booking/own-flights.js';
import { homePlanKey, renderHomeTicketAction } from '../booking/home-action.js';

const root = document.querySelector('#live-flight');
const card = root.querySelector('[data-flight-card]');
const idleNode = root.querySelector('[data-flight-idle]');
const idleTitle = root.querySelector('[data-flight-idle-title]');
const idleText = root.querySelector('[data-flight-idle-text]');
const tilesNode = root.querySelector('[data-flight-tiles]');
const fromCity = root.querySelector('[data-route-from-city]');
const toCity = root.querySelector('[data-route-to-city]');
const statusNode = root.querySelector('[data-flight-status]');
const ticketControls = root.querySelector('[data-live-ticket-controls]');
const bookingBlock = document.querySelector('#booking-block');
const details = root.querySelector('[data-flight-details]');
const radioNode = root.querySelector('[data-flight-radio]');
const hoursStat = document.querySelector('[data-vatsim-hours]');
let { pilotMinutes } = pilotHours;
const phaseNode = root.querySelector('[data-route-phase]');
const routeNode = root.querySelector('[data-flight-route]');
const moreNode = root.querySelector('[data-flight-more]');
const callsignNode = root.querySelector('[data-flight-callsign]');
const gateNode = root.querySelector('[data-flight-gate]');
const manualNode = root.querySelector('[data-flight-manual]');
let manual = null;
const fromMeta = root.querySelector('[data-route-from-meta]');
const toMeta = root.querySelector('[data-route-to-meta]');
const metricsNode = root.querySelector('[data-route-metrics]');
const topNode = root.querySelector('.flight-top');
const trackNode = root.querySelector('.live-route-track');
const weatherNodes = ['from', 'to'].map((end) => root.querySelector(`[data-weather="${end}"]`));
const infoNodes = ['from', 'to'].map((end) => root.querySelector(`[data-airport-info="${end}"]`));
const divertedNode = root.querySelector('[data-route-diverted]');
let network = null;
let published = { at: -Infinity, flights: null };
const reserveLink = root.querySelector('[data-live-reserve]');
const copy = {
  ru: {
    remaining: 'Осталось',
    checking: 'Проверяем сеть VATSIM…',
    idleTitle: 'Все борта на стоянке',
    idle: 'Когда начнётся рейс в сети VATSIM, здесь появится актуальная информация.',
    interruptedTitle: 'Связь с VATSIM прервалась',
    interrupted: 'Данные вернутся сами, обновлять страницу не нужно.',
    stages: [
      'Неизвестно',
      'У гейта',
      'Буксировка',
      'Руление на вылет',
      'Взлёт',
      'Набор высоты',
      'Крейсерский полёт',
      'Снижение',
      'Заход',
      'Посадка',
      'Руление после посадки',
      'На стоянке',
    ],
    estimate: 'Оценка',
    manualTag: 'Введено вручную',
    manualEta: 'Ожидаемый прилёт',
    manualNext: 'Следующий рейс',
    phase: 'Этап полёта',
    gate: ['Гейт вылета', 'Ожидаемый гейт прилёта', 'Гейт прилёта'],
    live: 'В сети',
    offline: 'Вне сети',
    stale: 'Данные устарели',
    from: 'Вылет',
    to: 'Прилёт',
    divertedTo: 'Новый аэропорт прилёта',
    divertedFrom: 'По плану был',
    controllers: 'Диспетчеры VATSIM в эфире',
    positions: {
      DEL: 'Разрешение',
      GND: 'Руление',
      TWR: 'Вышка',
      DEP: 'Вылет',
      APP: 'Подход',
    },
    unavailable: 'Данные недоступны',
    planned: 'Рейс запланирован',
    unfiledNote: 'Рейс из расписания. Билеты уже можно купить: выберите место ниже.',
    lateNote: 'Рейс из расписания. Продажа билетов закончилась, ждём вылета.',
    plannedNote: 'Регистрация на рейс уже началась. Гейт ещё закрыт — ожидаем прибытия борта.',
    departsIn: 'Вылет через',
    departsNow: 'Время вылета подошло',
    hour: 'ч',
    minute: 'мин',
    filedDuration: 'Время по плану',
    gateShort: 'Гейт',
    departsAt: 'Вылет по плану',
    arrivesAt: 'Прилёт (оценка)',
    arrivedAt: 'Прилетел',
    arrivesPlanned: 'Прилёт по плану',
    plannedDeparture: 'Плановое отправление',
    plannedArrival: 'Плановое прибытие',
    estimatedArrival: 'Расчётное прибытие (оценка)',
    actualArrival: 'Фактическое прибытие',
    arrivalDelay: 'Задержка относительно плана',
    aircraft: 'Самолёт',
    route: 'Маршрут по плану',
    altitude: 'Высота',
    speed: 'Путевая скорость',
    heading: 'Курс',
    radio: 'Радиочастота',
  },
  en: {
    remaining: 'Remaining',
    checking: 'Checking VATSIM…',
    idleTitle: 'All aircraft are parked',
    idle: 'When a flight starts on VATSIM, live information appears here.',
    interruptedTitle: 'The VATSIM connection was interrupted',
    interrupted: 'Data returns by itself, no need to reload.',
    stages: [
      'Unknown',
      'At gate',
      'Pushback',
      'Taxi-out',
      'Takeoff',
      'Climb',
      'Cruise',
      'Descent',
      'Approach',
      'Landing',
      'Taxi-in',
      'Parked',
    ],
    estimate: 'Estimate',
    manualTag: 'Entered manually',
    manualEta: 'Expected arrival',
    manualNext: 'Next flight',
    phase: 'Flight phase',
    gate: ['Departure gate', 'Planned arrival gate', 'Arrival gate'],
    live: 'Online',
    offline: 'Offline',
    stale: 'Stale data',
    from: 'Departure',
    to: 'Arrival',
    divertedTo: 'New arrival airport',
    divertedFrom: 'Planned before',
    controllers: 'VATSIM controllers on air',
    positions: { DEL: 'Delivery', GND: 'Ground', TWR: 'Tower', DEP: 'Departure', APP: 'Approach' },
    unavailable: 'Data unavailable',
    planned: 'Flight planned',
    unfiledNote: 'A flight of the schedule. Tickets are on sale: choose a seat below.',
    lateNote: 'A flight of the schedule. Ticket sales are over, waiting for the departure.',
    plannedNote:
      'Registration for the flight has opened. The gate is still closed — waiting for the aircraft.',
    departsIn: 'Departs in',
    departsNow: 'Departure time has come',
    hour: 'h',
    minute: 'min',
    filedDuration: 'Filed duration',
    gateShort: 'Gate',
    departsAt: 'Planned departure',
    arrivesAt: 'Arrival (estimate)',
    arrivedAt: 'Arrived',
    arrivesPlanned: 'Planned arrival',
    plannedDeparture: 'Planned departure',
    plannedArrival: 'Planned arrival',
    estimatedArrival: 'Estimated arrival (estimate)',
    actualArrival: 'Actual arrival',
    arrivalDelay: 'Delay against first plan',
    aircraft: 'Aircraft',
    route: 'Filed route',
    altitude: 'Altitude',
    speed: 'Ground speed',
    heading: 'Heading',
    radio: 'Radio frequency',
  },
  it: {
    remaining: 'Rimanenti',
    checking: 'Verifica di VATSIM…',
    idleTitle: 'Tutti gli aerei sono in sosta',
    idle: 'Quando inizia un volo su VATSIM, qui compaiono le informazioni aggiornate.',
    interruptedTitle: 'La connessione a VATSIM si è interrotta',
    interrupted: 'I dati tornano da soli, non serve ricaricare.',
    stages: [
      'Sconosciuta',
      'Al gate',
      'Pushback',
      'Rullaggio in partenza',
      'Decollo',
      'Salita',
      'Crociera',
      'Discesa',
      'Avvicinamento',
      'Atterraggio',
      'Rullaggio in arrivo',
      'Parcheggiato',
    ],
    estimate: 'Stima',
    manualTag: 'Inserito manualmente',
    manualEta: 'Arrivo previsto',
    manualNext: 'Prossimo volo',
    phase: 'Fase di volo',
    gate: ['Gate di partenza', 'Gate di arrivo previsto', 'Gate di arrivo'],
    live: 'Online',
    offline: 'Offline',
    stale: 'Dati obsoleti',
    from: 'Partenza',
    to: 'Arrivo',
    divertedTo: 'Nuovo aeroporto di arrivo',
    divertedFrom: 'Prima previsto',
    controllers: 'Controllori VATSIM in frequenza',
    positions: {
      DEL: 'Delivery',
      GND: 'Ground',
      TWR: 'Torre',
      DEP: 'Partenze',
      APP: 'Avvicinamento',
    },
    unavailable: 'Dati non disponibili',
    planned: 'Volo pianificato',
    unfiledNote: 'Un volo dell’orario. I biglietti sono in vendita: scegli un posto qui sotto.',
    lateNote: 'Un volo dell’orario. La vendita dei biglietti è finita, in attesa della partenza.',
    plannedNote:
      'La registrazione per il volo è aperta. Il gate è ancora chiuso: aspettiamo l’aereo.',
    departsIn: 'Partenza tra',
    departsNow: "L'ora di partenza è arrivata",
    hour: 'h',
    minute: 'min',
    filedDuration: 'Durata pianificata',
    gateShort: 'Gate',
    departsAt: 'Partenza pianificata',
    arrivesAt: 'Arrivo (stima)',
    arrivedAt: 'Arrivato',
    arrivesPlanned: 'Arrivo pianificato',
    plannedDeparture: 'Partenza pianificata',
    plannedArrival: 'Arrivo pianificato',
    estimatedArrival: 'Arrivo stimato (stima)',
    actualArrival: 'Arrivo effettivo',
    arrivalDelay: 'Ritardo rispetto al primo piano',
    aircraft: 'Aeromobile',
    route: 'Rotta depositata',
    altitude: 'Quota',
    speed: 'Velocità al suolo',
    heading: 'Prua',
    radio: 'Frequenza radio',
  },
};
let observation = { status: 'unavailable' };
let checked = false;
let previous = null;
let frequencies = [];
const reports = new Map();
let lastObservationTime = null;
let timer = 0;
let active = null;
let failures = 0;
let stationary = null;
let estimated = null;
let flight = null;
let plan = null;
let gates = null;
let expirePhase = 0;
let scheduled = null;

function timestamp(time, locale) {
  return (
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
    }).format(time) + ' UTC'
  );
}

// Planned, estimated and actual arrival stay separate; each is shown only when its inputs exist.
let arrivalTimes = { departure: null, arrival: null, estimated: false, actual: false };
function arrivalFields(data, locale, labels) {
  plan = trackPlan(plan, data, observation.time);
  const phaseKnown =
    flight &&
    flight.callsign === data.callsign &&
    flight.logon === data.logon &&
    flight.status !== 'uncertain' &&
    flight.status !== 'closed' &&
    Date.now() - flight.telemetryTime <= TELEMETRY_MAX_AGE;
  const phase = phaseKnown ? flight.phase : estimated?.phase;
  const estimate = estimatedArrival(data, phase, observation.time);
  const actual = actualArrival(flight, data);
  const minutes = delayMinutes(plan?.first?.arrival, actual ?? estimate);
  arrivalTimes = {
    departure: plan?.current?.departure ?? null,
    arrival: actual ?? estimate ?? plan?.current?.arrival ?? null,
    estimated: actual === null && estimate !== null,
    actual: actual !== null,
  };
  const label = (time) => (time === null ? '' : timestamp(time, locale));
  const sign = minutes > 0 ? '+' : minutes < 0 ? '−' : '';
  return {
    plannedDeparture: label(plan?.current?.departure ?? null),
    plannedArrival: label(plan?.current?.arrival ?? null),
    estimatedArrival: actual === null ? label(estimate) : '',
    actualArrival: label(actual),
    arrivalDelay:
      minutes === null
        ? ''
        : sign + new Intl.NumberFormat(locale).format(Math.abs(minutes)) + ' ' + labels.minute,
  };
}

function clock(time, locale) {
  return (
    new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: 'UTC' }).format(time) + ' UTC'
  );
}

function plannedClock(time, locale) {
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const utcDay = (value) => Math.floor(value / 86_400_000);
  return (utcDay(time) === utcDay(Date.now()) ? '' : day.format(time) + ', ') + clock(time, locale);
}

// City, gate and times under each airport, status above the line, distance left below it.
function renderRouteMeta(locale, labels, visible, number) {
  if (!fromMeta || !toMeta || !metricsNode) return;
  const live = observation.status === 'live' && !routeNode.hidden;
  const lines = { from: [], to: [] };
  if (scheduled) {
    const left = Math.max(0, Math.ceil((scheduled.departsAt - Date.now()) / 60_000));
    lines.from.push(labels.departsAt + ' · ' + plannedClock(scheduled.departsAt, locale));
    lines.from.push(
      left === 0
        ? labels.departsNow
        : labels.departsIn +
            ' ' +
            (left >= 60 ? Math.floor(left / 60) + ' ' + labels.hour + ' ' : '') +
            (left % 60) +
            ' ' +
            labels.minute,
    );
    if (scheduled.arrivesAt)
      lines.to.push(labels.arrivesPlanned + ' · ' + plannedClock(scheduled.arrivesAt, locale));
  }
  if (live) {
    const gateLine = () => labels.gateShort + ' ' + visible.gate;
    if (visible?.kind === 'departure') lines.from.push(gateLine());
    if (visible && visible.kind !== 'departure') {
      lines.to.push(gateLine() + (visible.kind === 'planned' ? ' · ' + labels.estimate : ''));
    }
    if (arrivalTimes.departure !== null)
      lines.from.push(labels.departsAt + ' · ' + clock(arrivalTimes.departure, locale));
    if (arrivalTimes.arrival !== null) {
      const label = arrivalTimes.actual
        ? labels.arrivedAt
        : arrivalTimes.estimated
          ? labels.arrivesAt
          : labels.arrivesPlanned;
      lines.to.push(label + ' · ' + clock(arrivalTimes.arrival, locale));
    }
  }
  fromMeta.textContent = lines.from.join('\n');
  toMeta.textContent = lines.to.join('\n');
  fromMeta.hidden = !lines.from.length;
  toMeta.hidden = !lines.to.length;
  const miles = live ? distanceTo(observation.data.arrival, observation.data) : Infinity;
  metricsNode.hidden = !Number.isFinite(miles);
  metricsNode.textContent = metricsNode.hidden
    ? ''
    : labels.remaining +
      ' ' +
      number(Math.round(miles), ' nm') +
      ' · ' +
      number(Math.round(miles * 1.852), locale === 'ru' ? ' км' : ' km');
}

// Hand-entered values never replace telemetry: the expected arrival is shown only
// while neither an estimate nor an actual arrival is known (DA-FR-131).
function renderManual(labels) {
  if (!manualNode) return;
  const lines = [];
  if (manual && observation.status === 'live') {
    if (manual.status) lines.push(manual.status);
    if (manual.estimatedArrival && !arrivalTimes.estimated && !arrivalTimes.actual)
      lines.push(labels.manualEta + ' · ' + manual.estimatedArrival + ' UTC');
    if (manual.note) lines.push(manual.note);
    if (manual.nextFlight) lines.push(labels.manualNext + ' · ' + manual.nextFlight);
  }
  manualNode.replaceChildren();
  manualNode.hidden = !lines.length;
  if (!lines.length) return;
  const tag = document.createElement('small');
  tag.textContent = labels.manualTag;
  manualNode.append(tag);
  for (const line of lines) {
    const row = document.createElement('span');
    row.textContent = line;
    manualNode.append(row);
  }
}

// The booking bundle publishes its account-scoped result. Only use the independent watcher
// as a fallback if that bundle did not start or could not initialize.
let fallbackFlight = '';
const ticketOwnership = watchOwnFlights(updatePurchased, () =>
  fallbackFlight &&
  (!bookingBlock.dataset.ticketStatus || bookingBlock.dataset.ticketStatus === 'unavailable')
    ? [fallbackFlight]
    : [],
);
function updatePurchased() {
  const data = bookingBlock.dataset;
  const id =
    data.flightId ||
    (data.planKey && data.planKey === data.resolvedPlan ? data.resolvedFlight : '') ||
    '';
  const fallback = !data.ticketStatus || data.ticketStatus === 'unavailable';
  const canBook =
    reserveLink.dataset.canBook === 'true' ||
    Boolean(
      data.flight === 'planned' &&
      id &&
      data.resolvedFlight === id &&
      data.bookingAvailable === 'true',
    );
  renderHomeTicketAction(reserveLink, {
    id,
    canBook,
    status: data.ticketStatus,
    owned: Boolean(id && data.ownedFlight === id),
    pending: data.ticketBusy === 'true',
    fallback: id ? ticketOwnership.offer([id]) : 'check',
    expanded: data.ticketExpanded === 'true',
    locale: document.documentElement.lang,
    siteRoot: document.body.dataset.siteRoot,
  });
  if (!id || !fallback || id === fallbackFlight) return;
  fallbackFlight = id;
  setTimeout(() => {
    if (
      (!bookingBlock.dataset.ticketStatus || bookingBlock.dataset.ticketStatus === 'unavailable') &&
      (bookingBlock.dataset.flightId || bookingBlock.dataset.resolvedFlight) === id
    )
      ticketOwnership.refresh();
  }, 2000);
}
new MutationObserver(updatePurchased).observe(bookingBlock, {
  attributeFilter: [
    'data-flight-id',
    'data-plan-key',
    'data-ticket-status',
    'data-owned-flight',
    'data-ticket-busy',
    'data-ticket-expanded',
    'data-resolved-flight',
    'data-resolved-plan',
    'data-booking-available',
  ],
});

// The booking part under the status follows the flight (DA-FR-153).
function announceFlight() {
  if (!bookingBlock) return;
  const last = bookingBlock.dataset.flight;
  // A flight of the schedule sells tickets before its plan is filed (DA-FR-188).
  const filed = Boolean(scheduled && (!scheduled.unfiled || scheduled.bookable));
  const canBook = reserveLink.dataset.canBook === 'true';
  const value = bookingState(observation.status, filed, canBook, last);
  const previous = bookingBlock.dataset.flightId ?? '';
  const id =
    scheduled?.id ||
    (observation.status === 'live' ? flight?.id : '') ||
    (observation.status === 'stale' || observation.status === 'unavailable' ? previous : '');
  const key =
    scheduled && !scheduled.id
      ? homePlanKey(scheduled)
      : observation.status === 'stale' || observation.status === 'unavailable'
        ? bookingBlock.dataset.planKey || ''
        : '';
  if (!value || (value === last && id === previous && key === (bookingBlock.dataset.planKey ?? '')))
    return;
  bookingBlock.dataset.flight = value;
  bookingBlock.dataset.flightId = id;
  bookingBlock.dataset.planKey = key;
  document.dispatchEvent(new CustomEvent('aviation:flight'));
}

// The callsign as letters of a flight board: the airline apart from the number.
function renderCallsign(callsign, type) {
  callsignNode.hidden = !callsign;
  const drawn = callsign + ' ' + (type ?? '');
  if (callsignNode.dataset.callsign === drawn) return;
  callsignNode.dataset.callsign = drawn;
  const spoken = document.createElement('span');
  spoken.className = 'sr-only';
  spoken.textContent = callsign;
  const board = document.createElement('span');
  board.className = 'flight-board';
  board.setAttribute('aria-hidden', 'true');
  for (const part of callsign.match(/^\D+|.+/g) ?? []) {
    const word = document.createElement('span');
    for (const letter of part) {
      const tile = document.createElement('i');
      tile.textContent = letter;
      word.append(tile);
    }
    board.append(word);
  }
  const model = document.createElement('span');
  model.className = 'flight-model';
  model.textContent = fleet.find(({ code }) => code === type)?.name ?? type ?? '';
  callsignNode.replaceChildren(spoken, board, model);
}

// Weather of both airports, closed until the visitor opens it.
function renderWeather(locale, shownFlight) {
  for (const [index, node] of weatherNodes.entries()) {
    const airport = index ? shownFlight?.arrival : shownFlight?.departure;
    const report = airport && reports.get(airport)?.metar;
    const weather = report ? weatherWords(decodeMetar(report, airport, Date.now()), locale) : null;
    node.hidden = !weather;
    if (!weather) continue;
    const sign = node.querySelector('[data-weather-icon]');
    if (sign.dataset.sky !== weather.icon) {
      sign.dataset.sky = weather.icon ?? '';
      sign.innerHTML = weatherIcon(weather.icon);
    }
    node.querySelector('[data-weather-title]').textContent = weather.title + ': ';
    node.querySelector('[data-weather-place]').textContent =
      airportCity(airport, locale) || airport;
    node.querySelector('[data-weather-brief]').textContent = weather.brief;
    node.querySelector('dl').replaceChildren(
      ...weather.rows.map(([name, value]) => {
        const row = document.createElement('div');
        const title = document.createElement('dt');
        const text = document.createElement('dd');
        title.textContent = name;
        text.textContent = value;
        row.append(title, text);
        return row;
      }),
    );
  }
}

// Who serves each airport now: small fields with a frequency, and the ATIS on demand.
function renderStations(labels, shownFlight) {
  for (const [index, info] of infoNodes.entries()) {
    const airport = index ? shownFlight?.arrival : shownFlight?.departure;
    const controllers = airportControllers(network, airport);
    const atis = airportAtis(network, airport, index === 1);
    const node = info.querySelector('[data-stations]');
    node.hidden = !controllers.length && !atis;
    info.hidden = node.hidden && weatherNodes[index].hidden;
    node.querySelector('[data-stations-airport]').textContent = airport ?? '';
    const list = node.querySelector('[data-controllers]');
    list.hidden = !controllers.length;
    list.setAttribute('aria-label', labels.controllers);
    list.replaceChildren(
      ...controllers.map(({ position, frequency }) => {
        const item = document.createElement('li');
        const value = document.createElement('b');
        value.textContent = frequency;
        item.append(labels.positions[position] + ' ', value);
        return item;
      }),
    );
    const report = node.querySelector('[data-atis]');
    report.hidden = !atis;
    if (!atis) continue;
    const value = document.createElement('b');
    value.textContent = atis.frequency;
    report
      .querySelector('summary')
      .replaceChildren(
        ['ATIS', atis.code, ''].filter((part, i) => part || i === 2).join(' '),
        value,
      );
    report.querySelector('p').textContent = atis.text;
  }
}

function render() {
  const locale = Object.hasOwn(copy, document.documentElement.lang)
    ? document.documentElement.lang
    : 'ru';
  const labels = copy[locale];
  const format = new Intl.NumberFormat(locale);
  const duration = (minutes) =>
    format.format(Math.floor(minutes / 60)) +
    ' ' +
    labels.hour +
    ' ' +
    format.format(minutes % 60) +
    ' ' +
    labels.minute;
  const hours = recordedHours(pilotMinutes);
  if (hoursStat && hours !== null) hoursStat.textContent = format.format(hours);
  const number = (value, units) => (value === null ? '' : format.format(value) + units);
  const shown = scheduled ? 'planned' : observation.status;
  statusNode.dataset.state = shown;
  const state = checked ? labels[shown] : labels.checking;
  if (statusNode.textContent !== state) statusNode.textContent = state;
  details.hidden = observation.status !== 'live';
  moreNode.hidden = details.hidden;
  routeNode.hidden = details.hidden && !scheduled;
  tilesNode.hidden = details.hidden;
  idleNode.hidden = !checked || observation.status === 'live';
  idleText.textContent = scheduled
    ? scheduled.unfiled
      ? scheduled.bookable
        ? labels.unfiledNote
        : labels.lateNote
      : labels.plannedNote
    : observation.status === 'offline'
      ? labels.idle
      : labels.interrupted;
  // Without a flight the card is a picture of the apron (DA-FR-168).
  const idle = observation.status !== 'live' && !scheduled;
  card.toggleAttribute('data-idle', idle);
  idleTitle.hidden = !idle;
  idleTitle.textContent =
    observation.status === 'offline' ? labels.idleTitle : labels.interruptedTitle;
  card.dataset.state = shown;
  const shownFlight = scheduled ?? (observation.status === 'live' ? observation.data : null);
  renderCallsign(shownFlight?.callsign ?? '', shownFlight?.aircraft);
  // Over the route line; without a route the state is all that the card has to say.
  const place = routeNode.hidden ? topNode : trackNode;
  const statusGroup = statusNode.parentElement;
  if (statusGroup.parentElement !== place) place.prepend(statusGroup);
  const ticketPlace = scheduled && !idleNode.hidden ? idleNode : statusGroup;
  if (ticketControls.parentElement !== ticketPlace) ticketPlace.append(ticketControls);
  if (!routeNode.hidden) {
    const { departure, arrival } = shownFlight;
    routeNode.querySelector('[data-route-from]').textContent = departure || '—';
    routeNode.querySelector('[data-route-to]').textContent = arrival || '—';
    for (const [element, code] of [
      [fromCity, departure],
      [toCity, arrival],
    ]) {
      element.textContent = airportCity(code, locale);
      element.hidden = !element.textContent;
    }
    routeNode.querySelector('[data-route-from-label]').textContent = labels.from;
    // The service that follows the flight keeps the airport planned before the change.
    const diverted =
      !scheduled && flight?.arrival === arrival && icao(flight?.divertedFrom)
        ? flight.divertedFrom
        : null;
    routeNode.querySelector('[data-route-to-label]').textContent = diverted
      ? labels.divertedTo
      : labels.to;
    divertedNode.hidden = !diverted;
    divertedNode.replaceChildren();
    if (diverted) {
      const spoken = document.createElement('span');
      spoken.className = 'sr-only';
      spoken.textContent = labels.divertedFrom + ' ';
      const city = airportCity(diverted, locale);
      divertedNode.append(spoken, diverted + (city ? ' · ' + city : ''));
    }
  }
  if (!details.hidden) {
    const data = observation.data;
    const fields = {
      altitude: number(data.altitude, ' ft'),
      speed: number(data.speed, ' kt'),
      heading: number(data.heading, '°'),
      route: data.route,
      filedDuration: data.filedDuration === null ? '' : duration(data.filedDuration),
      ...arrivalFields(data, locale, labels),
    };
    for (const [field, value] of Object.entries(fields)) {
      const row = root.querySelector('[data-telemetry="' + field + '"]');
      row.hidden = !value;
      row.querySelector('dt').textContent = labels[field];
      row.querySelector('dd').textContent = value;
    }
  }

  renderManual(labels);

  const phaseKnown =
    observation.status === 'live' &&
    flight &&
    flight.callsign === observation.data.callsign &&
    flight.logon === observation.data.logon &&
    flight.status !== 'uncertain' &&
    flight.status !== 'closed' &&
    flight.phase !== 'unknown' &&
    (Date.now() - flight.telemetryTime <= TELEMETRY_MAX_AGE ||
      stationaryArrival(flight, observation));
  const display = phaseKnown ? { phase: flight.phase, estimated: false } : estimated;
  const canBook =
    Boolean(scheduled?.bookable) || (phaseKnown && phasePermitsBooking(flight, Date.now()));
  reserveLink.dataset.canBook = String(Boolean(canBook));
  announceFlight();
  updatePurchased();
  // The border of the card runs only while the aircraft is in the air (DA-FR-235).
  card.toggleAttribute('data-airborne', isAirborne(display?.phase));
  const phaseIndex = PHASES.indexOf(display?.phase);
  phaseNode.hidden = observation.status !== 'live' || phaseIndex < 1;
  const progress =
    observation.status === 'live'
      ? flightProgress(
          display?.phase,
          distanceTo(observation.data.departure, observation.data),
          distanceTo(observation.data.arrival, observation.data),
        )
      : scheduled
        ? 0
        : null;
  routeNode.style.setProperty('--route-progress', String(progress ?? 0));
  routeNode.dataset.known = progress === null ? 'false' : 'true';
  if (!phaseNode.hidden) {
    phaseNode.textContent =
      labels.stages[phaseIndex] + (display.estimated ? ' · ' + labels.estimate : '');
  }
  const visible = phaseKnown ? visibleGate(flight, gates, observation, Date.now()) : null;
  // The gate is shown under its airport (see renderRouteMeta), not as a separate line.
  gateNode.hidden = true;
  gateNode.textContent = '';
  renderRouteMeta(locale, labels, visible, number);
  radioNode.hidden = observation.status !== 'live' || !frequencies.length;
  if (!radioNode.hidden) {
    const list = frequencies.map((value) => (value / 1e6).toFixed(3)).join(' / ');
    radioNode.textContent = labels.radio + ' · ' + list + ' MHz';
  }
  renderWeather(locale, shownFlight);
  renderStations(labels, shownFlight);
}

function schedule(delay) {
  clearTimeout(timer);
  if (!document.hidden) timer = setTimeout(update, delay);
}

// A report that cannot be read leaves only its own airport without weather.
async function loadWeather(airport, signal) {
  const now = Date.now();
  if (!airport || now - (reports.get(airport)?.fetchedAt ?? -Infinity) < WEATHER_INTERVAL) return;
  const metar = await fetchMetar(airport, signal).catch(() => null);
  if (signal.aborted) return;
  reports.set(airport, { fetchedAt: now, metar });
  render();
}

// The schedule changes rarely; a failed request keeps the flights read before.
async function loadSchedule(signal) {
  const now = Date.now();
  if (now - published.at < SCHEDULE_INTERVAL) return;
  const flights = await fetchSchedule(signal).catch(() => null);
  if (!signal.aborted) published = { at: now, flights: flights ?? published.flights };
}

async function update() {
  if (document.hidden || active) return;
  const request = new AbortController();
  const { signal } = request;
  active = request;
  const deadline = setTimeout(() => request.abort('timeout'), 12_000);
  try {
    let source;
    try {
      source = await fetchNetwork(signal);
    } catch (error) {
      if (signal.reason === 'hidden') return;
      failures++;
    }
    const now = Date.now();
    const next = observeNetwork(source, OWNER_CID, now);
    let coming = next.status === 'offline' ? observePrefile(source, OWNER_CID, now) : null;
    if (next.status === 'offline' && !coming) {
      await loadSchedule(signal);
      if (signal.reason === 'hidden') return;
      coming = nextOfSchedule(published.flights, now);
    }
    scheduled = coming;
    network = source ?? null;
    const placeFlight = next.status === 'live' ? next.data : scheduled;
    if (placeFlight)
      await fetchPlaces([placeFlight.departure, placeFlight.arrival], signal).catch(() => {});
    if (signal.reason === 'hidden') return;
    checked = true;
    if (source) failures = next.status === 'unavailable' ? failures + 1 : 0;
    if (Number.isFinite(next.time)) lastObservationTime = next.time;
    observation =
      next.status === 'unavailable' && lastObservationTime !== null
        ? { status: 'stale', time: lastObservationTime }
        : next;
    const fallback = estimateDeparturePhase(observation, stationary, now, previous);
    stationary = fallback.stationary;
    estimated = fallback.display;
    flight = null;
    gates = null;
    manual = null;
    clearTimeout(expirePhase);
    previous = observation.status === 'live' ? observation : null;
    frequencies = [];
    render();
    const weather = placeFlight
      ? [placeFlight.departure, placeFlight.arrival].map((code) => loadWeather(code, signal))
      : [];
    if (observation.status !== 'live') {
      await Promise.all(weather);
      return;
    }
    const phaseUpdate = readPublicFlight(signal)
      .then(async (value) => {
        if (
          signal.aborted ||
          !value ||
          value.callsign !== observation.data.callsign ||
          value.logon !== observation.data.logon
        )
          return;
        flight = value;
        render();
        const remaining = TELEMETRY_MAX_AGE - (Date.now() - value.telemetryTime);
        if (remaining > 0) expirePhase = setTimeout(render, remaining + 1);
        fetchManual(value.id, signal)
          .then((data) => {
            if (!signal.aborted) {
              manual = data;
              render();
            }
          })
          .catch(() => {});
        const activeGates = await readPublicGates(value.id, signal);
        if (!signal.aborted) {
          gates = activeGates;
          render();
        }
      })
      .catch(() => {});
    const radio = fetchRadio(observation.data, signal)
      .then((values) => {
        if (!signal.aborted) {
          frequencies = values;
          render();
        }
      })
      .catch(() => {});
    await Promise.all([radio, phaseUpdate, ...weather]);
  } finally {
    clearTimeout(deadline);
    active = null;
    schedule(
      signal.reason === 'hidden'
        ? 0
        : Math.min(POLL_INTERVAL * 2 ** Math.min(failures, 4), 300_000),
    );
  }
}

document.addEventListener('aviation:language', render);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(timer);
    active?.abort('hidden');
  } else {
    if (observation.status === 'live' && Date.now() - observation.time > LIVE_MAX_AGE) {
      observation = { status: 'stale', time: observation.time };
      stationary = null;
      estimated = null;
      render();
    }
    schedule(0);
  }
});
render();
schedule(0);
if (hoursStat)
  fetchPilotMinutes(pilotMinutes, AbortSignal.timeout(20_000))
    .then((minutes) => {
      if (minutes === null) return;
      pilotMinutes = minutes;
      render();
    })
    .catch(() => {});
