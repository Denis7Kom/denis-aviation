import { OWNER_CID, LIVE_MAX_AGE, POLL_INTERVAL, observeNetwork, weatherContext } from './state.js';
import { WEATHER_INTERVAL, fetchNetwork, fetchRadio, fetchMetar } from './sources.js';
import { decodeMetar } from './weather.js';
import {
  PHASES,
  estimateDeparturePhase,
  visibleGate,
  stationaryArrival,
  phasePermitsBooking,
  TELEMETRY_MAX_AGE,
} from '../flight-lifecycle/phase.js';
import { readPublicFlight, readPublicGates } from '../flight-lifecycle/store.js';
import pilotHours from './pilot-hours.json';
import { createCabinPreview } from './cabin-map.js';
import { trackPlan, estimatedArrival, actualArrival, delayMinutes } from './eta.js';

const root = document.querySelector('#live-flight');
const statusNode = root.querySelector('[data-flight-status]');
const timeNode = root.querySelector('[data-flight-time]');
const details = root.querySelector('[data-flight-details]');
const radioNode = root.querySelector('[data-flight-radio]');
const hoursNode = root.querySelector('[data-pilot-hours]');
const phaseNode = root.querySelector('[data-flight-phase]');
const gateNode = root.querySelector('[data-flight-gate]');
const weatherNode = root.querySelector('[data-flight-weather]');
const reserveLink = root.querySelector('[data-live-reserve]');
const renderCabin = createCabinPreview(root.querySelector('[data-flight-cabin]'));
const copy = {
  ru: {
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
    phase: 'Этап полёта',
    gate: ['Гейт вылета', 'Ожидаемый гейт прилёта', 'Гейт прилёта'],
    live: 'В сети',
    offline: 'Вне сети',
    stale: 'Данные устарели',
    unavailable: 'Данные недоступны',
    pilotTime: 'Время в пилотских сессиях VATSIM',
    hour: 'ч',
    minute: 'мин',
    sample: 'Снимок',
    phaseEstimate: 'Этап полёта оценочный',
    filedDuration: 'Время по плану',
    plannedDeparture: 'Плановое отправление',
    plannedArrival: 'Плановое прибытие',
    estimatedArrival: 'Расчётное прибытие (оценка)',
    actualArrival: 'Фактическое прибытие',
    arrivalDelay: 'Задержка относительно плана',
    callsign: 'Позывной',
    aircraft: 'Самолёт',
    pair: 'Маршрут полёта',
    route: 'Маршрут по плану',
    altitude: 'Высота',
    speed: 'Путевая скорость',
    heading: 'Курс',
    coordinates: 'Позиция',
    logon: 'Подключение',
    radio: 'Радиочастота',
    departure: 'Погода вылета',
    arrival: 'Погода прилёта',
    observed: 'Наблюдение',
    weatherPending: 'Загрузка наблюдения',
    networkTime: 'Обновление VATSIM',
    condition: [
      'Ясно',
      'Переменная облачность',
      'Облачно',
      'Туман',
      'Дождь',
      'Снег',
      'Град',
      'Гроза',
      'Осадки',
    ],
  },
  en: {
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
    phase: 'Flight phase',
    gate: ['Departure gate', 'Planned arrival gate', 'Arrival gate'],
    live: 'Online',
    offline: 'Offline',
    stale: 'Stale data',
    unavailable: 'Data unavailable',
    pilotTime: 'Time in VATSIM pilot sessions',
    hour: 'h',
    minute: 'min',
    sample: 'Snapshot',
    phaseEstimate: 'Estimated flight phase',
    filedDuration: 'Filed duration',
    plannedDeparture: 'Planned departure',
    plannedArrival: 'Planned arrival',
    estimatedArrival: 'Estimated arrival (estimate)',
    actualArrival: 'Actual arrival',
    arrivalDelay: 'Delay against first plan',
    callsign: 'Callsign',
    aircraft: 'Aircraft',
    pair: 'Airports',
    route: 'Filed route',
    altitude: 'Altitude',
    speed: 'Ground speed',
    heading: 'Heading',
    coordinates: 'Position',
    logon: 'Connected',
    radio: 'Radio frequency',
    departure: 'Departure weather',
    arrival: 'Arrival weather',
    observed: 'Observation',
    weatherPending: 'Loading observation',
    networkTime: 'VATSIM update',
    condition: [
      'Clear',
      'Partly cloudy',
      'Cloudy',
      'Fog',
      'Rain',
      'Snow',
      'Hail',
      'Thunderstorm',
      'Precipitation',
    ],
  },
  it: {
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
    phase: 'Fase di volo',
    gate: ['Gate di partenza', 'Gate di arrivo previsto', 'Gate di arrivo'],
    live: 'Online',
    offline: 'Offline',
    stale: 'Dati obsoleti',
    unavailable: 'Dati non disponibili',
    pilotTime: 'Tempo nelle sessioni VATSIM da pilota',
    hour: 'h',
    minute: 'min',
    sample: 'Rilevazione',
    phaseEstimate: 'Fase di volo stimata',
    filedDuration: 'Durata pianificata',
    plannedDeparture: 'Partenza pianificata',
    plannedArrival: 'Arrivo pianificato',
    estimatedArrival: 'Arrivo stimato (stima)',
    actualArrival: 'Arrivo effettivo',
    arrivalDelay: 'Ritardo rispetto al primo piano',
    callsign: 'Nominativo',
    aircraft: 'Aeromobile',
    pair: 'Aeroporti',
    route: 'Rotta depositata',
    altitude: 'Quota',
    speed: 'Velocità al suolo',
    heading: 'Prua',
    coordinates: 'Posizione',
    logon: 'Connesso',
    radio: 'Frequenza radio',
    departure: 'Meteo alla partenza',
    arrival: 'Meteo all’arrivo',
    observed: 'Osservazione',
    weatherPending: 'Caricamento osservazione',
    networkTime: 'Aggiornamento VATSIM',
    condition: [
      'Sereno',
      'Parzialmente nuvoloso',
      'Nuvoloso',
      'Nebbia',
      'Pioggia',
      'Neve',
      'Grandine',
      'Temporale',
      'Precipitazioni',
    ],
  },
};
const conditions = [
  'clear',
  'partlyCloudy',
  'cloudy',
  'fog',
  'rain',
  'snow',
  'hail',
  'storm',
  'precipitation',
];
const symbols = ['☀', '⛅', '☁', '≋', '🌧', '❄', '◈', '⚡', '🌧'];

let observation = { status: 'unavailable' };
let previous = null;
let context = null;
let frequencies = [];
let weather = null;
let weatherCache = null;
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
  const sampleTime = Date.parse(pilotHours.observedAt);
  hoursNode.hidden = !Number.isSafeInteger(pilotHours.pilotMinutes) || !Number.isFinite(sampleTime);
  if (!hoursNode.hidden) {
    hoursNode.querySelector('[data-hours-label]').textContent = labels.pilotTime;
    hoursNode.querySelector('strong').textContent = duration(pilotHours.pilotMinutes);
    const sample = hoursNode.querySelector('time');
    sample.textContent = labels.sample + ' · ' + timestamp(sampleTime, locale);
    sample.dateTime = pilotHours.observedAt;
  }
  const number = (value, units) => (value === null ? '' : format.format(value) + units);
  statusNode.dataset.state = observation.status;
  if (statusNode.textContent !== labels[observation.status])
    statusNode.textContent = labels[observation.status];
  timeNode.hidden = !Number.isFinite(observation.time);
  if (!timeNode.hidden) {
    timeNode.textContent = labels.networkTime + ' · ' + timestamp(observation.time, locale);
    timeNode.dateTime = new Date(observation.time).toISOString();
  }

  details.hidden = observation.status !== 'live';
  if (!details.hidden) {
    const data = observation.data;
    const fields = {
      callsign: data.callsign,
      aircraft: data.aircraft,
      pair:
        data.departure && data.arrival
          ? data.departure + ' → ' + data.arrival
          : data.departure || data.arrival || '',
      altitude: number(data.altitude, ' ft'),
      speed: number(data.speed, ' kt'),
      heading: number(data.heading, '°'),
      coordinates:
        data.latitude === null || data.longitude === null
          ? ''
          : data.latitude.toFixed(3) + ' / ' + data.longitude.toFixed(3),
      logon: data.logon === null ? '' : timestamp(data.logon, locale),
      route: data.route,
      filedDuration: data.filedDuration === null ? '' : duration(data.filedDuration),
      ...arrivalFields(data, locale, labels),
    };
    for (const [field, value] of Object.entries(fields)) {
      const row = details.querySelector('[data-telemetry="' + field + '"]');
      row.hidden = !value;
      row.querySelector('dt').textContent = labels[field];
      row.querySelector('dd').textContent = value;
    }
  }

  renderCabin(observation, locale);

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
  reserveLink.hidden = !phaseKnown || !phasePermitsBooking(flight, Date.now());
  const phaseIndex = PHASES.indexOf(display?.phase);
  phaseNode.hidden = observation.status !== 'live' || phaseIndex < 1;
  if (!phaseNode.hidden) {
    phaseNode.textContent =
      display.phase === 'pushback'
        ? labels.stages[phaseIndex]
        : labels.phase +
          ' · ' +
          labels.stages[phaseIndex] +
          (display.estimated ? ' · ' + labels.estimate : '');
  }
  const visible = phaseKnown ? visibleGate(flight, gates, observation, Date.now()) : null;
  gateNode.hidden = !visible;
  if (visible) {
    gateNode.textContent =
      labels.gate[['departure', 'planned', 'actual'].indexOf(visible.kind)] +
      ' · ' +
      visible.airport +
      ' / ' +
      visible.gate;
  }
  radioNode.hidden = observation.status !== 'live' || !frequencies.length;
  if (!radioNode.hidden) {
    const list = frequencies.map((value) => (value / 1e6).toFixed(3)).join(' / ');
    radioNode.textContent = labels.radio + ' · ' + list + ' MHz';
  }

  weatherNode.hidden = observation.status !== 'live' || !context;
  if (weatherNode.hidden) return;
  weatherNode.querySelector('h3').textContent = labels[context.side] + ' · ' + context.airport;
  weatherNode.querySelector('[data-weather-estimate]').textContent = labels.phaseEstimate;
  const icon = weatherNode.querySelector('[data-weather-icon]');
  const label = weatherNode.querySelector('[data-weather-summary]');
  const time = weatherNode.querySelector('time');
  const index = conditions.indexOf(weather?.condition);
  icon.textContent = index >= 0 ? symbols[index] : '';
  const temp = weather?.temperature == null ? '' : number(weather.temperature, ' °C');
  const parts = [index >= 0 ? labels.condition[index] : '', temp];
  if (weather?.precipitation && weather.precipitation !== weather.condition) {
    parts.push(labels.condition[conditions.indexOf(weather.precipitation)]);
  }
  label.textContent = !weather
    ? labels.weatherPending
    : weather.status === 'current'
      ? parts.filter(Boolean).join(' · ') || labels.unavailable
      : labels[weather.status];
  time.hidden = !Number.isFinite(weather?.time);
  if (!time.hidden) {
    time.dateTime = new Date(weather.time).toISOString();
    time.textContent = labels.observed + ' · ' + timestamp(weather.time, locale);
  }
}

function schedule(delay) {
  clearTimeout(timer);
  if (!document.hidden) timer = setTimeout(update, delay);
}

async function weatherFor(signal) {
  if (!context) return null;
  const { airport } = context;
  const now = Date.now();
  if (weatherCache?.airport !== airport || now - weatherCache.fetchedAt >= WEATHER_INTERVAL) {
    let metar;
    try {
      metar = await fetchMetar(airport, signal);
    } catch (error) {
      if (!signal.aborted) weatherCache = { airport, fetchedAt: now, metar: null };
      throw error;
    }
    if (signal.aborted) return null;
    weatherCache = { airport, fetchedAt: now, metar };
  }
  return decodeMetar(weatherCache.metar, airport, Date.now());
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
    if (signal.reason === 'hidden') return;
    if (source) failures = next.status === 'unavailable' ? failures + 1 : 0;
    if (Number.isFinite(next.time)) lastObservationTime = next.time;
    observation =
      next.status === 'unavailable' && lastObservationTime !== null
        ? { status: 'stale', time: lastObservationTime }
        : next;
    const previousAirport = context?.airport;
    context = weatherContext(observation, previous, context);
    const fallback = estimateDeparturePhase(observation, stationary, now, previous);
    stationary = fallback.stationary;
    estimated = fallback.display;
    flight = null;
    gates = null;
    clearTimeout(expirePhase);
    previous = observation.status === 'live' ? observation : null;
    frequencies = [];
    if (!context || context.airport !== previousAirport) weather = null;
    render();
    if (observation.status !== 'live') return;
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
    const metar = weatherFor(signal)
      .then((value) => {
        if (!signal.aborted) {
          weather = value;
          render();
        }
      })
      .catch(() => {
        if (signal.reason !== 'hidden') {
          weather = { status: 'unavailable' };
          render();
        }
      });
    await Promise.all([radio, metar, phaseUpdate]);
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
      context = null;
      stationary = null;
      estimated = null;
      render();
    }
    schedule(0);
  }
});
render();
schedule(0);
