import { resolveCabinLayout } from '../data/cabin-layouts.js';
import { airportCity } from '../live-flight/city.js';
import { ownTickets, ticketForFlight } from './recovery.js';
import { fareRows, ticketView } from './ticket-view.js';

const labels = {
  ru: {
    keyFree: 'Свободно',
    keySelected: 'Выбрано',
    keyTaken: 'Занято',
    removing: 'Данные аккаунта удаляются. Повторите запрос удаления.',
    economy: 'Эконом',
    comfort: 'Комфорт',
    business: 'Бизнес',
    first: 'Первый',
    standard: 'Стандартное место',
    aisle: 'У прохода',
    window: 'У окна',
    exit: 'Ряд у выхода',
    extraLegroom: 'Больше места для ног',
    next: 'Далее',
    confirm: 'Подтвердить бронь',
    retry: 'Проверить бронь повторно',
    seat: 'Место',
    taken: 'Место уже занято',
    closed:
      'Регистрация закрыта. Она открывается, когда рейс запланирован, и закрывается, когда самолёт начинает движение.',
    currentTicket: 'Открыть билет на этот рейс',
    topPassengers: 'Топ пассажиров',
    topLead: 'Чем больше часов в небе с Денисом, тем выше ступень.',
    topFree: 'Место свободно',
    opening: 'Открываем регистрацию на этот рейс. Обычно это занимает меньше минуты.',
    hoursUnit: 'ч',
    noPlan: 'Регистрация закрыта: в сети VATSIM нет плана этого рейса.',
    changed: 'Рейс или схема салона изменились.',
    unsupported: 'Для этого рейса бронирование недоступно.',
    unavailable: 'Сервис бронирования недоступен. Попробуйте ещё раз.',
    auth: 'Войдите, чтобы забронировать место или открыть свой билет.',
    notFound: 'Билет не найден в вашем аккаунте.',
    alreadyBooked: 'У вас уже есть билет на этот рейс.',
    invalid: 'Проверьте введённые данные.',
    seatError: 'Выберите доступное место.',
    details: 'Укажите имя и фамилию или ник. Проверьте адрес почты, если указали его.',
    operation: 'Эта попытка уже использована. Откройте подтверждённый билет.',
    loading: 'Проверяем рейс…',
    pending: 'Проверяем бронирование…',
    passenger: 'Пассажир',
    choose: 'Выберите класс или место',
    uncertain: 'Ответ не получен. Нажмите повторно, чтобы проверить ту же бронь.',
  },
  en: {
    keyFree: 'Free',
    keySelected: 'Selected',
    keyTaken: 'Taken',
    removing: 'Account data removal is in progress. Retry the removal request.',
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'First',
    standard: 'Standard seat',
    aisle: 'Aisle',
    window: 'Window',
    exit: 'Exit row',
    extraLegroom: 'Extra legroom',
    next: 'Next',
    confirm: 'Confirm reservation',
    retry: 'Check the same reservation',
    seat: 'Seat',
    taken: 'Seat already taken',
    closed:
      'Registration is closed. It opens when a flight is planned and closes when the aircraft starts moving.',
    currentTicket: 'Open the ticket for this flight',
    topPassengers: 'Top passengers',
    topLead: 'The more hours in the sky with Denis, the higher the step.',
    topFree: 'Place available',
    opening: 'Opening registration for this flight. It usually takes less than a minute.',
    hoursUnit: 'h',
    noPlan: 'Registration is closed: VATSIM has no flight plan for this flight.',
    changed: 'The flight or cabin layout has changed.',
    unsupported: 'Reservation is unavailable for this flight.',
    unavailable: 'The reservation service is unavailable. Try again.',
    auth: 'Sign in to reserve a seat or open your ticket.',
    notFound: 'Ticket unavailable in your account.',
    alreadyBooked: 'You already have a ticket for this flight.',
    invalid: 'Check the details entered.',
    seatError: 'Choose an available seat.',
    details: 'Enter first and last name or a nickname. Check the email address if entered.',
    operation: 'This attempt has already been used. Open your confirmed ticket.',
    loading: 'Checking flight…',
    pending: 'Checking reservation…',
    passenger: 'Passenger',
    choose: 'Choose a class or seat',
    uncertain: 'No response received. Try again to check the same reservation.',
  },
  it: {
    keyFree: 'Libero',
    keySelected: 'Selezionato',
    keyTaken: 'Occupato',
    removing: 'Eliminazione dei dati in corso. Ripeti la richiesta di eliminazione.',
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'Prima',
    standard: 'Posto standard',
    aisle: 'Corridoio',
    window: 'Finestrino',
    exit: 'Fila di uscita',
    extraLegroom: 'Più spazio per le gambe',
    next: 'Avanti',
    confirm: 'Conferma la prenotazione',
    retry: 'Verifica la stessa prenotazione',
    seat: 'Posto',
    taken: 'Posto già occupato',
    closed:
      'Registrazione chiusa. Si apre quando il volo è pianificato e si chiude quando l’aereo inizia a muoversi.',
    currentTicket: 'Apri il biglietto di questo volo',
    topPassengers: 'Migliori passeggeri',
    topLead: 'Più ore in cielo con Denis, più alto il gradino.',
    topFree: 'Posto libero',
    opening: 'Stiamo aprendo la registrazione per questo volo. Di solito serve meno di un minuto.',
    hoursUnit: 'h',
    noPlan: 'Registrazione chiusa: su VATSIM non c’è il piano di questo volo.',
    changed: 'Il volo o la cabina sono cambiati.',
    unsupported: 'La prenotazione non è disponibile per questo volo.',
    unavailable: 'Il servizio di prenotazione non è disponibile. Riprova.',
    auth: 'Accedi per prenotare un posto o aprire il tuo biglietto.',
    notFound: 'Biglietto non disponibile nel tuo account.',
    alreadyBooked: 'Hai già un biglietto per questo volo.',
    invalid: 'Verifica i dati inseriti.',
    seatError: 'Scegli un posto disponibile.',
    details:
      'Inserisci nome e cognome oppure un soprannome. Verifica l’indirizzo email se inserito.',
    operation: 'Questo tentativo è già stato utilizzato. Apri il biglietto confermato.',
    loading: 'Verifica del volo…',
    pending: 'Verifica della prenotazione…',
    passenger: 'Passeggero',
    choose: 'Scegli una classe o un posto',
    uncertain: 'Risposta non ricevuta. Riprova per verificare la stessa prenotazione.',
  },
};

// Version of docs/PRIVACY_POLICY.md accepted by signing in (DA-FR-133).
const POLICY_VERSION = '2.0';

const root = document.querySelector('[data-booking-root]');
const status = root.querySelector('[data-booking-status]');
const login = root.querySelector('[data-booking-login]');
const consent = root.querySelector('[data-ranking-notice]');
const form = root.querySelector('[data-booking-form]');
const ticketNode = root.querySelector('[data-booking-ticket]');
const showTicket = ticketView(ticketNode);
const listNode = root.querySelector('[data-booking-tickets]');
const mine = root.querySelector('[data-booking-mine]');
// Only on the home page: the block under the flight status (DA-FR-153).
const docked = document.querySelector('#booking-block');
const topNode = root.querySelector('[data-top-passengers]');
const review = root.querySelector('[data-booking-review]');
const next = root.querySelector('[data-booking-next]');
const back = root.querySelector('[data-booking-back]');
const map = root.querySelector('[data-booking-map]');
const inputs = form.elements;
const steps = [...form.querySelectorAll('[data-booking-step]')];
const progress = [...form.querySelectorAll('.booking-steps li')];
let endpoint;
let account = null;
let generation = 0;
let message = 'loading';
let busy = false;
let step = 0;
let itinerary = null;
let taken = new Set();
let fare = null;
let pending = null;
let uncertain = false;
let ticket = null;
let tickets = [];
let journeys = [];
let top = null;
let recoverable = false;

const locale = () =>
  Object.hasOwn(labels, document.documentElement.lang) ? document.documentElement.lang : 'ru';
const copy = () => labels[locale()];
const layout = () => resolveCabinLayout(itinerary?.aircraft);

function node(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// The service reads a new plan once a minute: until then registration is opening, not closed.
const PLAN_RETRY = 20_000;
const beforeOpening = ['closed', 'noPlan'];
function statusText(id) {
  message = id;
  const shown = docked?.dataset.flight === 'planned' && beforeOpening.includes(id) ? 'opening' : id;
  status.textContent = shown ? (copy()[shown] ?? copy().unavailable) : '';
}

function listRows(list, values) {
  list.replaceChildren(
    ...values.map(([label, text]) => {
      const row = node('div');
      row.append(node('dt', label), node('dd', text));
      return row;
    }),
  );
}

function routeText(flight) {
  return flight.callsign + ' · ' + flight.departure + ' → ' + flight.arrival;
}

function routeStrip(flight) {
  const strip = node('div', '', 'pass-route');
  const end = (code) => {
    const box = node('div');
    box.append(node('b', code), node('span', airportCity(code, locale())));
    return box;
  };
  const line = node('i');
  line.setAttribute('aria-hidden', 'true');
  strip.append(end(flight.departure), line, end(flight.arrival));
  return strip;
}

function renderTicket() {
  showTicket(ticket, locale(), journeys);
}

// Pilot wings for one step of the podium; the metal comes from the style of the step.
function wings(place) {
  const badge = node('span', '', 'podium-wings');
  badge.setAttribute('aria-hidden', 'true');
  const wing =
    '<path d="M100 27C118 15 140 11 158 13 150 25 126 32 102 35Z"/>' +
    '<path d="M103 38C120 36 134 32 148 28 140 40 122 46 102 47Z"/>' +
    '<path d="M101 50C113 50 124 47 134 43 127 54 113 59 97 58Z"/>';
  badge.innerHTML =
    `<svg viewBox="0 0 160 76"><defs><linearGradient id="podium-metal-${place}" x2="0" y2="1">` +
    '<stop class="metal-high"/><stop class="metal-mid" offset=".5"/>' +
    '<stop class="metal-low" offset="1"/></linearGradient></defs>' +
    `<g fill="url(#podium-metal-${place})">${wing}<g transform="matrix(-1 0 0 1 160 0)">${wing}</g>` +
    '<circle cx="80" cy="38" r="27"/></g><circle class="podium-ring" cx="80" cy="38" r="21"/>' +
    '<path class="podium-star" d="M80 22l4.7 10.1 11 1.3-8.1 7.5 2.2 10.9-9.8-5.5-9.8 5.5 ' +
    '2.2-10.9-8.1-7.5 11-1.3z"/></svg>';
  return badge;
}

// The podium is drawn again only when its content changes, so its light runs once.
let drawnTop = '';
function renderTop() {
  const drawn = JSON.stringify([top, locale()]);
  if (drawn === drawnTop) return;
  drawnTop = drawn;
  topNode.hidden = !top;
  if (!top) {
    topNode.replaceChildren();
    return;
  }
  const text = copy();
  const hours = new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 });
  const rows = node('ol', '', 'podium');
  for (let place = 1; place <= 3; place++) {
    const item = top[place - 1];
    const row = node('li');
    row.dataset.place = place;
    const holder = node('div', '', 'podium-holder');
    if (item)
      holder.append(
        node('b', item.nickname),
        node('span', item.tier),
        node('strong', hours.format(item.durationMs / 3600_000) + ' ' + text.hoursUnit),
      );
    else {
      row.dataset.free = '';
      holder.append(node('b', text.topFree));
    }
    // The list itself tells the place to a screen reader.
    const block = node('span', String(place), 'podium-step');
    block.setAttribute('aria-hidden', 'true');
    row.append(wings(place), holder, block);
    rows.append(row);
  }
  topNode.replaceChildren(
    node('h3', text.topPassengers),
    node('p', text.topLead, 'podium-lead'),
    rows,
  );
}

async function loadTop() {
  try {
    const data = await api('/leaderboard', undefined, null);
    top = Array.isArray(data?.passengers) ? data.passengers : null;
  } catch {
    top = null;
  }
  render();
}

// The list of tickets is in the cabinet; here only the ticket for the offered flight (DA-SC-11).
function renderTickets() {
  mine.hidden = !account;
  const current = account && recoverable ? ticketForFlight(tickets, itinerary?.id) : null;
  listNode.hidden = !current;
  listNode.replaceChildren();
  if (!current) return;
  const button = node('button', copy().currentTicket, 'button primary');
  button.type = 'button';
  button.dataset.ticketReference = current.reference;
  listNode.append(button);
}

async function loadTickets(id) {
  try {
    const data = await api('/account');
    // DA-FR-133: signing in accepts the policy; record the version once.
    if (data.consentVersion !== POLICY_VERSION)
      await api('/account/consent', { version: POLICY_VERSION }).catch(() => {});
    if (id !== generation) return;
    tickets = ownTickets(data);
    journeys = Array.isArray(data.journeys) ? data.journeys : [];
  } catch {
    if (id !== generation) return;
    tickets = [];
    journeys = [];
  }
  render();
}

function drawSeatChoices() {
  const text = copy();
  const current = inputs.seat.value;
  inputs.seat.replaceChildren(new Option(text.choose, ''));
  const section = layout()?.sections.find(({ cabin }) => cabin === inputs.cabin.value);
  map.replaceChildren();
  if (!section) return;
  const viewport = node('div', '', 'cabin-viewport');
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', text.seat);
  const diagram = node('div', '', 'cabin-diagram');
  const fuselage = node('div', '', 'cabin-fuselage');
  fuselage.style.setProperty(
    '--cabin-columns',
    section.rows[0].blocks.map((block) => block.length + 'fr').join(' '),
  );
  for (const row of section.rows) {
    if (row.exit) fuselage.append(node('p', text.exit, 'cabin-exit'));
    const line = node('div', '', 'cabin-row');
    line.dataset.cabinClass = section.cabin;
    for (const block of row.blocks) {
      const group = node('div', '', 'cabin-seat-group');
      for (const seat of block) {
        const occupied = taken.has(seat.id);
        const description = [
          seat.id,
          ...seat.attributes.map((id) => text[id]),
          ...(occupied ? [text.taken] : []),
        ].join(' · ');
        const option = new Option(description, seat.id);
        option.disabled = occupied;
        inputs.seat.append(option);
        const button = node('button', seat.id, 'cabin-seat');
        button.type = 'button';
        button.value = seat.id;
        button.disabled = occupied;
        button.setAttribute('aria-label', description);
        button.setAttribute('aria-pressed', String(current === seat.id && !occupied));
        group.append(button);
      }
      line.append(group);
    }
    fuselage.append(line);
  }
  if ([...inputs.seat.options].some((option) => option.value === current && !option.disabled))
    inputs.seat.value = current;
  diagram.append(fuselage);
  viewport.append(diagram);
  const key = node('ul', '', 'cabin-key');
  for (const [id, label] of [
    ['free', text.keyFree],
    ['selected', text.keySelected],
    ['taken', text.keyTaken],
  ]) {
    const item = node('li', label);
    item.dataset.key = id;
    key.append(item);
  }
  map.append(key, viewport);
}

function render() {
  const text = copy();
  if (docked) docked.hidden = [undefined, 'none'].includes(docked.dataset.flight);
  const visible = Boolean(account && itinerary && !ticket);
  form.hidden = !visible;
  login.hidden = !endpoint || Boolean(account);
  consent.hidden = login.hidden;
  login.disabled = busy;
  next.disabled = busy;
  back.hidden = step === 0;
  back.disabled = busy || uncertain;
  next.textContent = uncertain ? text.retry : step === 3 ? text.confirm : text.next;
  statusText(message);
  for (const [index, panel] of steps.entries()) {
    panel.hidden = index !== step;
    if (index === step) progress[index].setAttribute('aria-current', 'step');
    else progress[index].removeAttribute('aria-current');
  }
  const nickname = inputs.identity.value === 'nickname';
  form.querySelector('[data-full-name]').hidden = nickname;
  form.querySelector('[data-nickname]').hidden = !nickname;
  if (visible) {
    root.querySelector('[data-booking-route]').replaceChildren(routeStrip(itinerary));
    if (fare)
      listRows(review, [
        [text.seat, inputs.seat.value + ' · ' + text[inputs.cabin.value]],
        [
          text.passenger,
          nickname ? inputs.nickname.value : inputs.first.value + ' ' + inputs.last.value,
        ],
        ...fareRows(fare, locale()),
      ]);
  }
  renderTicket();
  renderTickets();
  renderTop();
}

function goTo(index) {
  step = index;
  render();
  if (index === 1) drawSeatChoices();
  if (index === 3) next.focus();
  else steps[index].querySelector('select, input').focus();
}

async function api(path, data, user = account) {
  const headers = {};
  if (user) headers.authorization = 'Bearer ' + (await user.getIdToken());
  if (data) headers['content-type'] = 'application/json';
  const response = await fetch(endpoint + path, {
    method: data ? 'POST' : 'GET',
    headers,
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error);
    error.known = response.status < 500;
    throw error;
  }
  return result;
}

async function loadFlight(id) {
  const data = await api('/availability', undefined, null);
  if (id !== generation) return;
  const resolved = resolveCabinLayout(data.itinerary?.aircraft);
  if (
    !resolved ||
    resolved.family !== data.itinerary.family ||
    resolved.version !== data.itinerary.version
  )
    throw new Error('unsupported');
  const previous = inputs.cabin.value;
  itinerary = data.itinerary;
  taken = new Set(data.taken);
  inputs.cabin.replaceChildren(new Option(copy().choose, ''));
  for (const { cabin } of resolved.sections) inputs.cabin.append(new Option(copy()[cabin], cabin));
  inputs.cabin.value = resolved.sections.some(({ cabin }) => cabin === previous) ? previous : '';
}

function displayMessage(error) {
  const code = error.message === 'seat' ? 'seatError' : error.message;
  return Object.hasOwn(copy(), code) ? code : 'unavailable';
}

map.addEventListener('click', (event) => {
  const button = event.target.closest('.cabin-seat');
  if (button && !button.disabled) {
    inputs.seat.value = button.value;
    inputs.seat.dispatchEvent(new Event('change'));
  }
});
inputs.seat.addEventListener('change', () => {
  map.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
  for (const button of map.querySelectorAll('button')) {
    if (button.value === inputs.seat.value) button.setAttribute('aria-pressed', 'true');
  }
});
inputs.cabin.addEventListener('change', () => {
  inputs.seat.value = '';
});
inputs.identity.addEventListener('change', render);
back.addEventListener('click', () => {
  if (uncertain) return;
  pending = null;
  fare = null;
  goTo(step - 1);
});

function selectInput() {
  return {
    flight: itinerary.id,
    family: itinerary.family,
    version: itinerary.version,
    departure: itinerary.departure,
    arrival: itinerary.arrival,
    cabin: inputs.cabin.value,
    seat: inputs.seat.value,
  };
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || !account || !itinerary) return;
  if (step < 2) {
    const control = step === 0 ? inputs.cabin : inputs.seat;
    if (!control.value) {
      statusText('seatError');
      control.focus();
    } else {
      statusText('');
      goTo(step + 1);
    }
    return;
  }
  if (step === 2) {
    if (!inputs.email.reportValidity()) return;
    const named = inputs.identity.value === 'name';
    if (
      named
        ? !inputs.first.value.trim() || !inputs.last.value.trim()
        : !inputs.nickname.value.trim()
    ) {
      statusText('details');
      return;
    }
  }
  const id = generation;
  busy = true;
  statusText('pending');
  render();
  let reviewReady = false;
  try {
    if (step === 2) {
      const quote = await api('/quote', selectInput());
      if (id !== generation) return;
      fare = quote;
      pending = {
        ...selectInput(),
        operation: crypto.randomUUID(),
        email: inputs.email.value,
        ...(inputs.identity.value === 'name'
          ? { first: inputs.first.value, last: inputs.last.value }
          : { nickname: inputs.nickname.value }),
      };
      statusText('');
      recoverable = false;
      goTo(3);
      reviewReady = true;
    } else {
      const receipt = await api('/reservations', pending);
      if (id !== generation) return;
      ticket = receipt;
      form.reset();
      pending = null;
      uncertain = false;
      recoverable = false;
      statusText('');
      render();
      ticketNode.focus();
      loadTickets(id);
    }
  } catch (error) {
    if (id !== generation) return;
    if (step === 3 && !error.known) {
      uncertain = true;
      statusText('uncertain');
    } else {
      uncertain = false;
      statusText(displayMessage(error));
      if (['alreadyBooked', 'operation'].includes(error.message)) {
        recoverable = true;
        loadTickets(id);
      }
      if (['taken', 'changed', 'closed', 'noPlan'].includes(error.message)) {
        pending = null;
        fare = null;
        try {
          await loadFlight(id);
          if (id !== generation) return;
          goTo(error.message === 'taken' ? 1 : 0);
        } catch {
          if (id !== generation) return;
          itinerary = null;
        }
      }
    }
  } finally {
    if (id === generation) {
      busy = false;
      render();
      if (reviewReady) next.focus();
    }
  }
});

listNode.addEventListener('click', (event) => {
  const reference = event.target.closest('button')?.dataset.ticketReference;
  const chosen = tickets.find((item) => item.reference === reference);
  if (busy || !chosen) return;
  ticket = chosen;
  statusText('');
  render();
  ticketNode.focus();
});

document.addEventListener('aviation:language', () => {
  for (const option of inputs.cabin.options)
    option.textContent = copy()[option.value] ?? copy().choose;
  if (step === 1) drawSeatChoices();
  render();
});

// DA-FR-153: the block follows the flight status. A finished flight leaves no form behind, and
// registration that opens while the page is open is read without a reload.
let planRetry = 0;
async function followFlight() {
  clearTimeout(planRetry);
  const flight = docked.dataset.flight;
  if (flight === 'none' && !busy) {
    itinerary = null;
    ticket = null;
    pending = null;
    fare = null;
    uncertain = false;
    recoverable = false;
    step = 0;
  }
  render();
  if (!['open', 'planned'].includes(flight) || !account || itinerary || ticket || busy) return;
  const id = generation;
  try {
    await loadFlight(id);
    if (id === generation) statusText('');
  } catch (error) {
    if (id === generation) statusText(displayMessage(error));
  }
  if (id !== generation) return;
  render();
  waitForPlan();
}

// Registration of a just filed plan opens within a minute (DA-FR-156).
function waitForPlan() {
  clearTimeout(planRetry);
  if (docked?.dataset.flight === 'planned' && beforeOpening.includes(message))
    planRetry = setTimeout(followFlight, PLAN_RETRY);
}
if (docked) document.addEventListener('aviation:flight', followFlight);

async function start() {
  render();
  // The block is on the home page and on tickets/, so the address starts from the site root (#200).
  const address = new URL(document.body.dataset.siteRoot + 'booking-config.json', location.href);
  const config = await fetch(address, { cache: 'no-store' }).then((response) => response.json());
  if (!config.apiBase) throw new Error();
  const url = new URL(config.apiBase);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new Error();
  endpoint = url.href.replace(/\/$/, '');
  loadTop();
  const [app, sdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js'),
  ]);
  const firebase = app.getApps().length
    ? app.getApp()
    : app.initializeApp({
        apiKey: 'AIzaSyDNhB8EMckVFlh3r2hSJr9KRZv6Pjlv65w',
        authDomain: 'denis-komarov---aviation.firebaseapp.com',
        projectId: 'denis-komarov---aviation',
        appId: '1:700960122590:web:6dd66719232e8aaa35c44f',
        messagingSenderId: '700960122590',
      });
  const auth = sdk.getAuth(firebase);
  login.addEventListener('click', () => {
    const provider = new sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    login.disabled = true;
    sdk
      .signInWithPopup(auth, provider)
      .catch(() => statusText('auth'))
      .finally(() => {
        login.disabled = false;
      });
  });
  sdk.onAuthStateChanged(auth, async (user) => {
    const id = ++generation;
    account = user;
    busy = false;
    itinerary = null;
    ticket = null;
    tickets = [];
    journeys = [];
    recoverable = false;
    pending = null;
    fare = null;
    uncertain = false;
    step = 0;
    form.reset();
    statusText(user ? 'loading' : 'auth');
    render();
    if (!user) return;
    loadTickets(id);
    try {
      await loadFlight(id);
      if (id === generation) statusText('');
    } catch (error) {
      if (id === generation) statusText(displayMessage(error));
    }
    if (id !== generation) return;
    render();
    waitForPlan();
  });
}

start().catch(() => {
  endpoint = null;
  statusText('unavailable');
  render();
});
