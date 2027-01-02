import { createCabinEvents } from './cabin-events.js';
import { resolveCabinLayout } from '../data/cabin-layouts.js';
import { aircraftMark } from '../pages/fleet-links.js';
import { airportCity } from '../live-flight/city.js';
import { ownTickets, passengerName, ticketForFlight } from './recovery.js';
import { notifyTicketChange, listenTicketChanges } from './own-flights.js';
import { homeFlightId } from './home-action.js';
import { formArc, formBars, formPlate } from './boarding-pass.js';
import { createSeatMap, findSeat, seatFacts, seatPlaceSummary } from './seat-map.js';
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
import { createRankingView } from './ranking-view.js';
import {
  choosingFlight,
  passengerAircraft,
  passengerPlace,
  passengerRoute,
  renderFlightPicker,
} from './flight-picker.js';
import { draftSkyMiles } from './display-price.js';
import { bookingLocation, scheduleSelection } from './schedule-navigation.js';
import { skyclubWords } from '../data/skyclub-words.js';

const labels = {
  ru: {
    choose: 'Выберите рейс',
    chooseSeat: 'Выберите место',
    seatContinue: 'Продолжить',
    buyFlight: 'Купить билет',
    otherFlight: 'Другой рейс',
    bookAnother: 'Забронировать ещё рейс',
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
    chooseSeat: 'Choose a seat',
    seatContinue: 'Continue',
    buyFlight: 'Book flight',
    otherFlight: 'Change flight',
    bookAnother: 'Book another flight',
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
    chooseSeat: 'Scegli il posto',
    seatContinue: 'Continua',
    buyFlight: 'Prenota il volo',
    otherFlight: 'Cambia volo',
    bookAnother: 'Prenota un altro volo',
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
const switchNode = root.querySelector('[data-booking-switch]');
const journeyNode = root.querySelector('[data-booking-journey]');
const onwardNode = root.querySelector('[data-booking-onward]');
const aboutNode = root.querySelector('[data-booking-about]');
const mapNode = root.querySelector('[data-booking-map]');
const mobileLayout = matchMedia('(max-width: 700px)');
const seatSelection = root.querySelector('[data-seat-selection]');
const seatDescription = seatSelection.querySelector('[data-seat-description]');
const seatAmount = seatSelection.querySelector('[data-seat-price]');
const seatContinue = seatSelection.querySelector('[data-seat-continue]');
const scheme = createSeatMap(mapNode, chooseSeat);
const inputs = form.elements;
const field = (name) => form.querySelector(`[data-ticket-field="${name}"]`);
let endpoint;
let account = null;
let generation = 0;
let message = 'loading';
let busy = false;
let seat = null;
let mobilePreviewed = false;
let itinerary = null;
let flights = []; // open for tickets now, the nearest first
let blockMinutes = 0; // estimated, until the plan is filed
// The flight chosen in the schedule or above the scheme (DA-FR-189).
const arrivalLocation = bookingLocation(location.href);
let wanted = docked ? '' : arrivalLocation.id;
let requested = wanted;
let availabilityGeneration = 0;
const availabilityReads = new Map();
let lastAvailability = null;
let cabinEvents = null;
let firebaseForEvents = null;
let scheduledCandidate = false;
let eventStale = false;
let pickingFlight = !docked && !wanted;
const selectingFlight = () => choosingFlight(docked, pickingFlight);
// The flights of a journey with transfers, booked one after another (DA-FR-218).
const journey = wanted ? arrivalLocation.journey : [];
let taken = new Map(); // seat → name of the passenger, empty when it is not public
let fare = null;
let quoteFailed = false;
let skyclubMinutes = 0;
let skyclubStatusDiscount = 0;
let skyclubAdminDiscount = 0;
let topVersion = 0;
let topPeriod = 'all';
let topMetric = 'hours';
let topPeriods = ['all', 'month'];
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
  !selectingFlight() &&
  !itinerary &&
  !ticket &&
  ['loading', 'opening'].includes(shownMessage()) &&
  !docked?.hidden;
function statusText(id) {
  message = id;
  const shown = shownMessage();
  status.textContent = shown ? (copy()[shown] ?? copy().unavailable) : '';
  // The button or the silhouette shows the wait; the words are for a screen reader.
  status.classList.toggle(
    'sr-only',
    shown === 'pending' || (waiting() && root.dataset.bookingInitial === undefined),
  );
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

// The available flights are shown only while choosing. A selected booking has one contextual link.
function renderFlights() {
  const owned = currentOwn();
  const active = owned ?? ticket;
  const options =
    flights.some(({ id }) => id === (requested || owned?.id)) || !owned
      ? flights
      : [owned, ...flights];
  const selected = active?.id ?? itinerary?.id;
  const choosing = selectingFlight();
  renderFlightPicker(flightsNode, options, {
    visible: choosing,
    selected,
    disabled: busy || uncertain,
    locale: locale(),
    labels: copy(),
    owned: ownTicket,
    when: (flight) => (flight.departsAt ? `${dayOf(flight)}, ${clockOf(flight)}` : '—'),
  });
  const another = options.some(({ id }) => id !== selected && (!active || !ownTicket(id)));
  switchNode.hidden = choosing || !selected || !another || busy || uncertain;
  switchNode.textContent = active ? copy().bookAnother : copy().otherFlight;
  aboutNode.hidden = choosing || !itinerary?.departsAt || Boolean(active);
  if (aboutNode.hidden) return;
  const text = copy();
  const minutes = blockMinutes % 60;
  const hours = Math.floor(blockMinutes / 60);
  const minute = { ru: 'мин', en: 'min', it: 'min' }[locale()];
  const time = [hours && `${hours} ${text.hoursUnit}`, minutes && `${minutes} ${minute}`];
  aboutNode.textContent = [
    passengerRoute(itinerary, locale()),
    `${utc(itinerary.departsAt, { day: 'numeric', month: 'long' })}, ${clockOf(itinerary)}`,
    passengerAircraft(itinerary.aircraft),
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
      : [
          text.leg(place + 1, journey.length),
          names.map((code) => passengerPlace(code, locale())).join(' → '),
        ]
          .filter(Boolean)
          .join(': ');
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
    node('p', `${passengerRoute(flight, locale())} · ${when} · ${flight.aircraft}`),
    button,
  );
}

const rankingView = createRankingView(topNode, async (name, value) => {
  if (name === 'period') topPeriod = value;
  if (name === 'metric') topMetric = value;
  return loadTop();
});

function renderTop() {
  rankingView.show({
    passengers: top,
    language: locale(),
    version: topVersion,
    period: topPeriod,
    metric: topMetric,
    periods: topPeriods,
    labels: copy(),
  });
}

async function loadTop() {
  const request = ++topRequest;
  try {
    const query =
      topVersion === 2 ? '?' + new URLSearchParams({ period: topPeriod, metric: topMetric }) : '';
    const data = await api('/leaderboard' + query, undefined, null);
    if (request !== topRequest) return false;
    topVersion = data.version ?? 0;
    topPeriods = Array.isArray(data.periods) ? data.periods : ['all', 'month'];
    top = Array.isArray(data?.passengers) ? data.passengers : null;
  } catch {
    if (request !== topRequest) return false;
    top = null;
  }
  render();
  return true;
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
  if (selectingFlight()) return;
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
    skyclubStatusDiscount = data.skyclub?.discountPercent ?? 0;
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
    !selectingFlight() &&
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

function estimatedDraftPrice() {
  return draftSkyMiles({
    price: fare?.skyclubPrice,
    seat,
    minutes: skyclubMinutes,
    statusDiscount: skyclubStatusDiscount,
    adminDiscount: skyclubAdminDiscount,
  });
}

function renderSeatSelection(open) {
  seatSelection.hidden = !mobileLayout.matches || !open || mapNode.hidden;
  if (seatSelection.hidden) return;
  const text = copy();
  const description = seat ? seat.id + ' · ' + seatFacts(seat, locale()).cabin : text.chooseSeat;
  const price = seat ? estimatedDraftPrice() : null;
  const amount = price
    ? (price.estimated && price.base !== '0 SM' ? '≈ ' : '') + price.total
    : seat && fare
      ? new Intl.NumberFormat(locale(), { style: 'currency', currency: 'EUR' }).format(
          fare.totalCents / 100,
        )
      : seat && discount === 100
        ? '0 €'
        : '';
  if (seatDescription.textContent !== description) seatDescription.textContent = description;
  if (seatAmount.textContent !== amount) seatAmount.textContent = amount;
  seatAmount.hidden = !amount;
  seatContinue.disabled = !seat || busy || uncertain;
  if (seatContinue.textContent !== text.seatContinue) seatContinue.textContent = text.seatContinue;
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
  field('place').textContent = seatPlaceSummary(seat, locale());
  field('stub-cabin').textContent = facts.cabin;
  const price = fare?.skyclubPrice;
  const words = skyclubWords[locale()];
  const milesNote = form.querySelector('[data-skyclub-booking-note]');
  if (milesNote) {
    const insufficient = Boolean(price && price.sm > 0 && price.sm > fare.availableSm);
    milesNote.hidden = !insufficient;
    milesNote.textContent = insufficient ? words.insufficient : '';
  }
  const displayed = estimatedDraftPrice();
  const priceLabel = field('total').parentElement.previousElementSibling;
  if (priceLabel)
    priceLabel.textContent = displayed ? words.price : (priceLabel.dataset[locale()] ?? 'К оплате');
  field('fare').hidden = displayed ? !displayed.showBase : !fare;
  field('fare').textContent = displayed
    ? displayed.base
    : fare
      ? money.format(fare.fareCents / 100)
      : '';
  field('total').classList.toggle('sky-price-total', Boolean(displayed));
  field('total').textContent = displayed
    ? displayed.total
    : fare
      ? money.format(fare.totalCents / 100)
      : discount === 100
        ? '0 €'
        : '—';
  const discountBadge = field('discount');
  discountBadge.hidden = !displayed?.discount;
  discountBadge.textContent = displayed?.discount ?? '';
  const note = field('price-note');
  note.hidden = !displayed?.estimated;
  note.textContent = !displayed?.estimated
    ? ''
    : !account
      ? words.guestQuote
      : quoteFailed
        ? words.unavailableQuote
        : words.confirmingQuote;
  person.hidden = !account;
  login.hidden = Boolean(account);
  consent.hidden = login.hidden;
  login.disabled = busy;
  next.hidden = !account;
  next.disabled =
    busy || (!ticketsReady && !uncertain) || (!uncertain && (eventStale || cabinEvents?.blocked()));
  next.textContent = busy
    ? text.issuing
    : uncertain
      ? text.retry
      : !ticketsReady
        ? text.checkingTickets
        : skyclubMinutes && quoteFailed
          ? words.retryQuote
          : displayed
            ? words.reserve
            : text.confirm;
  if (
    skyclubMinutes &&
    !uncertain &&
    ((!price && !quoteFailed) || (price && (!fare.skyclubQuote || price.sm > fare.availableSm)))
  )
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
  const selecting = selectingFlight();
  const open = Boolean(
    !selecting && itinerary && !activeTicket && (!account || ticketsReady || uncertain),
  );
  const passengerMap =
    !selecting && owned && !ticketFinish(owned, journeys) && cabin?.reference === owned.reference
      ? cabin
      : null;
  const heading = root.querySelector('[data-booking-heading]');
  if (heading)
    heading.textContent = selecting
      ? copy().choose
      : activeTicket
        ? { ru: 'Ваш билет', en: 'Your ticket', it: 'Il tuo biglietto' }[locale()]
        : { ru: 'Бронирование рейса', en: 'Flight reservations', it: 'Prenotazione del volo' }[
            locale()
          ];
  const wait = !activeTicket && waiting() ? copy()[shownMessage()] : '';
  lead.hidden = !open && !wait;
  // Keep the existing drawing while this ticket is collapsed in the same session.
  if (showOwn || !passengerMap?.taken) {
    if (wait && root.dataset.bookingInitial === undefined) scheme.wait(wait, locale());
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
        skyclubStatusDiscount,
        skyclubAdminDiscount,
      );
  }
  renderFlights();
  // Keep the draft closed on a phone until Continue, but retain it across Google sign-in.
  if (!seat || selecting || activeTicket) mobilePreviewed = false;
  else if (!mobileLayout.matches) mobilePreviewed = true;
  form.hidden = !open || !seat || (mobileLayout.matches && !mobilePreviewed);
  if (!form.hidden) renderDraft();
  renderSeatSelection(open);
  statusText(owned && !busy ? '' : message);
  if (showOwn && passengerMap?.error && !busy) status.textContent = copy().cabinDown;
  if (selecting) {
    renderTicket(null);
    journeyNode.hidden = true;
    onwardNode.hidden = true;
  } else if (showOwn) {
    renderTicket(activeTicket);
    renderJourney(activeTicket);
  }
  mine.hidden = !account || Boolean(activeTicket);
  renderTop();
  syncCabinEvents();
}

// The local estimate is immediate; only a current, successful server quote permits redemption.
let quotes = 0;
async function readFare(settle = false) {
  const id = ++quotes;
  fare = null;
  quoteFailed = false;
  if (!account || !seat || !itinerary || eventStale) return;
  const requester = account;
  const flight = itinerary.id;
  const selected = seat.id;
  const current = () =>
    id === quotes && account === requester && itinerary?.id === flight && seat?.id === selected;
  // Rapid changes of seat need only one quote for the final selection.
  if (settle) await new Promise((resolve) => setTimeout(resolve, 150));
  if (!current()) return;
  const quote = await api('/quote', selectInput(), requester).catch(() => null);
  if (!current()) return;
  fare = quote;
  quoteFailed = !quote || Boolean(skyclubMinutes && (!quote.skyclubPrice || !quote.skyclubQuote));
  if (quoteFailed && skyclubMinutes) fare = null;
  if (fare?.skyclubPrice) {
    skyclubStatusDiscount = fare.skyclubPrice.discountPercent;
    skyclubAdminDiscount = fare.skyclubPrice.adminDiscountPercent ?? 0;
  }
  render();
}

function chooseSeat(value) {
  if (selectingFlight() || busy || uncertain || currentOwn() || seat?.id === value) return;
  const first = !seat;
  seat = findSeat(layout(), value);
  statusText('');
  readFare(true);
  render();
  if (mobileLayout.matches) return;
  if (first) dropTicket(form);
  form.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
}

// The existing ticket/login/reserve action is reached explicitly; never jump on a seat tap.
function continueSeat() {
  if (!mobileLayout.matches || selectingFlight() || !seat || busy || uncertain || currentOwn())
    return;
  const first = !mobilePreviewed;
  mobilePreviewed = true;
  render();
  if (form.hidden) return;
  const target = account ? (inputs.passenger.value.trim() ? next : inputs.passenger) : login;
  if (first) dropTicket(form);
  (target.disabled ? form : target).focus({ preventScroll: true });
  target.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' });
}
seatContinue.addEventListener('click', continueSeat);
mobileLayout.addEventListener('change', render);

async function api(path, data, user = account, signal = null) {
  const headers = {};
  if (user) headers.authorization = 'Bearer ' + (await user.getIdToken());
  if (data) headers['content-type'] = 'application/json';
  const response = await fetch(endpoint + path, {
    method: data ? 'POST' : 'GET',
    headers,
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
    signal:
      signal && AbortSignal.any
        ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
        : AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error);
    error.known = response.status < 500;
    throw error;
  }
  return result;
}

async function loadFlight(mode = 'poll') {
  const intended = requested;
  const plan = docked?.dataset.planKey;
  const version = availabilityGeneration;
  const current = () =>
    version === availabilityGeneration &&
    requested === intended &&
    docked?.dataset.planKey === plan;
  const id = wanted || itinerary?.id;
  availabilityReads.set(version, (availabilityReads.get(version) ?? 0) + 1);
  const stamp = cabinEvents?.begin(mode);
  try {
    let data;
    try {
      data = await api(
        '/availability' + (id ? '?flight=' + id + (stamp ? '&events=1' : '') : ''),
        undefined,
        null,
        stamp?.signal,
      );
    } catch (error) {
      if (!current()) return;
      cabinEvents?.failure(stamp);
      throw error;
    }
    if (!current()) return;
    const resolved = resolveCabinLayout(data.itinerary?.aircraft, data.itinerary);
    if (
      !resolved ||
      resolved.family !== data.itinerary.family ||
      resolved.version !== data.itinerary.version
    )
      throw new Error('unsupported');
    if (cabinEvents && !cabinEvents.accept(data, stamp)) return false;
    if (itinerary?.id !== data.itinerary.id) seat = null;
    itinerary = data.itinerary;
    scheduledCandidate = itinerary.scheduled === true && Number.isFinite(data.estimatedMinutes);
    eventStale = false;
    flights = Array.isArray(data.flights) ? data.flights : [];
    blockMinutes = data.estimatedMinutes ?? 0;
    skyclubMinutes = data.skyclubMinutes ?? 0;
    skyclubAdminDiscount = data.skyclubAdminDiscountPercent ?? 0;
    taken = new Map(data.taken.map((id) => [id, data.passengers?.[id] ?? '']));
    discount = data.discountPercent ?? 100;
    if (seat && taken.has(seat.id)) seat = null;
    lastAvailability = { version, intended, plan, at: Date.now() };
    return true;
  } finally {
    cabinEvents?.release(stamp);
    const left = availabilityReads.get(version) - 1;
    if (left) availabilityReads.set(version, left);
    else availabilityReads.delete(version);
  }
}

// If the chosen flight closed, retrieve alternatives and let the passenger choose explicitly.
async function loadAnother(error) {
  if (error.message !== 'closed' || !(wanted || itinerary)) throw error;
  if (currentOwn() || (docked && requested === homeFlight)) {
    itinerary = null;
    throw error;
  }
  const last = itinerary;
  const version = availabilityGeneration;
  wanted = '';
  itinerary = null;
  await loadFlight().catch(() => {
    if (version === availabilityGeneration) itinerary = last;
    throw error;
  });
  if (version !== availabilityGeneration) return;
  if (!docked) pickingFlight = true;
  throw new Error('gone');
}

// Seats are public: the scheme is there before the visitor signs in.
let opening = null;
function openFlight() {
  const version = availabilityGeneration;
  const id = requested;
  const plan = docked?.dataset.planKey;
  if (opening?.version === version && opening.id === id && opening.plan === plan)
    return opening.promise;
  const job = { version, id, plan, promise: null };
  opening = job;
  const current = () =>
    opening === job &&
    version === availabilityGeneration &&
    requested === id &&
    docked?.dataset.planKey === plan;
  job.promise = loadFlight()
    .catch((error) => {
      if (current()) return loadAnother(error);
    })
    .then(
      () => {
        if (!current()) return;
        statusText('');
        loadMotion();
      },
      (error) => {
        if (!current()) return;
        statusText(displayMessage(error));
        if (itinerary) loadMotion();
      },
    )
    .finally(() => {
      const active = current();
      if (opening === job) opening = null;
      if (!active) return;
      loadCabin();
      render();
      waitForPlan();
    });
  return job.promise;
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
  if (
    selectingFlight() ||
    busy ||
    !account ||
    !itinerary ||
    !seat ||
    currentOwn() ||
    (!ticketsReady && !uncertain) ||
    (!uncertain && (eventStale || cabinEvents?.blocked()))
  )
    return;
  // The existing primary action retries a failed quote, never a reservation at an estimated price.
  if (skyclubMinutes && !uncertain) {
    if (!fare?.skyclubPrice || !fare.skyclubQuote) {
      if (quoteFailed) {
        readFare();
        render();
      }
      return;
    }
    if (fare.skyclubPrice.sm > fare.availableSm) return;
  }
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
    // A freshly issued ticket stays open to show its printing on the home page as well.
    if (docked) openedTicket = receipt.reference;
    notifyTicketChange();
    savedName = receipt.passenger;
    inputs.passenger.defaultValue = savedName;
    form.reset();
    seat = null;
    pending = null;
    uncertain = false;
    render();
    if (!ticketNode.hidden && (!docked || !docked.hidden)) {
      ticketNode.focus();
      // Keep this drawing stable until the stub has finished printing.
      await showTicket.print(printPass);
    }
    if (id === generation) {
      loadCabin();
      loadTickets(id);
    }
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

function writeBookingLocation(id) {
  if (docked) return;
  const url = new URL(location.href);
  if (id) url.searchParams.set('flight', id);
  else url.searchParams.delete('flight');
  const rest = id && journey.includes(id) ? journey.slice(journey.indexOf(id) + 1).join(',') : '';
  if (rest) url.searchParams.set('onward', rest);
  else url.searchParams.delete('onward');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
}

async function openOther(id) {
  if (!docked) pickingFlight = false;
  ++availabilityGeneration;
  cabinEvents?.reset();
  eventStale = false;
  scheduledCandidate = false;
  wanted = id;
  requested = id;
  ticket = null;
  itinerary = null;
  cabin = null;
  cabinRead = null;
  seat = null;
  pending = null;
  fare = null;
  quoteFailed = false;
  writeBookingLocation(id);
  loadCabin();
  render();
  return openFlight();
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

function focusSelectedFlight() {
  const target = currentOwn() ? ticketNode : aboutNode;
  if (!target.hidden) target.focus({ preventScroll: true });
}

flightsNode.addEventListener('click', async (event) => {
  const id = event.target.closest('button')?.dataset.flight;
  if (busy || uncertain || !id || !selectingFlight()) return;
  pickingFlight = false;
  if (id === itinerary?.id && (!ticket || ticket.id === id)) {
    wanted = requested = id;
    writeBookingLocation(id);
    statusText('');
    loadCabin();
    render();
  } else {
    statusText('loading');
    await openOther(id);
  }
  if (requested === id && !selectingFlight()) focusSelectedFlight();
});

// Schedule links retain native fallback and modifier/new-tab behavior. On this page, reuse the
// existing controller so only the chosen flight's availability must be loaded.
async function selectScheduleLocation(choice, navigate = false) {
  if (!endpoint || docked || busy || uncertain) return;
  journey.splice(0, journey.length, ...choice.journey);
  if (!choice.id) {
    ++availabilityGeneration;
    cabinEvents?.reset();
    eventStale = false;
    scheduledCandidate = false;
    wanted = requested = '';
    pickingFlight = true;
    seat = null;
    ticket = null;
    cabin = null;
    cabinRead = null;
    fare = null;
    quoteFailed = false;
    statusText('');
    render();
    if (!flights.length) await openFlight();
    return;
  }
  const id =
    ticketsReady && journey.length > 1 && ownTicket(choice.id)
      ? (journey.find((leg) => !ownTicket(leg)) ?? choice.id)
      : choice.id;
  pickingFlight = false;
  let load;
  if (id === itinerary?.id && (!ticket || ticket.id === id)) {
    requested = wanted = id;
    writeBookingLocation(id);
    statusText('');
    loadCabin();
    render();
  } else {
    statusText('loading');
    load = openOther(id);
  }
  if (navigate) root.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
  await load;
  if (navigate && requested === id && !selectingFlight()) focusSelectedFlight();
}
if (!docked) {
  const schedule = document.querySelector('#schedule');
  schedule?.addEventListener('click', (event) => {
    const choice = scheduleSelection(event, event.target.closest('a.schedule-buy'), location.href);
    if (!choice || !endpoint) return;
    if (busy || uncertain) {
      event.preventDefault();
      return;
    }
    try {
      if (choice.url.href !== location.href)
        history.pushState(null, '', choice.url.pathname + choice.url.search + choice.url.hash);
    } catch {
      return; // the ordinary link remains usable when history is unavailable
    }
    event.preventDefault();
    void selectScheduleLocation(choice, true);
  });
  globalThis.addEventListener?.('popstate', () => {
    if (!endpoint) return;
    if (busy || uncertain) {
      // Do not discard recovery of an uncertain or in-progress reservation.
      writeBookingLocation(requested || itinerary?.id);
      return;
    }
    void selectScheduleLocation(bookingLocation(location.href));
  });
}

// One contextual link: change before purchase, book another after issuance.
switchNode.addEventListener('click', (event) => {
  if (busy || uncertain || switchNode.hidden) {
    event.preventDefault();
    return;
  }
  if (docked) return; // the regular link leads from Home to the complete flight picker
  event.preventDefault();
  pickingFlight = true;
  writeBookingLocation('');
  statusText('');
  render();
  flightsNode.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  flightsNode.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
});

onwardNode.addEventListener('click', async (event) => {
  const id = event.target.closest('button')?.dataset.flight;
  if (busy || !id) return;
  await openOther(id);
  if (requested !== id) return;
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
let seatObserver = null;
let mapInView = false;
let draftInView = false;
let wasInView = false;
let polling = null;
const seatPollingVisible = () =>
  !seatObserver || (!mapNode.hidden && mapInView) || Boolean(seat && !form.hidden && draftInView);

async function refreshSeats(resume = false, mode = 'poll') {
  if (busy || uncertain || globalThis.document.hidden) return;
  if (currentOwn() || mapNode.hidden || !itinerary || !seatPollingVisible()) return;
  if (mode === 'poll' && cabinEvents?.owns()) return;
  if (mode === 'poll' && cabinEvents?.canProbe()) mode = 'probe';
  const version = availabilityGeneration;
  const intended = requested;
  const plan = docked?.dataset.planKey;
  // Explicit opens and a newer generation must never wait for an old background poll.
  // Only polling is coalesced against the reads already running for its generation.
  if (
    polling?.version === version ||
    availabilityReads.has(version) ||
    opening?.version === version
  )
    return;
  if (
    resume &&
    mode === 'poll' &&
    !eventStale &&
    !cabinEvents?.blocked() &&
    lastAvailability?.version === version &&
    lastAvailability.intended === intended &&
    lastAvailability.plan === plan
  ) {
    const age = Date.now() - lastAvailability.at;
    if (age >= 0 && age < SEAT_REFRESH) return;
  }
  const job = { version };
  polling = job;
  try {
    const chosen = seat?.id;
    const previousPriceInputs = [skyclubMinutes, skyclubAdminDiscount];
    const requote = eventStale || cabinEvents?.blocked();
    let stale = false;
    const problem = await loadFlight(mode)
      .then((value) => {
        stale = value === false;
      })
      .catch(loadAnother)
      .catch((error) => error.message);
    if (
      version !== availabilityGeneration ||
      requested !== intended ||
      docked?.dataset.planKey !== plan
    )
      return;
    if (stale) return;
    if (problem === 'gone') statusText('gone');
    else if (chosen && !seat) statusText('taken');
    if (
      !busy &&
      !uncertain &&
      account &&
      seat &&
      !eventStale &&
      (requote ||
        previousPriceInputs[0] !== skyclubMinutes ||
        previousPriceInputs[1] !== skyclubAdminDiscount)
    )
      readFare();
    render();
  } finally {
    if (polling === job) polling = null;
  }
}

// A long cabin or the draft may be outside the viewport while the schedule is being read.
// Observe both: a visible active draft still needs current occupancy and fare inputs.
if (typeof globalThis.IntersectionObserver === 'function') {
  try {
    seatObserver = new globalThis.IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === mapNode) mapInView = entry.isIntersecting;
        if (entry.target === form) draftInView = entry.isIntersecting;
      }
      const inView = seatPollingVisible();
      syncCabinEvents();
      if (!wasInView && inView) void refreshSeats(true);
      wasInView = inView;
    });
    seatObserver.observe(mapNode);
    seatObserver.observe(form);
  } catch {
    seatObserver?.disconnect();
    seatObserver = null; // older or unavailable observer: preserve the original timer
  }
  if (seatObserver)
    document.addEventListener('visibilitychange', () => {
      syncCabinEvents();
      if (!document.hidden) void refreshSeats(true);
    });
}
globalThis.setInterval?.(refreshSeats, SEAT_REFRESH);

function syncCabinEvents() {
  if (!cabinEvents) return;
  const dropped = cabinEvents.sync({
    key: JSON.stringify([
      availabilityGeneration,
      generation,
      requested,
      docked?.dataset.planKey,
      itinerary?.id,
    ]),
    active: Boolean(
      globalThis.navigator?.onLine !== false &&
      !busy &&
      !uncertain &&
      !document.hidden &&
      !currentOwn() &&
      !mapNode.hidden &&
      itinerary &&
      seatPollingVisible() &&
      !selectingFlight(),
    ),
    sdkReady: Boolean(firebaseForEvents && globalThis.AbortSignal?.any),
    scheduled: scheduledCandidate,
    id: itinerary?.id,
    expiresAt: itinerary?.departsAt,
    home: Boolean(docked),
  });
  if (dropped && !busy && !uncertain && !currentOwn()) {
    eventStale = true;
    taken = new Map([...taken.keys()].map((id) => [id, '']));
    ++quotes;
    fare = null;
    quoteFailed = false;
    // Remove stale hover labels from retained DOM even on an observer-only exit.
    queueMicrotask(render);
  }
}
let eventSdk;
cabinEvents = createCabinEvents({
  async subscribe(path, next, error) {
    eventSdk ??= import('https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js');
    const sdk = await eventSdk.catch((error) => {
      eventSdk = null;
      throw error;
    });
    return sdk.onSnapshot(
      sdk.doc(sdk.getFirestore(firebaseForEvents), path),
      { includeMetadataChanges: true },
      next,
      error,
    );
  },
  refresh: (mode) => refreshSeats(true, mode),
  invalidate({ occupancy, layoutChanged }) {
    eventStale = true;
    taken = new Map((occupancy ?? [...taken.keys()]).map((id) => [id, '']));
    if (seat && (layoutChanged || taken.has(seat.id))) {
      if (taken.has(seat.id)) statusText('taken');
      seat = null;
    }
    ++quotes;
    fare = null;
    quoteFailed = false;
    render();
  },
});
if (!seatObserver)
  document.addEventListener('visibilitychange', () => {
    syncCabinEvents();
    if (!document.hidden) void refreshSeats(true);
  });
globalThis.addEventListener?.('pagehide', () => {
  if (cabinEvents.owns()) eventStale = true;
  cabinEvents.reset();
});
globalThis.addEventListener?.('pageshow', (event) => {
  if (event.persisted) {
    syncCabinEvents();
    void refreshSeats(true);
  }
});
globalThis.addEventListener?.('online', () => {
  syncCabinEvents();
  void refreshSeats(true);
});
globalThis.addEventListener?.('offline', () => {
  cabinEvents.reset();
  eventStale = true;
  render();
});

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
    if (itinerary || requested) ++availabilityGeneration;
    cabinEvents?.reset();
    eventStale = false;
    scheduledCandidate = false;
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
    quoteFailed = false;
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

// This one-shot layout reservation is only present on the standalone booking section.
// A visitor can leave it at any time; do not keep a blank viewport after failure or interaction.
const initialBookingEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
let initialBookingTimer;
function finishInitialBooking() {
  if (root.dataset.bookingInitial === undefined) return;
  delete root.dataset.bookingInitial;
  if (waiting()) render();
  clearTimeout(initialBookingTimer);
  for (const event of initialBookingEvents)
    document.removeEventListener(event, finishInitialBooking);
}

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
  const ranking = loadTop();
  if (!docked) {
    const availability = openFlight();
    Promise.allSettled([ranking, availability]).then(finishInitialBooking);
  } else followFlight();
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
  firebaseForEvents = firebase;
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
    cabinEvents?.reset();
    const id = ++generation;
    account = user;
    skyclubStatusDiscount = 0;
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

if (root.dataset.bookingInitial !== undefined) {
  // The page can be navigated before the service answers; never obstruct the help or other sections.
  for (const event of initialBookingEvents)
    document.addEventListener(event, finishInitialBooking, { passive: true });
  // A stalled configuration request must not reserve space indefinitely.
  initialBookingTimer = setTimeout(finishInitialBooking, 25000);
}

start().catch(() => {
  finishInitialBooking();
  startupFailed = true;
  endpoint = null;
  itinerary = null;
  statusText('unavailable');
  render();
});
