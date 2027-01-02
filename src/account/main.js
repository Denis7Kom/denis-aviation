import { airportCity } from '../live-flight/city.js';
import { flightTime, placeName } from '../data/airframe-words.js';
import { POLICY_VERSION } from '../data/policy-version.js';
import { replayWords } from '../data/replay-words.js';
import { skyclubPoints } from '../data/skyclub-points.js';
import { skyclubStatuses, XP_PER_LEVEL } from '../data/skyclub-economy.js';
import { skyclubWords } from '../data/skyclub-words.js';
import { resolveCabinLayout } from '../data/cabin-layouts.js';
import { notificationChannels } from './channels.js';
import { ownerPurchaseNotices } from './owner-notices.js';
import { telegramChannel } from './telegram.js';
import { flightLoader, waitingLines } from './loading.js';
import { notifier } from './notifier.js';
import { requestCard } from './requests.js';
import { passengerName } from '../booking/recovery.js';
import { notifyTicketChange } from '../booking/own-flights.js';
import { loadMotion, replacePass, signPass, still } from '../booking/ticket-motion.js';
import { ticketView } from '../booking/ticket-view.js';
import { scrollBox } from '../scroll-box.ts';
import { createReplay } from '../replay/player.js';
import { formerTicket, nearestTicket, seenReplacements, ticketGroups } from './tickets.js';
import { bindDailySpin } from './daily-spin.js';
import { ticketState } from './ticket-state.js';

const root = document.querySelector('.passenger-account');
const status = root.querySelector('[data-account-status]');
const login = root.querySelector('[data-account-login]');
const privateAreas = [...root.querySelectorAll('[data-account-private]')];
const guestHints = [...root.querySelectorAll('[data-account-guest]')];
const showPrivate = (visible) => {
  for (const area of privateAreas) area.hidden = !visible;
  for (const hint of guestHints) hint.hidden = visible;
};
const ticketNode = root.querySelector('[data-account-ticket]');
const showTicket = ticketView(ticketNode);
let opened = '';
const removal = root.querySelector('[data-booking-removal]');
const dataStatus = root.querySelector('[data-account-data-status]');
const nameForm = root.querySelector('[data-account-name-form]');
const nameInput = nameForm.elements.nickname;
const nameButton = nameForm.querySelector('button');
const nameStatus = root.querySelector('[data-account-name-status]');
let nameSaving = false;
let removingData = false;
let nameVersion = 0;
const waits = [...root.querySelectorAll('[data-account-wait]')];
const ticketsBox = root.querySelector('[data-tickets-box]');
const cabinetTop = root.querySelector('[data-cabinet-top]');
const nearest = root.querySelector('[data-nearest-ticket]');
const tierLine = root.querySelector('[data-cabinet-tier]');
let endpoint = '';
let user = null;
let generation = 0;
let lastData = null;
const replacements = seenReplacements();
let spinVersion = 0;
const dailySpin = bindDailySpin(root.querySelector('[data-daily-spin]'), {
  language: () => document.documentElement.lang,
  async claim(day) {
    if (!user || removingData) throw Error('unavailable');
    const id = generation;
    spinVersion++;
    const response = await api('/account/daily-spin', { day });
    if (id !== generation || removingData) return null;
    return response;
  },
  changed(response) {
    if (!lastData || removingData) return;
    spinVersion++;
    lastData.dailySpin = response.dailySpin;
    lastData.skyclub = response.wallet;
    if (Object.hasOwn(response, 'smHistory')) lastData.smHistory = response.smHistory;
    else delete lastData.smHistory;
    renderWalletHistory(lastData);
    // Do not recreate the ticket or replay UI after a wallet-only transaction.
    const balance = root.querySelector('[data-daily-balance]');
    if (balance) balance.textContent = response.wallet.availableSm + ' SM';
  },
});

const copy = {
  ru: {
    removed: 'Билеты, контакты и прогресс удалены.',
    openTicket: 'Открыть',
    transfer: 'Пересадка',
    loading: 'Готовим ваш кабинет',
    loadingDetail: 'Билеты, часы и уровень SkyClub уже на подходе',
    auth: 'Войдите через Google, чтобы открыть аккаунт.',
    unavailable: 'Личный кабинет сейчас недоступен. Попробуйте позже.',
    hour: 'ч',
    noTickets: 'Пока нет билетов.',
    noFlight: 'Предстоящих рейсов нет.',
    toSchedule: 'К расписанию',
    openPass: 'Открыть талон',
    seat: 'Место',
    pending: 'Ожидает подтверждения',
    credited: 'Подтверждён',
    reversed: 'Начисление отменено',
    cancelled: 'Отменён',
    flights: 'Завершённые рейсы',
    hours: 'Часы полёта',
    distance: 'Расстояние, км',
    airports: 'Аэропорты',
    countries: 'Страны',
    longest: 'Самый длинный рейс',
    toTier: 'До уровня',
    next: 'До следующего уровня',
    elite: 'Высший уровень достигнут',
    saved: 'Изменения сохранены.',
    invalid: 'Проверьте данные и повторите.',
    removing: 'Данные аккаунта удаляются.',
  },
  en: {
    removed: 'Tickets, contacts and progress deleted.',
    openTicket: 'Open',
    transfer: 'Transfer',
    loading: 'Getting your cabinet ready',
    loadingDetail: 'Your tickets, hours and SkyClub tier are on approach',
    auth: 'Sign in with Google to open your account.',
    unavailable: 'The account is unavailable. Try again later.',
    hour: 'h',
    noTickets: 'No tickets yet.',
    noFlight: 'No coming flights.',
    toSchedule: 'To the schedule',
    openPass: 'Open the pass',
    seat: 'Seat',
    pending: 'Awaiting verification',
    credited: 'Verified',
    reversed: 'Credit reversed',
    cancelled: 'Cancelled',
    flights: 'Completed flights',
    hours: 'Flight hours',
    distance: 'Distance, km',
    airports: 'Airports',
    countries: 'Countries',
    longest: 'Longest journey',
    toTier: 'To reach',
    next: 'Until next tier',
    elite: 'Highest tier reached',
    saved: 'Changes saved.',
    invalid: 'Check the details and try again.',
    removing: 'Account data removal is in progress.',
  },
  it: {
    removed: 'Biglietti, contatti e progressi eliminati.',
    openTicket: 'Apri',
    transfer: 'Scalo',
    loading: 'Prepariamo la tua area personale',
    loadingDetail: 'Biglietti, ore e livello SkyClub sono in avvicinamento',
    auth: 'Accedi con Google per aprire il tuo account.',
    unavailable: 'L’account non è disponibile. Riprova più tardi.',
    hour: 'h',
    noTickets: 'Non ci sono ancora biglietti.',
    noFlight: 'Nessun volo in programma.',
    toSchedule: 'All’orario',
    openPass: 'Apri la carta',
    seat: 'Posto',
    pending: 'In attesa di verifica',
    credited: 'Verificato',
    reversed: 'Accredito annullato',
    cancelled: 'Annullato',
    flights: 'Voli completati',
    hours: 'Ore di volo',
    distance: 'Distanza, km',
    airports: 'Aeroporti',
    countries: 'Paesi',
    longest: 'Viaggio più lungo',
    toTier: 'Per il livello',
    next: 'Al prossimo livello',
    elite: 'Livello massimo raggiunto',
    saved: 'Modifiche salvate.',
    invalid: 'Controlla i dati e riprova.',
    removing: 'Eliminazione dei dati dell’account in corso.',
  },
};

const language = () => (copy[document.documentElement.lang] ? document.documentElement.lang : 'ru');
const replay = createReplay((id) => api('/replay?flight=' + encodeURIComponent(id)), language);
const t = (key) => copy[language()][key] ?? copy[language()].unavailable;
const label = (key) => copy[language()][key];
function setStatus(key) {
  // The same words again would start the movement from the beginning.
  const drawn = key + language();
  if (key === 'loading' && status.dataset.drawn === drawn) return;
  status.dataset.drawn = drawn;
  status.dataset.code = key;
  if (key === 'loading') {
    const words = node('span', t(key));
    words.className = 'sr-only';
    status.replaceChildren(words, waitingLines());
  } else status.textContent = key ? t(key) : '';
  status.dataset.tone = ['', 'loading', 'saved', 'auth'].includes(key) ? '' : 'error';
  // Without data the cards of tickets and settings say why they are empty.
  for (const wait of waits) {
    wait.hidden = Boolean(lastData) || ['', 'auth'].includes(key);
    if (key === 'loading') wait.replaceChildren(waitingLines());
    else wait.textContent = wait.hidden ? '' : t(key);
    wait.dataset.tone = status.dataset.tone;
  }
  renderNearest();
}
const node = (tag, value = '') => {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
};
const sign = (d) => {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
};
const hours = (milliseconds) =>
  new Intl.NumberFormat(language(), { maximumFractionDigits: 1 }).format(milliseconds / 3600_000);
const date = (milliseconds) =>
  new Intl.DateTimeFormat(language(), { dateStyle: 'medium', timeStyle: 'short' }).format(
    milliseconds,
  );

async function api(path, payload, requester = user) {
  const response = await fetch(endpoint + path, {
    method: payload ? 'POST' : 'GET',
    headers: {
      authorization: 'Bearer ' + (await requester.getIdToken()),
      ...(payload ? { 'content-type': 'application/json' } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function renderMap(airports) {
  const holder = root.querySelector('[data-account-map]');
  const list = root.querySelector('[data-account-airports]');
  holder.replaceChildren();
  list.replaceChildren();
  if (!airports.length) return;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 720 360');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label('airports'));
  const project = ([longitude, latitude]) => [
    ((longitude + 180) * 720) / 360,
    ((90 - latitude) * 360) / 180,
  ];
  for (const polygon of window.DK_LAND ?? [])
    for (const ring of polygon) {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('class', 'account-land');
      path.setAttribute(
        'd',
        ring
          .map((point, index) => {
            const [x, y] = project(point);
            return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join('') + 'Z',
      );
      svg.append(path);
    }
  for (const airport of airports) {
    const [x, y] = project([airport.longitude, airport.latitude]);
    const pin = document.createElementNS(ns, 'circle');
    pin.setAttribute('cx', x.toFixed(1));
    pin.setAttribute('cy', y.toFixed(1));
    pin.setAttribute('r', '3.5');
    pin.setAttribute('class', 'account-pin');
    const title = document.createElementNS(ns, 'title');
    title.textContent = `${airport.code}${airport.country ? ` · ${airport.country}` : ''}`;
    pin.append(title);
    svg.append(pin);
    list.append(node('li', title.textContent));
  }
  holder.append(svg);
}

const departureTime = (milliseconds) => {
  const day = new Intl.DateTimeFormat(language(), {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return `${day.format(milliseconds)}, ${new Date(milliseconds).toISOString().slice(11, 16)} UTC`;
};

const city = (code) => airportCity(code, language()) || code;

// The ticket of the next flight at the top of the cabinet (DA-FR-303).
function renderNearest() {
  nearest.replaceChildren();
  if (!lastData) {
    const code = status.dataset.code;
    if (code === 'loading') return nearest.append(flightLoader(t(code), t('loadingDetail')));
    const line = node('p', code && code !== 'auth' ? t(code) : '');
    line.dataset.tone = status.dataset.tone;
    nearest.append(line);
    return;
  }
  const ticket = nearestTicket(lastData.tickets, lastData.journeys, Date.now());
  if (!ticket) {
    const link = node('a', t('toSchedule'));
    link.className = 'button';
    link.href = '../flights/#schedule';
    nearest.append(node('strong', t('noFlight')), link);
    return;
  }
  const open = node('button', t('openPass'));
  open.type = 'button';
  open.className = 'button primary';
  open.dataset.ticketReference = ticket.reference;
  nearest.append(
    node('strong', [ticket.departure, ticket.arrival].map(city).join(' → ')),
    node(
      'p',
      [
        ticket.callsign,
        `${ticket.departure} → ${ticket.arrival}`,
        `${t('seat')} ${ticket.seat}`,
        departureTime(ticket.departsAt),
      ]
        .filter(Boolean)
        .join(' · '),
    ),
    open,
  );
}

// The way from the passenger's hours to the next step of the climb (DA-FR-167).
function markNextTier(summary) {
  const line = document.querySelector?.('[data-club-next]');
  if (!line) return;
  line.hidden = !summary;
  if (!summary) return;
  const hours = new Intl.NumberFormat(language(), { maximumFractionDigits: 1 });
  line.textContent = summary.nextTier
    ? `${label('toTier')} ${summary.nextTier}: ${hours.format(
        (summary.nextTierAtMs - summary.durationMs) / 3600_000,
      )} ${label('hour')}`
    : label('elite');
}

// The podium of SkyClub tiers marks the passenger's current tier (DA-FR-142).
function markCurrentTier(tier) {
  for (const step of document.querySelectorAll?.('.club-podium li') ?? []) {
    const current = step.querySelector('b')?.textContent.trim() === tier;
    if (current) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  }
}

let awardAccount = '';
let seenAward = '';

function renderClub(wallet, legacy = false) {
  const block = document.querySelector?.('#club');
  if (!block) return;
  const line = block.querySelector('[data-club-next]');
  const note = block.querySelector('.club-note');
  const steps = [...block.querySelectorAll('.club-podium li')];
  const locale = language();
  const legacyNotes = {
    ru: 'Каждый час в небе приносит 100 SkyClub Points.',
    en: 'Every hour in the sky brings 100 SkyClub Points.',
    it: 'Ogni ora in cielo vale 100 SkyClub Points.',
  };
  const points = { ru: 'баллов', en: 'points', it: 'punti' };
  const format = new Intl.NumberFormat(locale);
  steps.forEach((step, index) => {
    const title = step.querySelector('b');
    const range = step.querySelector('span');
    const status = skyclubStatuses[index];
    const end = skyclubStatuses[index + 1]?.firstLevel;
    title.textContent = legacy && status.status === 'Legend' ? 'Elite' : status.status;
    range.textContent = legacy
      ? format.format(Number(range.dataset.legacyPoints)) + ' ' + points[locale]
      : `LVL ${status.firstLevel}${end ? '–' + (end - 1) : '+'} · ${status.discountPercent}%`;
  });
  note.textContent = legacy ? legacyNotes[locale] : skyclubWords[locale].points;
  if (wallet) {
    line.hidden = false;
    line.textContent = `${wallet.status} · LVL ${wallet.level} · ${skyclubWords[locale].discount} ${wallet.discountPercent}%`;
  }
}

const rankingSetting = root.querySelector('[data-skyclub-ranking-setting]');
const rankingToggle = rankingSetting?.querySelector('button');
const rankingStatus = rankingSetting?.querySelector('[role="status"]');
let rankingRequest = null;
let rankingFailure = false;

function renderRanking(enabled) {
  if (!rankingSetting || !rankingToggle || !rankingStatus) return;
  const available = typeof enabled === 'boolean';
  rankingSetting.hidden = !available;
  rankingToggle.setAttribute('aria-checked', String(available && enabled));
  rankingToggle.disabled = !available || rankingRequest === generation;
  rankingStatus.textContent = available && rankingFailure ? skyclubWords[language()].failed : '';
}

async function toggleRanking() {
  if (!lastData?.skyclub || rankingRequest === generation) return;
  const id = generation;
  const enabled = !lastData.skyclubRanking;
  rankingRequest = id;
  rankingFailure = false;
  renderRanking(Boolean(lastData.skyclubRanking));
  try {
    const result = await api('/account/skyclub-ranking', { enabled });
    if (id === generation && lastData) lastData.skyclubRanking = result.enabled;
  } catch {
    if (id === generation) rankingFailure = true;
  } finally {
    if (id === generation) {
      rankingRequest = null;
      renderRanking(lastData?.skyclub ? Boolean(lastData.skyclubRanking) : undefined);
    }
  }
}

rankingToggle?.addEventListener('click', toggleRanking);

const movementWords = {
  ru: {
    booking: 'Покупка билета',
    'seat-change': 'Изменение места',
    refund: 'Возврат за билет',
    reward: 'Награда за рейс',
    review: 'Корректировка рейса',
    'daily-spin': 'Ежедневная награда',
    recalculation: 'Перерасчёт',
    empty: 'Пока нет операций',
    partial: 'Доступная часть истории',
    unavailable: 'История пока недоступна',
  },
  en: {
    booking: 'Ticket purchase',
    'seat-change': 'Seat change',
    refund: 'Ticket refund',
    reward: 'Flight reward',
    review: 'Flight correction',
    'daily-spin': 'Daily reward',
    recalculation: 'Recalculation',
    empty: 'No transactions yet',
    partial: 'Available history',
    unavailable: 'History currently unavailable',
  },
  it: {
    booking: 'Acquisto biglietto',
    'seat-change': 'Cambio posto',
    refund: 'Rimborso biglietto',
    reward: 'Premio volo',
    review: 'Correzione volo',
    'daily-spin': 'Premio giornaliero',
    recalculation: 'Ricalcolo',
    empty: 'Nessuna operazione',
    partial: 'Cronologia disponibile',
    unavailable: 'Cronologia non disponibile',
  },
};
function renderWalletHistory(data) {
  const grid = root.querySelector('[data-account-history-grid]');
  const flight = root.querySelector('[data-account-history]');
  const section = root.querySelector('[data-account-sm-history]');
  const list = root.querySelector('[data-account-sm-movements]');
  const note = root.querySelector('[data-account-sm-note]');
  const enabled = Boolean(data.skyclub) && Object.hasOwn(data, 'smHistory');
  section.hidden = !enabled;
  grid.hidden = flight.hidden && !enabled;
  grid.classList.toggle('account-history-split', !flight.hidden && enabled);
  list.replaceChildren();
  note.hidden = true;
  if (!enabled) return;
  const locale = language();
  const words = movementWords[locale] ?? movementWords.ru;
  const history = data.smHistory;
  for (const entry of Array.isArray(history?.entries) ? history.entries.slice(0, 5) : []) {
    if (
      !Object.hasOwn(words, entry.category) ||
      ![
        'booking',
        'seat-change',
        'refund',
        'reward',
        'review',
        'daily-spin',
        'recalculation',
      ].includes(entry.category) ||
      !Number.isSafeInteger(entry.delta) ||
      !entry.delta
    )
      continue;
    const item = node('li');
    const amount = node(
      'strong',
      `${entry.delta > 0 ? '+' : '−'}${new Intl.NumberFormat(locale).format(Math.abs(entry.delta))} SM`,
    );
    amount.className = entry.delta > 0 ? 'account-sm-credit' : 'account-sm-debit';
    item.append(node('span', words[entry.category]), amount);
    list.append(item);
  }
  if (!history || !list.children.length || history.partial) {
    note.hidden = false;
    note.textContent = !history ? words.unavailable : history.partial ? words.partial : words.empty;
  }
}

function renderWallet(wallet) {
  const progress = root.querySelector('[data-account-progress]');
  const member = progress.parentElement;
  member.querySelector('.skyclub-account-controls')?.remove();
  if (!wallet) return;
  const words = skyclubWords[language()];
  progress.textContent = `${wallet.levelXp} / ${XP_PER_LEVEL} XP ${words.next} ${wallet.level + 1} · ${words.discount} ${wallet.discountPercent}%`;
  if (awardAccount !== user.uid) {
    awardAccount = user.uid;
    try {
      seenAward = sessionStorage.getItem('skyclub-award:' + user.uid) ?? '';
    } catch {
      seenAward = '';
    }
  }
  const award = wallet.lastAward;
  if (!award || award.id === seenAward) return;
  seenAward = award.id;
  try {
    sessionStorage.setItem('skyclub-award:' + user.uid, award.id);
  } catch {
    // The in-memory marker still prevents replays until the next visit.
  }
  const controls = node('div');
  controls.className = 'skyclub-account-controls';
  const notice = node('p');
  notice.setAttribute('role', 'status');
  controls.append(notice);
  member.append(controls);
  notice.textContent = `+${award.sm} SM · +${award.xp} XP · LVL ${wallet.level}`;
  if (!still()) {
    notice.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' },
      ],
      350,
    );
  }
}

function render(data) {
  const previous = lastData?.nickname ?? '';
  const name = data.nickname ?? '';
  if (
    !nameSaving &&
    (!lastData || nameInput.value === previous || nameInput.value === nameInput.defaultValue)
  ) {
    nameInput.defaultValue = name;
    nameInput.value = name;
  }
  lastData = data;
  dailySpin.render(data.dailySpin);
  purchaseNotices.setOwner(data.owner === true);
  showPrivate(true);
  markNextTier(data.summary);
  renderClub(data.skyclub, !data.skyclub);
  const tier = data.skyclub?.status ?? data.summary.tier;
  markCurrentTier(tier);
  root.querySelector('[data-account-nickname]').textContent = passengerName(data) || 'SkyClub';
  const shownTier = data.skyclub ? tier + ' · LVL ' + data.skyclub.level : tier;
  root.querySelector('[data-account-tier]').textContent = shownTier;
  tierLine.textContent = `SkyClub ${shownTier}`;
  renderNearest();
  root.querySelector('[data-account-progress]').textContent = data.summary.nextTier
    ? `${t('next')}: ${hours(Math.max(0, data.summary.nextTierAtMs - data.summary.durationMs))} ${t('hour')} · ${data.summary.nextTier}`
    : t('elite');
  renderWallet(data.skyclub);
  renderRanking(data.skyclub ? Boolean(data.skyclubRanking) : undefined);
  const statistics = root.querySelector('[data-account-statistics]');
  statistics.replaceChildren();
  for (const [title, value] of [
    [t('flights'), String(data.summary.completedFlights)],
    ...(data.skyclub
      ? [
          [skyclubWords[language()].available, data.skyclub.availableSm + ' SM'],
          [skyclubWords[language()].reserved, data.skyclub.reservedSm + ' SM'],
        ]
      : [
          [
            'SkyClub Points',
            new Intl.NumberFormat(language()).format(skyclubPoints(data.summary.durationMs)),
          ],
        ]),
    [t('hours'), hours(data.summary.durationMs)],
    [t('distance'), new Intl.NumberFormat(language()).format(data.summary.distanceKm)],
    [t('airports'), String(data.summary.airports.length)],
    [t('countries'), String(data.summary.countries)],
    [t('longest'), `${hours(data.summary.longestFlightMs)} ${t('hour')}`],
  ]) {
    const tile = node('div');
    const amount = node('dd', value);
    if (data.skyclub && title === skyclubWords[language()].available)
      amount.setAttribute('data-daily-balance', '');
    tile.append(node('dt', title), amount);
    statistics.append(tile);
  }
  const visited = data.summary.airports.length > 0;
  const flown = data.journeys.length > 0;
  root.querySelector('[data-account-visited]').hidden = !visited;
  root.querySelector('[data-account-history]').hidden = !flown;
  renderMap(data.summary.airports);
  const history = root.querySelector('[data-account-journeys]');
  history.replaceChildren();
  for (const journey of data.journeys) {
    const item = node('li');
    item.append(node('strong', `${journey.departure} → ${journey.arrival}`));
    item.append(
      node(
        'span',
        `${date(journey.blockOnAt)} · ${hours(journey.durationMs)} ${t('hour')} · ${t(journey.status)}`,
      ),
    );
    history.append(item);
  }
  renderWalletHistory(data);
  const tickets = root.querySelector('[data-account-tickets]');
  tickets.replaceChildren();
  if (!data.tickets.length) {
    const none = node('li', t('noTickets'));
    none.className = 'cabinet-none';
    tickets.append(none);
  }
  // Coming flights first, and a replaced ticket right above the one issued instead (DA-FR-195).
  const groups = ticketGroups(data.tickets, data.journeys, Date.now());
  for (const ticket of groups.flat()) {
    const journey = data.journeys.find((item) => item.reference === ticket.reference);
    const route = `${ticket.departure} → ${ticket.arrival}`;
    const item = node('li');
    const line = node('div');
    const next = data.tickets.find(({ replaces }) => replaces === ticket.reference);
    const state = ticketState(ticket, { journey, next, language: language() });
    line.append(node('strong', route), node('span', state.facts));
    // The passenger flies on from another own ticket (DA-FR-219).
    if (ticket.transfer) {
      const { airport, minutes } = ticket.transfer;
      const time = flightTime(minutes * 60_000, language());
      line.append(node('small', `${t('transfer')}: ${placeName(airport, language())}, ${time}`));
    }
    const chip = node('span');
    chip.className = 'chip ticket-chip';
    chip.dataset.tone = state.tone;
    chip.append(sign(state.sign), state.label);
    const meaning = node('p', state.line);
    meaning.className = 'ticket-line';
    if (ticket.replacedBy) item.dataset.replaced = '';
    const open = node('button', t('openTicket'));
    open.type = 'button';
    open.className = 'button';
    open.setAttribute('aria-label', `${t('openTicket')}: ${route}, ${ticket.seat}`);
    open.dataset.ticketReference = ticket.reference;
    item.append(line, chip, meaning);
    if (journey?.replay) {
      const again = node('button', replayWords[language()].replay);
      again.type = 'button';
      again.className = 'button';
      again.setAttribute('aria-label', `${again.textContent}: ${route}`);
      again.addEventListener('click', () => replay.open({ id: journey.flight, title: route }));
      const buttons = node('div');
      buttons.className = 'row-buttons';
      buttons.append(again, open);
      item.append(buttons);
    } else item.append(open);
    tickets.append(item);
  }
  renderTicket();
}

let ticketActions;

function renderSkyClubTicket(ticket) {
  if (ticketActions) ticketActions.hidden = true;
  if (!ticket?.skyclubPrice || ticket.status === 'cancelled' || !ticket.skyclubCanChange) return;
  if (!ticketActions) {
    ticketActions = node('section');
    ticketActions.className = 'skyclub-card';
    ticketNode.after(ticketActions);
  }
  ticketActions.hidden = false;
  const words = skyclubWords[language()];
  const note = node('p', words.refund);
  note.setAttribute('role', 'status');
  const button = (text, run, variant = '') => {
    const element = node('button', text);
    element.type = 'button';
    element.className = 'button ' + variant;
    element.addEventListener('click', run);
    return element;
  };
  const id = generation;
  const announce = (error) => {
    if (id === generation)
      note.textContent =
        error.message === 'insufficientSm'
          ? words.insufficient
          : error.message === 'quoteChanged'
            ? words.changed
            : words.failed;
  };
  const busy = async (control, action) => {
    control.disabled = true;
    try {
      await action();
    } catch (error) {
      announce(error);
    } finally {
      control.disabled = false;
    }
  };
  const cancel = button(
    words.cancel,
    () => {
      cancel.replaceWith(
        button(
          words.confirmCancel,
          (event) =>
            busy(event.currentTarget, async () => {
              await api('/account/ticket/cancel', { reference: ticket.reference });
              if (id !== generation) return;
              notifyTicketChange();
              await refresh();
            }),
          'danger',
        ),
      );
    },
    'danger',
  );
  const edit = button(words.seat, (event) =>
    busy(event.currentTarget, async () => {
      const cabin = await api('/account/cabin?flight=' + encodeURIComponent(ticket.id));
      if (id !== generation || opened !== ticket.reference) return;
      const select = node('select');
      const label = node('label', words.seat);
      const placeholder = node('option', words.seat);
      placeholder.value = '';
      select.append(placeholder);
      const layout = resolveCabinLayout(ticket.aircraft, ticket);
      const taken = new Set(cabin.taken);
      for (const section of layout.sections) {
        const group = node('optgroup');
        for (const seat of section.rows.flatMap(({ blocks }) => blocks.flat())) {
          if (taken.has(seat.id)) continue;
          const facts = seatFacts(seat, language(), false);
          group.label = facts.cabin;
          const option = node('option', `${seat.id} · ${facts.place}`);
          option.value = seat.id;
          group.append(option);
        }
        if (group.children.length) select.append(group);
      }
      const confirmation = node('div');
      let revision = 0;
      select.addEventListener('change', async () => {
        const requested = ++revision;
        confirmation.replaceChildren();
        const seat = select.value;
        if (!seat) return;
        try {
          const quote = await api('/account/ticket/seat', {
            reference: ticket.reference,
            seat,
            action: 'quote',
          });
          if (requested !== revision || id !== generation || opened !== ticket.reference) return;
          const operation = crypto.randomUUID();
          const confirm = button(
            words.confirmSeat,
            (event) =>
              busy(event.currentTarget, async () => {
                await api('/account/ticket/seat', {
                  reference: ticket.reference,
                  seat,
                  action: 'change',
                  operation,
                  skyclubQuote: quote.skyclubQuote,
                });
                if (id !== generation) return;
                notifyTicketChange();
                await refresh();
              }),
            'primary',
          );
          confirmation.append(node('p', `${words.difference} ${quote.differenceSm} SM`), confirm);
        } catch (error) {
          if (requested === revision) announce(error);
        }
      });
      label.append(select);
      edit.replaceWith(label, confirmation);
      select.focus();
    }),
  );
  ticketActions.replaceChildren(note, cancel, edit);
  if (ticket.skyclubOffer) {
    const operation = crypto.randomUUID();
    const accept = button(
      words.accept,
      (event) =>
        busy(event.currentTarget, async () => {
          await api('/account/ticket/seat', {
            reference: ticket.reference,
            action: 'accept',
            operation,
          });
          if (id !== generation) return;
          notifyTicketChange();
          await refresh();
        }),
      'primary',
    );
    ticketActions.prepend(
      node(
        'p',
        `${words.seat} ${ticket.seat} · ${words.refunded} ${ticket.skyclubOffer.refundedSm} SM`,
      ),
      accept,
    );
  }
}

function renderTicket() {
  const ticket = lastData?.tickets.find((item) => item.reference === opened);
  const former = formerTicket(ticket, lastData?.tickets);
  showTicket(ticket ?? null, language(), lastData?.journeys, former);
  renderSkyClubTicket(ticket);
  if (!former || !replacements.isNew(ticket)) return showTicket.sign(signPass);
  // Once per replacement on this device (DA-FR-196).
  replacements.add(ticket);
  showTicket.replace(replacePass);
}

function openTicket(event) {
  const reference = event.target.closest('button')?.dataset.ticketReference;
  if (!reference) return;
  opened = reference;
  renderTicket();
  ticketNode.focus();
}
for (const place of [nearest, root.querySelector('[data-account-tickets]')])
  place.addEventListener('click', openTicket);

// The ticket in the menu of the profile leads here (DA-FR-323): the nearest ticket opens by itself.
function openLinked() {
  if (location.hash !== '#ticket' || !lastData) return;
  nearest.querySelector('[data-ticket-reference]')?.click();
}
window.addEventListener('hashchange', openLinked);

scrollBox(ticketsBox, root.querySelector('[data-account-tickets]'));

// A name change is a deliberate action in Settings, never a side effect of booking.
function setNameStatus(key) {
  nameStatus.dataset.code = key;
  nameStatus.textContent = key ? t(key) : '';
  nameStatus.dataset.tone = ['', 'saved'].includes(key) ? '' : 'error';
}
nameForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!user || !lastData || nameSaving || removingData || !nameForm.reportValidity()) return;
  const nickname = nameInput.value.trim();
  if (!nickname) return setNameStatus('invalid');
  const id = generation;
  const requester = user;
  nameSaving = true;
  nameButton.disabled = true;
  nameInput.readOnly = true;
  syncRemoval();
  setNameStatus('');
  try {
    const result = await api('/account/profile', { action: 'rename', nickname }, requester);
    if (id !== generation) return;
    nameVersion++;
    nameInput.defaultValue = result.nickname;
    nameInput.value = result.nickname;
    render({ ...lastData, nickname: result.nickname });
    notifyTicketChange();
    setNameStatus('saved');
  } catch (error) {
    if (id === generation) setNameStatus(error.message === 'details' ? 'invalid' : error.message);
  } finally {
    if (id === generation) {
      nameSaving = false;
      nameButton.disabled = false;
      nameInput.readOnly = false;
      syncRemoval();
    }
  }
});

// Removal of the reservation data (DA-FR-154, #218, #272).
function setDataStatus(key) {
  dataStatus.dataset.code = key;
  dataStatus.textContent = key ? t(key) : '';
  dataStatus.dataset.tone = ['', 'loading', 'removed'].includes(key) ? '' : 'error';
}
const removalButton = removal.querySelector('button');
const syncRemoval = () => {
  removalButton.disabled = !removal.querySelector('input').checked || removingData || nameSaving;
};
const emptySummary = {
  completedFlights: 0,
  durationMs: 0,
  distanceKm: 0,
  longestFlightMs: 0,
  tier: 'Explorer',
  nextTier: 'Bronze',
  nextTierAtMs: 3600_000,
  airports: [],
  countries: 0,
};
syncRemoval();
removal.addEventListener('change', syncRemoval);
removal.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (
    !user ||
    !lastData ||
    removingData ||
    nameSaving ||
    dailySpin.busy() ||
    !removal.reportValidity()
  )
    return;
  const id = generation;
  removingData = true;
  dailySpin.reset();
  spinVersion++;
  removalButton.disabled = true;
  nameButton.disabled = true;
  nameInput.readOnly = true;
  try {
    // Addresses, chats and devices go too. If one half fails, the same button repeats both.
    const [channel, data] = await Promise.allSettled([
      notifier(user, '/account/forget', {}),
      api('/data-removal', { confirm: true }),
    ]);
    if (id !== generation) return;
    if (data.status === 'rejected') throw data.reason;
    if (channel.status === 'rejected') throw channel.reason;
    opened = '';
    removal.reset();
    removal.closest('details').open = false;
    nameVersion++;
    nameInput.defaultValue = '';
    nameInput.value = '';
    setNameStatus('');
    render({
      ...lastData,
      nickname: '',
      tickets: [],
      journeys: [],
      summary: emptySummary,
      skyclub: undefined,
      dailySpin: undefined,
      smHistory: undefined,
    });
    telegram.refresh();
    channels.refresh();
    setDataStatus('removed');
  } catch (error) {
    if (id === generation) setDataStatus(error.message);
  } finally {
    if (id === generation) {
      removingData = false;
      nameButton.disabled = false;
      nameInput.readOnly = false;
      syncRemoval();
    }
  }
});

let firebase = null;
const purchaseNotices = ownerPurchaseNotices(root.querySelector('[data-owner-purchase-notices]'), {
  api,
  language,
});
const channels = notificationChannels(root, {
  language: () => language(),
  context: () => ({ user, app: firebase, language: language() }),
});

const telegram = telegramChannel(root.querySelector('[data-telegram]'), {
  language: () => language(),
  user: () => user,
});

const requests = requestCard(root.querySelector('[data-newest-request]'), () => language());

// End the initial-only reservation; subsequent refreshes keep the ordinary cabinet UI.
const initialAccountEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
const initialAccountHash = location.hash;
let initialAccountTimer;
const leaveInitialAccount = () => finishInitialAccount(false);
function finishInitialAccount(align = false) {
  if (root.dataset.accountInitial === undefined) return;
  delete root.dataset.accountInitial;
  clearTimeout(initialAccountTimer);
  for (const event of initialAccountEvents)
    document.removeEventListener(event, leaveInitialAccount);
  // Preserve direct links after the hidden content has obtained its final layout.
  if (align && initialAccountHash && location.hash === initialAccountHash) {
    const target = document.getElementById(initialAccountHash.slice(1));
    if (target && root.contains(target))
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

async function refresh() {
  const id = generation;
  const requester = user;
  setStatus('loading');
  const result = await api('/account/reconcile?include=account', {}, requester);
  if (id !== generation) return;
  const data = result?.account ?? (await api('/account', undefined, requester));
  if (id !== generation) return;
  readAt = Date.now();
  if (data.consentVersion !== POLICY_VERSION)
    await api('/account/consent', { version: POLICY_VERSION }, requester).catch(() => {});
  if (id !== generation) return;
  // «Админка» stands at the top for a member of the staff, on this device from now on.
  if (data.staff) root.querySelector('[data-cabinet-admin]').hidden = false;
  try {
    if (data.staff) localStorage.setItem('dk-aviation-staff', user.uid);
    else localStorage.removeItem('dk-aviation-staff');
  } catch {
    // Without the storage the address of the page still works.
  }
  // A replacement the passenger has not seen yet opens by itself.
  const news = ticketGroups(data.tickets, data.journeys, Date.now())
    .map((group) => group.at(-1))
    .find((ticket) => replacements.isNew(ticket));
  if (news) {
    opened = news.reference;
    await loadMotion();
    if (id !== generation) return;
  }
  render(data);
  setStatus('');
  finishInitialAccount(true);
  openLinked();
  telegram.refresh();
  channels.refresh();
}

// The installed site stays open for hours: when it comes back to the screen, the states of the
// tickets are read again (DA-FR-371).
let readAt = 0;
window.addEventListener('focus', async () => {
  if (!lastData || nameSaving || removingData || dailySpin.busy() || Date.now() - readAt < 60_000)
    return;
  readAt = Date.now();
  const id = generation;
  const version = nameVersion;
  const spin = spinVersion;
  const data = await api('/account').catch(() => null);
  if (
    !data ||
    id !== generation ||
    version !== nameVersion ||
    spin !== spinVersion ||
    dailySpin.busy() ||
    removingData ||
    nameSaving
  )
    return;
  const list = root.querySelector('[data-account-tickets]');
  const pressed = list.contains(document.activeElement) && document.activeElement;
  render(data);
  purchaseNotices.refresh();
  if (pressed?.dataset.ticketReference)
    list.querySelector(`[data-ticket-reference="${pressed.dataset.ticketReference}"]`)?.focus();
});

async function start() {
  const config = await fetch('../booking-config.json', { cache: 'no-store' }).then((response) =>
    response.json(),
  );
  if (!config.apiBase) throw new Error('unavailable');
  const url = new URL(config.apiBase);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new Error('unavailable');
  endpoint = url.href.replace(/\/$/, '');
  const [app, sdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js'),
  ]);
  firebase = app.getApps().length
    ? app.getApp()
    : app.initializeApp({
        apiKey: 'AIzaSyDNhB8EMckVFlh3r2hSJr9KRZv6Pjlv65w',
        authDomain: 'denis-komarov---aviation.firebaseapp.com',
        projectId: 'denis-komarov---aviation',
        appId: '1:700960122590:web:6dd66719232e8aaa35c44f',
        messagingSenderId: '700960122590',
      });
  const auth = sdk.getAuth(firebase);
  // A reply read on the requests page is no longer new here.
  window.addEventListener('pageshow', () => requests.draw());
  window.addEventListener('storage', () => requests.draw());
  login.addEventListener('click', () => {
    const provider = new sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    sdk.signInWithPopup(auth, provider).catch(() => {
      setStatus('auth');
      status.dataset.tone = 'error';
    });
  });
  sdk.onAuthStateChanged(auth, async (current) => {
    const id = ++generation;
    dailySpin.reset();
    spinVersion++;
    purchaseNotices.reset();
    user = current;
    replay.close();
    lastData = null;
    nameSaving = false;
    removingData = false;
    nameVersion++;
    nameInput.defaultValue = '';
    nameInput.value = '';
    nameInput.readOnly = false;
    nameButton.disabled = false;
    setNameStatus('');
    showPrivate(false);
    // Signed in: no guest texts, even while the data loads or the service is down.
    for (const hint of guestHints) hint.hidden = Boolean(current);
    cabinetTop.hidden = !current;
    tierLine.textContent = '';
    if (ticketActions) ticketActions.hidden = true;
    awardAccount = '';
    renderClub(null);
    root.querySelector('.skyclub-account-controls')?.remove();
    rankingRequest = null;
    rankingFailure = false;
    renderRanking();
    markCurrentTier(null);
    markNextTier(null);
    root.querySelector('[data-account-statistics]').replaceChildren();
    root.querySelector('[data-account-map]').replaceChildren();
    root.querySelector('[data-account-airports]').replaceChildren();
    root.querySelector('[data-account-journeys]').replaceChildren();
    root.querySelector('[data-account-history]').hidden = true;
    renderWalletHistory({});
    root.querySelector('[data-account-tickets]').replaceChildren();
    opened = '';
    removal.reset();
    removal.closest('details').open = false;
    syncRemoval();
    setDataStatus('');
    ticketsBox.scrollTop = 0;
    requests.show(current, firebase);
    renderTicket();
    login.hidden = Boolean(current);
    setStatus(current ? 'loading' : 'auth');
    if (current) {
      try {
        await refresh();
      } catch (error) {
        if (id === generation) setStatus(error.message);
      } finally {
        if (id === generation) finishInitialAccount(true);
      }
    } else finishInitialAccount(true);
  });
}

if (root.dataset.accountInitial !== undefined) {
  for (const event of initialAccountEvents)
    document.addEventListener(event, leaveInitialAccount, { passive: true });
  initialAccountTimer = setTimeout(leaveInitialAccount, 25000);
}
setStatus('loading');
start().catch(() => {
  setStatus('unavailable');
  requests.unavailable();
  finishInitialAccount(true);
});

new MutationObserver(() => {
  if (lastData) {
    render(lastData);
    channels.draw();
    purchaseNotices.draw();
    telegram.draw();
  }
  if (status.dataset.code) setStatus(status.dataset.code);
  requests.draw();
  if (dataStatus.dataset.code) setDataStatus(dataStatus.dataset.code);
  if (nameStatus.dataset.code) setNameStatus(nameStatus.dataset.code);
}).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
