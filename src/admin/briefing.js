import { aircraftName } from '../data/aircraft-types.js';
import { flightTime, placeName } from '../data/airframe-words.js';
import { language, note } from './copy.js';

const DISPATCH = 'https://dispatch.simbrief.com/options/custom';
const text = {
  ru: {
    idle: 'Выберите рейс для подготовки.',
    empty: 'Пока нет рейсов для подготовки.',
    unknownFlights: 'Выберите рейс в разделе «Мои рейсы».',
    choose: 'Выберите рейс',
    ...{ ready: 'Готово', notReady: 'Не готово', unknown: 'Нет данных' },
    checks: {
      time: 'Время вылета как в расписании',
      type: 'Тип самолёта совпадает',
      passengers: 'Пассажиров в плане не меньше, чем билетов',
      registration: 'Бортовой номер совпадает',
      place: 'Самолёт стоит в аэропорту вылета',
      weights: 'Веса в пределах допустимых',
      fresh: 'План не старше суток',
      filed: 'План подан в VATSIM',
    },
    differ: (plan, flight) => `В плане ${plan}, в рейсе ${flight}.`,
    sold: (plan, flight) => `В плане ${plan}, билетов ${flight}.`,
    stands: (place) => `Стоит: ${place}.`,
    made: (time) => `Создан ${time}.`,
    facts: {
      ...{ route: 'Маршрут', level: 'Эшелон', block: 'Время в пути', alternate: 'Запасной' },
      ...{ distance: 'Расстояние', passengers: 'Пассажиров', index: 'Cost index' },
      ...{ ramp: 'Топливо на стоянке', burn: 'Топливо на полёт', zfw: 'Вес без топлива' },
      ...{ tow: 'Взлётный вес', ldw: 'Посадочный вес' },
    },
    ...{ limit: 'предел', nm: 'морских миль', kgs: 'кг', lbs: 'фунтов' },
  },
  en: {
    idle: 'Choose a flight to prepare.',
    empty: 'There are no flights to prepare.',
    unknownFlights: 'Choose a flight in My flights.',
    choose: 'Choose a flight',
    ...{ ready: 'Ready', notReady: 'Not ready', unknown: 'No data' },
    checks: {
      time: 'Departure time as in the schedule',
      type: 'The aircraft type is the same',
      passengers: 'Not fewer passengers in the plan than tickets',
      registration: 'The registration is the same',
      place: 'The aircraft stands at the departure airport',
      weights: 'Weights are within the limits',
      fresh: 'The plan is not older than a day',
      filed: 'The plan is filed in VATSIM',
    },
    differ: (plan, flight) => `${plan} in the plan, ${flight} in the flight.`,
    sold: (plan, flight) => `${plan} in the plan, ${flight} tickets.`,
    stands: (place) => `It stands at ${place}.`,
    made: (time) => `Created ${time}.`,
    facts: {
      ...{ route: 'Route', level: 'Cruise level', block: 'Block time', alternate: 'Alternate' },
      ...{ distance: 'Distance', passengers: 'Passengers', index: 'Cost index' },
      ...{ ramp: 'Ramp fuel', burn: 'Trip fuel', zfw: 'Zero-fuel weight' },
      ...{ tow: 'Take-off weight', ldw: 'Landing weight' },
    },
    ...{ limit: 'limit', nm: 'nm', kgs: 'kg', lbs: 'lb' },
  },
  it: {
    idle: 'Scegli un volo da preparare.',
    empty: 'Non ci sono voli da preparare.',
    unknownFlights: 'Scegli un volo in I miei voli.',
    choose: 'Scegli un volo',
    ...{ ready: 'Pronto', notReady: 'Non pronto', unknown: 'Nessun dato' },
    checks: {
      time: 'Ora di partenza come nell’orario',
      type: 'Il tipo di aereo coincide',
      passengers: 'Passeggeri nel piano non meno dei biglietti',
      registration: 'La registrazione coincide',
      place: 'L’aereo è all’aeroporto di partenza',
      weights: 'Pesi entro i limiti',
      fresh: 'Il piano ha meno di un giorno',
      filed: 'Il piano è inviato a VATSIM',
    },
    differ: (plan, flight) => `${plan} nel piano, ${flight} nel volo.`,
    sold: (plan, flight) => `${plan} nel piano, ${flight} biglietti.`,
    stands: (place) => `Si trova a ${place}.`,
    made: (time) => `Creato ${time}.`,
    facts: {
      ...{ route: 'Rotta', level: 'Livello di volo', block: 'Tempo di volo' },
      ...{ alternate: 'Alternato', distance: 'Distanza', passengers: 'Passeggeri' },
      ...{ index: 'Cost index', ramp: 'Carburante al parcheggio', burn: 'Carburante di rotta' },
      ...{ zfw: 'Peso senza carburante', tow: 'Peso al decollo', ldw: 'Peso all’atterraggio' },
    },
    ...{ limit: 'limite', nm: 'nm', kgs: 'kg', lbs: 'lb' },
  },
};
const errors = {
  pilot: 'briefingPilot',
  pilotMissing: 'briefingPilot',
  otherRoute: 'briefingRoute',
  'simbrief-user': 'briefingUser',
  'simbrief-down': 'briefingDown',
  'simbrief-unreadable': 'briefingUnreadable',
  notFound: 'scheduleClosed',
  closed: 'scheduleClosed',
};

function element(tag, className, ...content) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...content);
  return node;
}

// SimBrief with the values of the flight already in its form (DA-FR-205).
export function dispatchLink({ departsAt, departure, arrival, aircraft, registration, callsign }) {
  const time = new Date(departsAt);
  const day = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(time);
  const two = (value) => String(value).padStart(2, '0');
  const query = new URLSearchParams({
    ...{ orig: departure, dest: arrival, type: aircraft },
    date: two(time.getUTCDate()) + day.toUpperCase() + two(time.getUTCFullYear() % 100),
    ...{ deph: time.getUTCHours(), depm: time.getUTCMinutes() },
    ...(registration ? { reg: registration } : {}),
    ...(callsign ? { callsign } : {}),
  });
  return `${DISPATCH}?${query}`;
}

// «Подготовка к рейсу»: the plan of SimBrief and the list of readiness (DA-UC-57).
export function createBriefing(card, api, back) {
  const find = (name) => card.querySelector('[data-briefing-' + name + ']');
  const [form, tools, status, body, plan] = ['form', 'tools', 'status', 'body', 'plan'].map(find);
  let flightId = '';
  let data = null;
  let opener = null;
  let flights = null;
  let request = 0;
  const picker = find('picker');
  const selection = find('selection');
  const choose = find('choose');

  const moment = (value) =>
    new Intl.DateTimeFormat(language(), {
      ...{ dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23', timeZone: 'UTC' },
    }).format(value) + ' UTC';

  function detail({ code, state, plan: own, flight }, labels) {
    if (state === 'unknown') return '';
    if (code === 'fresh') return labels.made(moment(own));
    if (state === 'ready') return '';
    if (code === 'place') return labels.stands(placeName(own, language()));
    if (code === 'passengers') return labels.sold(own, flight);
    if (code === 'time') return labels.differ(moment(own), moment(flight));
    if (code === 'type') return labels.differ(aircraftName(own), aircraftName(flight));
    return code === 'registration' ? labels.differ(own, flight) : '';
  }

  function check(item, labels) {
    const row = element('li', '', element('strong', '', labels[item.state]));
    row.dataset.state = item.state;
    const more = detail(item, labels);
    row.append(
      element('span', '', labels.checks[item.code], ...(more ? [element('small', '', more)] : [])),
    );
    return row;
  }

  function facts(own, labels) {
    const count = new Intl.NumberFormat(language());
    const mass = (value) => `${count.format(value)} ${labels[own.units]}`;
    const limited = ([value, max]) =>
      value === null ? '' : mass(value) + (max ? `, ${labels.limit} ${mass(max)}` : '');
    const known = (value, format) => (value === null ? '' : format(value));
    const values = {
      route: own.route,
      level: known(own.altitude, (feet) => 'FL' + String(Math.round(feet / 100)).padStart(3, '0')),
      block: flightTime(own.blockMinutes * 60_000, language()),
      alternate: own.alternate && placeName(own.alternate, language()),
      distance: known(own.distance, (miles) => `${count.format(miles)} ${labels.nm}`),
      passengers: known(own.passengers, String),
      index: known(own.costIndex, String),
      ramp: known(own.fuel.ramp, mass),
      burn: known(own.fuel.burn, mass),
      zfw: limited(own.weights.zfw),
      tow: limited(own.weights.tow),
      ldw: limited(own.weights.ldw),
    };
    return Object.entries(values)
      .filter(([, value]) => value)
      .map(([name, value]) =>
        element('div', '', element('dt', '', labels.facts[name]), element('dd', '', value)),
      );
  }

  const eligible = ({ status }) => ['draft', 'scheduled', 'published'].includes(status);

  function renderIdle() {
    const labels = text[language()];
    const chosen = selection.value;
    const rows = flights?.filter(eligible) ?? [];
    rows.sort((a, b) => a.departsAt - b.departsAt);
    selection.replaceChildren(
      new Option(labels.choose, ''),
      ...rows.map(
        (flight) =>
          new Option(
            [
              flight.departure + ' → ' + flight.arrival,
              moment(flight.departsAt),
              aircraftName(flight.aircraft),
            ].join(' · '),
            flight.id,
          ),
      ),
    );
    selection.value = rows.some(({ id }) => id === chosen) ? chosen : '';
    choose.disabled = !selection.value;
    picker.hidden = !rows.length;
    find('hint').textContent =
      flights === null ? labels.unknownFlights : rows.length ? labels.idle : labels.empty;
    find('idle').hidden = Boolean(flightId);
  }

  function render() {
    renderIdle();
    if (!data) return;
    const labels = text[language()];
    const { flight } = data;
    const place = (code) => placeName(code, language());
    find('flight').textContent = [
      `${place(flight.departure)} → ${place(flight.arrival)}`,
      moment(flight.departsAt),
      aircraftName(flight.aircraft),
      flight.registration,
    ]
      .filter(Boolean)
      .join(' · ');
    find('create').href = dispatchLink(flight);
    find('checks').replaceChildren(...data.checks.map((item) => check(item, labels)));
    plan.hidden = !data.plan;
    if (!data.plan) return;
    find('facts').replaceChildren(...facts(data.plan, labels));
    find('pdf').hidden = !data.plan.pdf;
    if (data.plan.pdf) find('pdf').href = data.plan.pdf;
  }

  function show(loaded) {
    data = loaded;
    form.hidden = Boolean(data.pilot);
    tools.hidden = !data.pilot;
    body.hidden = false;
    form.elements.pilot.value = data.pilot;
    render();
  }

  async function run(payload, done) {
    const id = flightId;
    if (!id) return;
    const operation = ++request;
    const current = () => id === flightId && operation === request;
    card.inert = true;
    note(status, 'loading');
    try {
      const loaded = await api(
        '/admin/briefing' + (payload ? '' : '?flight=' + id),
        payload && { ...payload, id },
      );
      if (!current()) return;
      show(loaded);
      note(status, done || (loaded.pilot && !loaded.plan ? 'briefingNoPlan' : ''));
    } catch (error) {
      if (!current()) return;
      const code = errors[error.message] ?? (payload ? 'saveFailed' : 'partDown');
      note(status, code, error.details);
    } finally {
      if (current()) card.inert = false;
    }
  }

  function close() {
    request++;
    flightId = '';
    data = null;
    opener = null;
    for (const node of [form, tools, body, plan]) node.hidden = true;
    form.reset();
    find('flight').textContent = '';
    find('checks').replaceChildren();
    find('facts').replaceChildren();
    find('create').removeAttribute('href');
    find('pdf').removeAttribute('href');
    note(status, '');
    card.inert = false;
    selection.value = '';
    renderIdle();
  }

  find('close').addEventListener('click', () => {
    const previous = opener;
    close();
    back();
    // The list may have been drawn again since the press.
    const button = previous?.isConnected ? previous : document.querySelector('[data-schedule-add]');
    button?.focus();
  });
  selection.addEventListener('change', () => {
    choose.disabled = !selection.value;
  });
  picker.addEventListener('submit', (event) => {
    event.preventDefault();
    if (selection.value && !choose.disabled) open(selection.value);
  });
  find('take').addEventListener('click', () => run({ action: 'plan' }, 'saved'));
  find('change').addEventListener('click', () => {
    form.hidden = false;
    tools.hidden = true;
    form.elements.pilot.focus();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run({ action: 'pilot', pilot: form.elements.pilot.value });
  });

  async function open(id, button) {
    close();
    flightId = id;
    opener = button;
    renderIdle();
    card.scrollIntoView({ block: 'start' });
    const operation = request + 1;
    await run(null);
    if (id === flightId && operation === request)
      card.querySelector('h2').focus({ preventScroll: true });
  }

  return {
    render,
    close,
    reset() {
      flights = null;
      close();
    },
    setFlights(list) {
      flights = Array.isArray(list) ? list : null;
      if (
        flightId &&
        flights &&
        !flights.some((flight) => flight.id === flightId && eligible(flight))
      )
        close();
      else renderIdle();
    },
    open,
  };
}
