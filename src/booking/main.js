import { resolveCabinLayout } from '../data/cabin-layouts.js';
import { aircraftMark } from '../pages/fleet-links.js';
import { airportCity } from '../live-flight/city.js';
import { ownTickets, passengerName, ticketForFlight } from './recovery.js';
import { notifyTicketChange, listenTicketChanges } from './own-flights.js';
import { homeFlightId } from './home-action.js';
import { formArc, formBars, formPlate } from './boarding-pass.js';
import { createSeatMap, findSeat, seatFacts } from './seat-map.js';
import {
  dropTicket,
  loadMotion,
  printPass,
  scanTicket,
  signPass,
  still,
  tearTicket,
  turnLetters,
} from './ticket-motion.js';
import { ticketFinish, ticketView } from './ticket-view.js';
import { CABIN_DETAIL_POLICY, POLICY_VERSION } from '../data/policy-version.js';
import { skyclubPoints } from '../data/skyclub-points.js';
import { skyclubWords } from '../data/skyclub-words.js';

const labels = {
  ru: {
    choose: 'Выберите рейс',
    leg: (number, count) => `Рейс ${number} из ${count}`,
    onward: 'Следующий рейс вашего маршрута',
    onwardSeat: 'Выбрать место',
    onwardOwn: 'Открыть билет на следующий рейс',
    onwardGone: 'На следующий рейс билеты уже не продаются. Оформленный билет остаётся в силе.',
    estimated: 'в пути около',
    gone: 'На этот рейс билеты уже не продаются. Можно выбрать другой.',
    removing: 'Данные аккаунта удаляются. Повторите запрос удаления.',
    confirm: 'Получить билет',
    issuing: 'Оформляем…',
    retry: 'Проверить бронь повторно',
    taken: 'Место уже занято',
    closed:
      'Регистрация закрыта. Она открывается, когда рейс запланирован, и закрывается, когда самолёт начинает движение.',
    currentTicket: 'Мой билет',
    purchased: 'Билет куплен',
    cabinDown: 'Не удалось загрузить схему салона.',
    checkingTickets: 'Проверяем ваши билеты…',
    topPassengers: 'Топ пассажиров',
    topLead: 'Летайте с нами и зарабатывайте SkyClub Points.',
    topFree: 'Место свободно',
    opening: 'Открываем регистрацию на этот рейс. Обычно это занимает меньше минуты.',
    hoursUnit: 'ч',
    noPlan: 'Регистрация закрыта: в сети VATSIM нет плана этого рейса.',
    changed: 'Рейс или схема салона изменились.',
    quoteChanged: skyclubWords.ru.changed,
    insufficientSm: skyclubWords.ru.insufficient,
    unsupported: 'Для этого рейса бронирование недоступно.',
    unavailable: 'Сервис бронирования недоступен. Попробуйте ещё раз.',
    auth: 'Войдите, чтобы забронировать место или открыть свой билет.',
    notFound: 'Билет не найден в вашем аккаунте.',
    alreadyBooked: 'У вас уже есть билет на этот рейс.',
    invalid: 'Проверьте введённые данные.',
    seatError: 'Выберите доступное место.',
    details: 'Напишите имя или ник. Проверьте адрес почты, если указали его.',
    profileName: 'Имя SkyClub изменилось. Проверьте обновлённое имя и повторите покупку.',
    operation: 'Эта попытка уже использована. Откройте подтверждённый билет.',
    loading: 'Проверяем рейс…',
    hangar: 'Самолёт и салон в ангаре',
    pending: 'Проверяем бронирование…',
    uncertain: 'Ответ не получен. Нажмите повторно, чтобы проверить ту же бронь.',
  },
  en: {
    choose: 'Choose a flight',
    leg: (number, count) => `Flight ${number} of ${count}`,
    onward: 'The next flight of your journey',
    onwardSeat: 'Choose a seat',
    onwardOwn: 'Open the ticket for the next flight',
    onwardGone: 'Tickets for the next flight are no longer on sale. The issued ticket stays valid.',
    estimated: 'about',
    gone: 'Tickets for this flight are no longer on sale. You can choose another one.',
    removing: 'Account data removal is in progress. Retry the removal request.',
    confirm: 'Get the ticket',
    issuing: 'Issuing…',
    retry: 'Check the same reservation',
    taken: 'Seat already taken',
    closed:
      'Registration is closed. It opens when a flight is planned and closes when the aircraft starts moving.',
    currentTicket: 'My ticket',
    purchased: 'Ticket purchased',
    cabinDown: 'The cabin could not be loaded.',
    checkingTickets: 'Checking your tickets…',
    topPassengers: 'Top passengers',
    topLead: 'Fly with us and earn SkyClub Points.',
    topFree: 'Place available',
    opening: 'Opening registration for this flight. It usually takes less than a minute.',
    hoursUnit: 'h',
    noPlan: 'Registration is closed: VATSIM has no flight plan for this flight.',
    changed: 'The flight or cabin layout has changed.',
    quoteChanged: skyclubWords.en.changed,
    insufficientSm: skyclubWords.en.insufficient,
    unsupported: 'Reservation is unavailable for this flight.',
    unavailable: 'The reservation service is unavailable. Try again.',
    auth: 'Sign in to reserve a seat or open your ticket.',
    notFound: 'Ticket unavailable in your account.',
    alreadyBooked: 'You already have a ticket for this flight.',
    invalid: 'Check the details entered.',
    seatError: 'Choose an available seat.',
    details: 'Enter a name or a nickname. Check the email address if entered.',
    profileName: 'Your SkyClub name has changed. Check the refreshed name and try again.',
    operation: 'This attempt has already been used. Open your confirmed ticket.',
    loading: 'Checking flight…',
    hangar: 'Aircraft and cabin in the hangar',
    pending: 'Checking reservation…',
    uncertain: 'No response received. Try again to check the same reservation.',
  },
  it: {
    choose: 'Scegli un volo',
    leg: (number, count) => `Volo ${number} di ${count}`,
    onward: 'Il prossimo volo del tuo viaggio',
    onwardSeat: 'Scegli il posto',
    onwardOwn: 'Apri il biglietto del prossimo volo',
    onwardGone:
      'I biglietti per il prossimo volo non sono più in vendita. Il biglietto emesso resta valido.',
    estimated: 'circa',
    gone: 'I biglietti per questo volo non sono più in vendita. Puoi sceglierne un altro.',
    removing: 'Eliminazione dei dati in corso. Ripeti la richiesta di eliminazione.',
    confirm: 'Ottieni il biglietto',
    issuing: 'Emissione…',
    retry: 'Verifica la stessa prenotazione',
    taken: 'Posto già occupato',
    closed:
      'Registrazione chiusa. Si apre quando il volo è pianificato e si chiude quando l’aereo inizia a muoversi.',
    currentTicket: 'Il mio biglietto',
    purchased: 'Biglietto acquistato',
    cabinDown: 'Impossibile caricare lo schema della cabina.',
    checkingTickets: 'Verifica dei tuoi biglietti…',
    topPassengers: 'Migliori passeggeri',
    topLead: 'Vola con noi e guadagna SkyClub Points.',
    topFree: 'Posto libero',
    opening: 'Stiamo aprendo la registrazione per questo volo. Di solito serve meno di un minuto.',
    hoursUnit: 'h',
    noPlan: 'Registrazione chiusa: su VATSIM non c’è il piano di questo volo.',
    changed: 'Il volo o la cabina sono cambiati.',
    quoteChanged: skyclubWords.it.changed,
    insufficientSm: skyclubWords.it.insufficient,
    unsupported: 'La prenotazione non è disponibile per questo volo.',
    unavailable: 'Il servizio di prenotazione non è disponibile. Riprova.',
    auth: 'Accedi per prenotare un posto o aprire il tuo biglietto.',
    notFound: 'Biglietto non disponibile nel tuo account.',
    alreadyBooked: 'Hai già un biglietto per questo volo.',
    invalid: 'Verifica i dati inseriti.',
    seatError: 'Scegli un posto disponibile.',
    details: 'Inserisci un nome o un soprannome. Verifica l’indirizzo email se inserito.',
    profileName: 'Il nome SkyClub è cambiato. Controlla il nome aggiornato e riprova.',
    operation: 'Questo tentativo è già stato utilizzato. Apri il biglietto confermato.',
    loading: 'Verifica del volo…',
    hangar: 'Aereo e cabina nell’hangar',
    pending: 'Verifica della prenotazione…',
    uncertain: 'Risposta non ricevuta. Riprova per verificare la stessa prenotazione.',
  },
};

const root = document.querySelector('[data-booking-root]');
const status = root.querySelector('[data-booking-status]');
const login = root.querySelector('[data-booking-login]');
const consent = root.querySelector('[data-ranking-notice]');
const form = root.querySelector('[data-booking-form]');
const ticketNode = root.querySelector('[data-booking-ticket]');
const showTicket = ticketView(ticketNode);
const mine = root.querySelector('[data-booking-mine]');
// Only on the home page: the block under the flight status (DA-FR-153).
const docked = document.querySelector('#booking-block');
const reserve = docked && document.querySelector('[data-live-reserve]');
const topNode = root.querySelector('[data-top-passengers]');
const person = root.querySelector('[data-booking-person]');
const lead = root.querySelector('[data-booking-lead]');
const next = root.querySelector('[data-booking-next]');
const flightsNode = root.querySelector('[data-booking-flights]');
const journeyNode = root.querySelector('[data-booking-journey]');
const onwardNode = root.querySelector('[data-booking-onward]');
const aboutNode = root.querySelector('[data-booking-about]');
const mapNode = root.querySelector('[data-booking-map]');
const scheme = createSeatMap(mapNode, chooseSeat);
const inputs = form.elements;
const field = (name) => form.querySelector(`[data-ticket-field="${name}"]`);
let endpoint;
let account = null;
let generation = 0;
let message = 'loading';
let busy = false;
let seat = null;
let itinerary = null;
let flights = []; // open for tickets now, the nearest first
let blockMinutes = 0; // estimated, until the plan is filed
// The flight chosen in the schedule or above the scheme (DA-FR-189).
let wanted = docked ? '' : (new URLSearchParams(location.search).get('flight') ?? '');
const isFlight = (id) => /^[a-f0-9-]{36}$/.test(id);
if (!isFlight(wanted)) wanted = '';
let requested = wanted;
// The flights of a journey with transfers, booked one after another (DA-FR-218).
const journey = wanted
  ? [wanted, ...(new URLSearchParams(location.search).get('onward') ?? '').split(',')]
      .filter(isFlight)
      .slice(0, 3)
  : [];
let taken = new Map(); // seat → name of the passenger, empty when it is not public
let fare = null;
let skyclubMinutes = 0;
let topVersion = 0;
let topPeriod = 'all';
let topMetric = 'hours';
let topCard = -1;
let topRequest = 0;
let discount = 100;
let pending = null;
let uncertain = false;
let ticket = null;
let cabin = null;
let cabinRead = null;
let homeFlight = '';
let openedTicket = '';
let ticketReveal;
let tickets = [];
let journeys = [];
let top = null;
let ticketsReady = false;
let authKnown = false;
let ticketReadFailed = false;
let startupFailed = false;
let ticketRead = 0;
let savedName = '';

const locale = () =>
  Object.hasOwn(labels, document.documentElement.lang) ? document.documentElement.lang : 'ru';
const copy = () => labels[locale()];
const layout = () => resolveCabinLayout(itinerary?.aircraft, itinerary);

function node(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// The service reads a new plan once a minute: until then registration is opening, not closed.
const PLAN_RETRY = 20_000;
const beforeOpening = ['closed', 'noPlan'];
const quietStates = ['', 'opening', 'loading', 'pending', 'closed', 'gone', 'noPlan'];
const shownMessage = () =>
  docked?.dataset.flight === 'planned' && beforeOpening.includes(message) ? 'opening' : message;
// DA-FR-180: the silhouette of an aircraft holds the place of the scheme and the message.
const waiting = () =>
  !itinerary && !ticket && ['loading', 'opening'].includes(shownMessage()) && !docked?.hidden;
function statusText(id) {
  message = id;
  const shown = shownMessage();
  status.textContent = shown ? (copy()[shown] ?? copy().unavailable) : '';
  // The button or the silhouette shows the wait; the words are for a screen reader.
  status.classList.toggle('sr-only', shown === 'pending' || waiting());
  status.dataset.tone = quietStates.includes(shown) ? '' : 'error';
}

// The route is drawn again only when it changes, so the flying aircraft is not cut short.
function renderRoute({ departure, arrival, callsign }) {
  const strip = root.querySelector('[data-booking-route]');
  const drawn = [departure, arrival, callsign, locale()].join();
  if (strip.dataset.drawn === drawn) return;
  strip.dataset.drawn = drawn;
  const end = (code) => {
    const box = node('div');
    box.append(node('b', code), node('span', airportCity(code, locale())));
    return box;
  };
  strip.replaceChildren(end(departure), formArc(), end(arrival));
  field('plate').replaceChildren(formPlate(callsign || dayOf(itinerary)));
}

// The bars of the form hold the flight and the seat; the issued ticket has its own number.
function renderBars() {
  const value = `${itinerary.callsign} ${seat.id}`.trim();
  if (field('bars').dataset.value === value) return;
  field('bars').dataset.value = value;
  field('bars').replaceChildren(formBars(value));
}

const utc = (time, options) =>
  new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' }).format(time);
const dayOf = ({ departsAt }) =>
  departsAt ? utc(departsAt, { day: 'numeric', month: 'short' }) : '—';
const clockOf = ({ departsAt }) => new Date(departsAt).toISOString().slice(11, 16) + ' UTC';

// The flights on sale; one flight needs no choice, only its date and time.
function renderFlights() {
  const owned = currentOwn();
  const options =
    flights.some(({ id }) => id === (requested || owned?.id)) || !owned
      ? flights
      : [owned, ...flights];
  const several = options.length > 1 && Boolean(itinerary || owned);
  const selected = owned ? requested || owned.id : itinerary?.id;
  flightsNode.hidden = !several;
  flightsNode.setAttribute('aria-label', copy().choose);
  const focused = flightsNode.contains(globalThis.document.activeElement);
  flightsNode.replaceChildren(
    ...(several ? options : []).map((flight) => {
      const button = node('button', '', 'flight-option');
      button.type = 'button';
      button.dataset.flight = flight.id;
      button.disabled = busy || uncertain;
      button.setAttribute('aria-pressed', String(flight.id === selected));
      button.append(
        node('span', flight.departsAt ? `${dayOf(flight)}, ${clockOf(flight)}` : flight.aircraft),
        node('strong', `${flight.departure} → ${flight.arrival}`),
        ...(ownTicket(flight.id)
          ? [node('span', '✓ ' + copy().purchased, 'flight-option-owned')]
          : []),
      );
      return button;
    }),
  );
  if (focused) flightsNode.querySelector('[aria-pressed="true"]')?.focus();
  aboutNode.hidden = !itinerary?.departsAt || Boolean(owned || ticket);
  if (aboutNode.hidden) return;
  const text = copy();
  const minutes = blockMinutes % 60;
  const hours = Math.floor(blockMinutes / 60);
  const minute = { ru: 'мин', en: 'min', it: 'min' }[locale()];
  const time = [hours && `${hours} ${text.hoursUnit}`, minutes && `${minutes} ${minute}`];
  aboutNode.textContent = [
    `${utc(itinerary.departsAt, { day: 'numeric', month: 'long' })}, ${clockOf(itinerary)}`,
    `${itinerary.departure} → ${itinerary.arrival}`,
    itinerary.aircraft,
    // Marked as an estimate: there is no filed plan yet (DA-FR-190).
    ...(blockMinutes ? [`${text.estimated} ${time.filter(Boolean).join(' ')}`] : []),
  ].join(' · ');
}

function renderTicket(activeTicket) {
  showTicket(activeTicket, locale(), journeys);
  showTicket.sign(signPass);
}

const ownTicket = (id) => ticketForFlight(tickets, id);
const currentOwn = () => account && (ownTicket(requested) || ownTicket(itinerary?.id));
const knownFlight = (id) =>
  id === itinerary?.id ? itinerary : (flights.find((flight) => flight.id === id) ?? ownTicket(id));

// The place in the journey above the scheme, and the next flight below an issued ticket.
function renderJourney(activeTicket) {
  const text = copy();
  const place = journey.length > 1 ? journey.indexOf(activeTicket?.id ?? itinerary?.id) : -1;
  const legs = journey.map(knownFlight);
  const known = place >= 0 && legs.every(Boolean);
  const names = known ? [legs[0].departure, ...legs.map((leg) => leg.arrival)] : [];
  journeyNode.hidden = place < 0;
  journeyNode.textContent =
    place < 0
      ? ''
      : [text.leg(place + 1, journey.length), names.join(' → ')].filter(Boolean).join(': ');
  const id = activeTicket && place >= 0 ? journey[place + 1] : '';
  onwardNode.hidden = !id;
  if (!id) return onwardNode.replaceChildren();
  const flight = knownFlight(id);
  if (!flight) return onwardNode.replaceChildren(node('p', text.onwardGone));
  const when = `${utc(flight.departsAt, { day: 'numeric', month: 'long' })}, ${clockOf(flight)}`;
  const button = node('button', ownTicket(id) ? text.onwardOwn : text.onwardSeat, 'button primary');
  button.type = 'button';
  button.dataset.flight = id;
  onwardNode.replaceChildren(
    node('h3', text.onward),
    node('p', `${when} · ${flight.departure} → ${flight.arrival} · ${flight.aircraft}`),
    button,
  );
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
  const drawn = JSON.stringify([top, locale(), topVersion, topPeriod, topMetric, topCard]);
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
    if (item && topVersion === 2 && !item.legacy) {
      const current = topCard === place;
      const name = node('button', item.nickname + ' · LVL ' + item.level, 'button text');
      name.type = 'button';
      name.setAttribute('aria-expanded', String(current));
      name.addEventListener('click', () => {
        topCard = current ? -1 : place;
        renderTop();
        topNode.querySelector(`.podium li[data-place="${place}"] button`)?.focus();
      });
      const value =
        topMetric === 'hours'
          ? item.durationMs / 3_600_000
          : topMetric === 'xp'
            ? item.xp
            : item.completedFlights;
      holder.append(
        name,
        node('span', item.tier),
        node('strong', hours.format(value)),
        node('small', skyclubWords[locale()][topMetric]),
      );
    } else if (item && topVersion === 2)
      holder.append(
        node('b', item.nickname),
        node('span', item.tier),
        node('strong', hours.format(item.durationMs / 3_600_000) + ' ' + text.hoursUnit),
        node(
          'small',
          { ru: 'Исторический топ', en: 'Historical ranking', it: 'Classifica storica' }[locale()],
        ),
      );
    else if (item)
      holder.append(
        node('b', item.nickname),
        node('span', item.tier),
        node('strong', hours.format(skyclubPoints(item.durationMs))),
        node(
          'small',
          'SkyClub Points · ' + hours.format(item.durationMs / 3600_000) + ' ' + text.hoursUnit,
        ),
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
  const heading = node('h3', text.topPassengers);
  if (topVersion !== 2) {
    topNode.replaceChildren(heading, node('p', text.topLead, 'podium-lead'), rows);
    return;
  }
  const words = skyclubWords[locale()];
  const filters = node('div', '', 'skyclub-filters');
  const filter = (name, choices, selected, selectValue) => {
    const label = node('label', words[name]);
    const input = node('select');
    input.name = name;
    for (const id of choices) {
      const option = node('option', words[id]);
      option.value = id;
      option.selected = id === selected;
      input.append(option);
    }
    input.addEventListener('change', () => {
      selectValue(input.value);
      topCard = -1;
      loadTop().then(() => topNode.querySelector(`select[name="${name}"]`)?.focus());
    });
    label.append(input);
    return label;
  };
  filters.append(
    filter('period', ['all', 'month', 'year'], topPeriod, (value) => (topPeriod = value)),
    filter('metric', ['hours', 'flights', 'xp'], topMetric, (value) => (topMetric = value)),
  );
  topNode.replaceChildren(heading, filters, rows);
  const item = top[topCard - 1];
  if (item && !item.legacy) {
    const card = node('article', '', 'now-card skyclub-card');
    card.append(
      node('h4', item.nickname + ' · LVL ' + item.level),
      node(
        'p',
        `${item.tier} · ${words.hours} ${hours.format(item.durationMs / 3_600_000)} · ${words.flights} ${item.completedFlights}`,
      ),
    );
    topNode.append(card);
  }
}

async function loadTop() {
  const request = ++topRequest;
  try {
    const query =
      topVersion === 2 ? '?' + new URLSearchParams({ period: topPeriod, metric: topMetric }) : '';
    const data = await api('/leaderboard' + query, undefined, null);
    if (request !== topRequest) return;
    topVersion = data.version ?? 0;
    top = Array.isArray(data?.passengers) ? data.passengers : null;
  } catch {
    if (request !== topRequest) return;
    top = null;
  }
  render();
}

function expandTicket(from) {
  if (!docked || docked.hidden || still()) return Promise.resolve();
  ticketReveal?.cancel();
  const to = docked.offsetHeight;
  if (from === to) return Promise.resolve();
  ticketReveal = docked.animate(
    [
      { height: from + 'px', overflow: 'clip' },
      { height: to + 'px', overflow: 'clip' },
    ],
    { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' },
  );
  return ticketReveal.finished.catch(() => {});
}

function loadCabin() {
  const owner = currentOwn();
  if (!owner || !account || ticketFinish(owner, journeys)) {
    cabinRead = null;
    cabin = null;
    return;
  }
  const { id, reference } = owner;
  if (docked && openedTicket !== reference) return;
  if (cabin?.reference === reference && Date.now() - cabin.fetchedAt < 15_000) return;
  if (cabinRead?.reference === reference) return cabinRead.pending;
  const read = { reference };
  cabinRead = read;
  read.pending = api('/account/cabin?flight=' + encodeURIComponent(id))
    .then(({ taken, passengers, seat }) => {
      if (cabinRead !== read || currentOwn()?.reference !== reference) return;
      if (!Array.isArray(taken) || seat !== currentOwn()?.seat) throw new Error('unavailable');
      cabin = {
        reference,
        seat,
        fetchedAt: Date.now(),
        taken: new Map(taken.map((place) => [place, passengers?.[place] ?? ''])),
      };
    })
    .catch((error) => {
      if (cabinRead !== read || currentOwn()?.reference !== reference) return;
      cabin = { reference, error: error.message !== 'notFound' };
    })
    .finally(() => {
      if (cabinRead !== read) return;
      cabinRead = null;
      const previousHeight = docked?.offsetHeight ?? 0;
      render();
      expandTicket(previousHeight);
    });
  return read.pending;
}

let ticketLoad = null;
function loadTickets(id, afterChange = false) {
  if (!account || id !== generation) return;
  if (ticketLoad?.id === id && ticketLoad.read === ticketRead) {
    if (afterChange) ticketLoad.reload = true;
    return ticketLoad.pending;
  }
  const load = { id, read: ++ticketRead, reload: false, pending: null };
  ticketLoad = load;
  load.pending = readTickets(id, load.read, account).finally(() => {
    if (ticketLoad !== load) return;
    ticketLoad = null;
    if (load.reload && load.read === ticketRead && id === generation) syncTickets();
  });
  return load.pending;
}

async function readTickets(id, read, requester) {
  const firstCheck = !ticketsReady;
  try {
    const data = await api('/account', undefined, requester);
    if (id !== generation || read !== ticketRead) return;
    if (!Array.isArray(data?.tickets)) throw new Error('Invalid account response');
    // DA-FR-133: signing in accepts the policy; record the version once.
    if (data.consentVersion !== POLICY_VERSION)
      await api('/account/consent', { version: POLICY_VERSION }, requester).catch(() => {});
    if (id !== generation || read !== ticketRead) return;
    ticketsReady = true;
    ticketReadFailed = false;
    // Existing members use their profile name. Preserve the exact pending request on a lost reply.
    const previousName = savedName;
    savedName = data.nickname ?? '';
    inputs.passenger.defaultValue = passengerName(data);
    if (!busy && !uncertain && (savedName || previousName))
      inputs.passenger.value = savedName || passengerName(data);
    tickets = ownTickets(data);
    journeys = Array.isArray(data.journeys) ? data.journeys : [];
    if (ticket && !busy)
      ticket = tickets.find((item) => item.reference === ticket.reference) ?? null;
  } catch {
    if (id !== generation || read !== ticketRead) return;
    ticketsReady = false;
    ticketReadFailed = true;
    statusText('unavailable');
    render();
    return;
  }
  // A flight of the journey that already has a ticket gives way to the next one.
  const free = journey.find((flight) => !ownTicket(flight));
  if (
    firstCheck &&
    !busy &&
    !uncertain &&
    !ticket &&
    !seat &&
    free &&
    journey.includes(requested) &&
    ownTicket(requested)
  )
    openOther(free);
  if (currentOwn() && !busy && !uncertain) {
    seat = null;
    pending = null;
    uncertain = false;
    statusText('');
  }
  loadCabin();
  render();
}

function renderDraft() {
  const text = copy();
  const money = new Intl.NumberFormat(locale(), {
    style: 'currency',
    currency: 'EUR',
    trailingZeroDisplay: 'stripIfInteger',
  });
  const facts = seatFacts(seat, locale());
  renderRoute(itinerary);
  renderBars();
  turnLetters(field('seat'), seat.id);
  turnLetters(field('cabin'), facts.cabin);
  field('callsign').textContent = itinerary.callsign || '—';
  field('number').textContent = seat.id;
  const type = field('aircraft');
  const mark = aircraftMark(itinerary.aircraft, text.hangar);
  if (type.innerHTML !== mark.outerHTML) type.replaceChildren(mark);
  field('place').textContent = facts.place;
  field('stub-cabin').textContent = facts.cabin;
  const price = fare?.skyclubPrice;
  const milesNote = form.querySelector('[data-skyclub-booking-note]');
  if (milesNote) {
    const words = skyclubWords[locale()];
    milesNote.hidden = !price;
    milesNote.textContent = price
      ? [
          `${words.discount} ${price.discountPercent}%`,
          `${words.available} ${fare.availableSm} SM`,
          price.sm > 0 && price.sm > fare.availableSm ? words.insufficient : words.refund,
        ].join(' · ')
      : '';
  }
  const words = skyclubWords[locale()];
  const priceLabel = field('total').parentElement.previousElementSibling;
  if (priceLabel)
    priceLabel.textContent = price ? words.price : (priceLabel.dataset[locale()] ?? 'К оплате');
  field('fare').hidden = !fare || Boolean(price && price.baseSm === price.sm);
  field('fare').textContent = price
    ? price.baseSm + ' SM'
    : fare
      ? money.format(fare.fareCents / 100)
      : '';
  field('total').textContent = price
    ? price.sm + ' SM'
    : skyclubMinutes
      ? '—'
      : fare
        ? money.format(fare.totalCents / 100)
        : discount === 100
          ? '0 €'
          : '—';
  person.hidden = !account;
  login.hidden = Boolean(account);
  consent.hidden = login.hidden;
  login.disabled = busy;
  next.hidden = !account;
  next.disabled = busy || (!ticketsReady && !uncertain);
  next.textContent = busy
    ? text.issuing
    : uncertain
      ? text.retry
      : !ticketsReady
        ? text.checkingTickets
        : price
          ? words.reserve + ' · ' + price.sm + ' SM'
          : text.confirm;
  if (skyclubMinutes && !uncertain && (!price || (price.sm > 0 && price.sm > fare.availableSm)))
    next.disabled = true;
  if (!busy && !uncertain && savedName) inputs.passenger.value = savedName;
  inputs.passenger.readOnly = busy || uncertain || Boolean(savedName);
  inputs.email.readOnly = busy || uncertain;
}

function render() {
  const owned = currentOwn();
  const activeTicket = owned ?? ticket;
  const frontId =
    docked &&
    (homeFlightId(docked.dataset.flightId, docked.dataset.planKey, itinerary) ||
      homeFlightId(docked.dataset.flightId, docked.dataset.planKey, activeTicket));
  const frontTicket = docked && ownTicket(frontId);
  const displayedTicket = activeTicket ?? frontTicket;
  const showOwn = !docked || !displayedTicket || displayedTicket.reference === openedTicket;
  if (docked) {
    docked.dataset.ticketStatus = startupFailed
      ? 'unavailable'
      : ticketReadFailed
        ? 'error'
        : authKnown && (!account || ticketsReady)
          ? 'ready'
          : 'loading';
    docked.hidden =
      !showOwn || (!frontTicket && [undefined, 'none'].includes(docked.dataset.flight));
    docked.dataset.resolvedFlight = frontId || '';
    docked.dataset.resolvedPlan = docked.dataset.planKey || '';
    docked.dataset.ownedFlight = frontTicket ? frontId : '';
    docked.dataset.ticketBusy = String(busy || uncertain);
    docked.dataset.ticketExpanded = String(
      Boolean(frontTicket && !docked.hidden && frontTicket.reference === openedTicket),
    );
    docked.dataset.bookingAvailable = String(
      Boolean(frontId && itinerary?.id === frontId && !frontTicket),
    );
  }
  const open = Boolean(itinerary && !activeTicket && (!account || ticketsReady || uncertain));
  const passengerMap =
    owned && !ticketFinish(owned, journeys) && cabin?.reference === owned.reference ? cabin : null;
  const heading = root.querySelector('[data-booking-heading]');
  if (heading)
    heading.textContent = activeTicket
      ? { ru: 'Ваш билет', en: 'Your ticket', it: 'Il tuo biglietto' }[locale()]
      : { ru: 'Бронирование рейса', en: 'Flight reservations', it: 'Prenotazione del volo' }[
          locale()
        ];
  const wait = !activeTicket && waiting() ? copy()[shownMessage()] : '';
  lead.hidden = !open && !wait;
  // Keep the existing drawing while this ticket is collapsed in the same session.
  if (showOwn || !passengerMap?.taken) {
    if (wait) scheme.wait(wait, locale());
    else if (passengerMap?.taken)
      scheme.show(
        resolveCabinLayout(owned.aircraft, owned),
        passengerMap.taken,
        passengerMap.seat,
        locale(),
        owned.id,
        true,
      );
    else
      scheme.show(
        open ? layout() : null,
        taken,
        seat?.id ?? '',
        locale(),
        itinerary?.id,
        false,
        skyclubMinutes,
        fare?.skyclubPrice?.discountPercent ?? 0,
      );
  }
  renderFlights();
  form.hidden = !open || !seat;
  if (!form.hidden) renderDraft();
  statusText(owned && !busy ? '' : message);
  if (showOwn && passengerMap?.error && !busy) status.textContent = copy().cabinDown;
  if (showOwn) {
    renderTicket(activeTicket);
    renderJourney(activeTicket);
  }
  mine.hidden = !account || Boolean(activeTicket);
  renderTop();
}

// The fare is only shown on the ticket, so a failed quote never stops the reservation.
let quotes = 0;
async function readFare() {
  const id = ++quotes;
  fare = null;
  if (!account || !seat) return;
  const quote = await api('/quote', selectInput()).catch(() => null);
  if (id !== quotes) return;
  fare = quote;
  render();
}

function chooseSeat(value) {
  if (busy || uncertain || currentOwn() || seat?.id === value) return;
  const first = !seat;
  seat = findSeat(layout(), value);
  statusText('');
  readFare();
  render();
  if (first) dropTicket(form);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  form.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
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

async function loadFlight() {
  const intended = requested;
  const plan = docked?.dataset.planKey;
  const id = wanted || itinerary?.id;
  const data = await api('/availability' + (id ? '?flight=' + id : ''), undefined, null);
  if (requested !== intended || docked?.dataset.planKey !== plan) return;
  const resolved = resolveCabinLayout(data.itinerary?.aircraft, data.itinerary);
  if (
    !resolved ||
    resolved.family !== data.itinerary.family ||
    resolved.version !== data.itinerary.version
  )
    throw new Error('unsupported');
  if (itinerary?.id !== data.itinerary.id) seat = null;
  itinerary = data.itinerary;
  flights = Array.isArray(data.flights) ? data.flights : [];
  blockMinutes = data.estimatedMinutes ?? 0;
  skyclubMinutes = data.skyclubMinutes ?? 0;
  taken = new Map(data.taken.map((id) => [id, data.passengers?.[id] ?? '']));
  discount = data.discountPercent ?? 100;
  if (seat && taken.has(seat.id)) seat = null;
}

// A flight that is no longer sold gives its place to the next one.
async function loadAnother(error) {
  if (error.message !== 'closed' || !(wanted || itinerary)) throw error;
  if (currentOwn() || (docked && requested === homeFlight)) {
    itinerary = null;
    throw error;
  }
  const last = itinerary;
  wanted = '';
  itinerary = null;
  await loadFlight().catch(() => {
    itinerary = last;
    throw error;
  });
  throw new Error('gone');
}

// Seats are public: the scheme is there before the visitor signs in.
let opening = null;
function openFlight() {
  opening ??= loadFlight()
    .catch(loadAnother)
    .then(
      () => {
        statusText('');
        loadMotion();
      },
      (error) => {
        statusText(displayMessage(error));
        if (itinerary) loadMotion();
      },
    )
    .finally(() => {
      opening = null;
      loadCabin();
      render();
      waitForPlan();
    });
  return opening;
}

function displayMessage(error) {
  const code = error.message === 'seat' ? 'seatError' : error.message;
  return Object.hasOwn(copy(), code) ? code : 'unavailable';
}

function selectInput() {
  return {
    flight: itinerary.id,
    family: itinerary.family,
    version: itinerary.version,
    departure: itinerary.departure,
    arrival: itinerary.arrival,
    cabin: seat.cabin,
    seat: seat.id,
  };
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || !account || !itinerary || !seat || currentOwn() || (!ticketsReady && !uncertain))
    return;
  const name = inputs.passenger.value.trim();
  if (!name || !inputs.email.checkValidity()) {
    statusText('details');
    (name ? inputs.email : inputs.passenger).focus();
    return;
  }
  // After a lost answer the same reservation is asked for again, never a second one.
  pending ??= {
    ...selectInput(),
    operation: crypto.randomUUID(),
    email: inputs.email.value.trim(),
    nickname: name,
    cabinPolicy: CABIN_DETAIL_POLICY,
    ...(fare?.skyclubQuote ? { skyclubQuote: fare.skyclubQuote } : {}),
  };
  const id = generation;
  busy = true;
  statusText('pending');
  render();
  const stopLight = scanTicket(form);
  try {
    const receipt = await api('/reservations', pending).finally(stopLight);
    if (id !== generation) return;
    statusText('');
    next.textContent = copy().confirm;
    await tearTicket(form);
    if (id !== generation) return;
    ticket = receipt;
    ++ticketRead;
    tickets = [receipt, ...tickets.filter((item) => item.id !== receipt.id)];
    notifyTicketChange();
    savedName = receipt.passenger;
    inputs.passenger.defaultValue = savedName;
    form.reset();
    seat = null;
    pending = null;
    uncertain = false;
    loadCabin();
    render();
    if (!docked) {
      ticketNode.focus();
      showTicket.print(printPass);
    }
    if (id === generation) loadTickets(id);
  } catch (error) {
    if (id === generation && error.message === 'quoteChanged') readFare();
    if (id !== generation) return;
    uncertain = !error.known;
    if (uncertain) {
      statusText('uncertain');
      return;
    }
    pending = null;
    statusText(displayMessage(error));
    if (['alreadyBooked', 'operation', 'profileName'].includes(error.message)) {
      loadTickets(id);
    }
    if (['taken', 'changed', 'closed', 'noPlan'].includes(error.message)) {
      // The name stays in the form for another seat.
      seat = null;
      await loadFlight()
        .catch(loadAnother)
        .catch((problem) => {
          if (problem.message === 'gone') statusText('gone');
          else itinerary = null;
        });
    }
  } finally {
    if (id === generation) {
      busy = false;
      render();
      if (message) status.scrollIntoView({ block: 'nearest' });
    }
  }
});

async function openOther(id) {
  wanted = id;
  requested = id;
  ticket = null;
  itinerary = null;
  cabin = null;
  cabinRead = null;
  seat = null;
  pending = null;
  fare = null;
  if (!docked) {
    const rest = journey.slice(journey.indexOf(id) + 1).join(',');
    const onward = journey.includes(id) && rest ? '&onward=' + rest : '';
    history.replaceState(null, '', '?flight=' + id + onward);
  }
  loadCabin();
  render();
  await opening;
  if (requested === id) await openFlight();
}

reserve?.addEventListener('click', (event) => {
  if (reserve.dataset.inline !== 'true') return;
  const id =
    docked.dataset.flightId ||
    (docked.dataset.planKey === docked.dataset.resolvedPlan ? docked.dataset.resolvedFlight : '');
  if (!id || busy || uncertain) {
    event.preventDefault();
    return;
  }
  if (reserve.dataset.action === 'buy') {
    if (requested !== id && itinerary?.id !== id) openOther(id);
    return;
  }
  if (reserve.dataset.action !== 'own') return;
  event.preventDefault();
  const owned = ownTicket(id);
  if (!owned || busy || uncertain) return;
  if (openedTicket === owned.reference && !docked.hidden) {
    ticketReveal?.cancel();
    openedTicket = '';
    render();
    return;
  }
  if (requested !== id) openOther(id);
  openedTicket = owned.reference;
  render();
  expandTicket(0).then(() => {
    if (openedTicket !== owned.reference || docked.hidden) return;
    loadCabin();
    ticketNode.focus({ preventScroll: true });
    docked.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  });
});

flightsNode.addEventListener('click', (event) => {
  const id = event.target.closest('button')?.dataset.flight;
  const owned = currentOwn();
  if (busy || uncertain || !id || id === (owned ? requested || owned.id : itinerary?.id)) return;
  openOther(id);
});

onwardNode.addEventListener('click', async (event) => {
  const id = event.target.closest('button')?.dataset.flight;
  if (busy || !id) return;
  await openOther(id);
  if (ownTicket(id)) {
    ticketNode.focus();
    return;
  }
  lead.scrollIntoView({ block: 'start' });
  journeyNode.focus({ preventScroll: true });
});

document.addEventListener('aviation:language', render);

// DA-FR-164: an open scheme learns about seats taken by others without a reload.
const SEAT_REFRESH = 15_000;
async function refreshSeats() {
  if (busy || uncertain || globalThis.document.hidden) return;
  if (currentOwn() || mapNode.hidden || !itinerary) return;
  const chosen = seat?.id;
  const problem = await loadFlight()
    .catch(loadAnother)
    .catch((error) => error.message);
  if (problem === 'gone') statusText('gone');
  else if (chosen && !seat) statusText('taken');
  render();
}
globalThis.setInterval?.(refreshSeats, SEAT_REFRESH);

// DA-FR-153: the block follows the flight status. A finished flight leaves no form behind, and
// registration that opens while the page is open is read without a reload.
let planRetry = 0;
async function followFlight() {
  clearTimeout(planRetry);
  const flight = docked.dataset.flight;
  const flightId = docked.dataset.flightId;
  const key = flightId || (docked.dataset.planKey ? 'plan:' + docked.dataset.planKey : '');
  if (!busy && !uncertain && key && key !== homeFlight) {
    homeFlight = key;
    if (endpoint) return openOther(flightId || '');
  }
  if (flight === 'none' && !flightId && !busy) {
    itinerary = null;
    flights = [];
    wanted = '';
    requested = '';
    homeFlight = '';
    openedTicket = '';
    cabin = null;
    cabinRead = null;
    ticket = null;
    pending = null;
    fare = null;
    uncertain = false;
    seat = null;
  }
  render();
  if (flight && flight !== 'none' && endpoint && !itinerary && !ticket && !busy) {
    if (!requested && flightId) {
      wanted = flightId;
      requested = flightId;
    }
    await openFlight();
  }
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
  if (!docked) openFlight();
  else followFlight();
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
    authKnown = true;
    ticketReadFailed = false;
    openedTicket = '';
    busy = false;
    ticket = null;
    cabin = null;
    cabinRead = null;
    tickets = [];
    ticketsReady = false;
    journeys = [];
    pending = null;
    uncertain = false;
    // The chosen seat stays through the sign-in; the name belongs to the account before.
    inputs.passenger.defaultValue = '';
    savedName = '';
    form.reset();
    readFare();
    render();
    if (user) loadTickets(id);
  });
}

const syncTickets = (afterChange = false) => {
  if (account && !busy && !uncertain && !document.hidden) loadTickets(generation, afterChange);
};
listenTicketChanges(() => syncTickets(true));
document.addEventListener('visibilitychange', () => syncTickets());
globalThis.setInterval?.(syncTickets, 60_000);

start().catch(() => {
  startupFailed = true;
  endpoint = null;
  itinerary = null;
  statusText('unavailable');
  render();
});
