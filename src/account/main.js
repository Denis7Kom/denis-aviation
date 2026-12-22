import { skyclubPoints } from '../data/skyclub-points.js';
import { notificationChannels } from './channels.js';
import { notifier } from './notifier.js';
import { ticketView } from '../booking/ticket-view.js';

const root = document.querySelector('.passenger-account');
const status = root.querySelector('[data-account-status]');
const login = root.querySelector('[data-account-login]');
const privateAreas = [...root.querySelectorAll('[data-account-private]')];
const guestHints = [...root.querySelectorAll('[data-account-guest]')];
const showPrivate = (visible) => {
  for (const area of privateAreas) area.hidden = !visible;
  for (const hint of guestHints) hint.hidden = visible;
};
const profile = root.querySelector('[data-account-profile]');
const review = root.querySelector('[data-account-review]');
const ticketNode = root.querySelector('[data-account-ticket]');
const showTicket = ticketView(ticketNode);
let opened = '';
const lookup = root.querySelector('[data-ticket-lookup]');
const removal = root.querySelector('[data-booking-removal]');
const dataStatus = root.querySelector('[data-account-data-status]');
let looked = null;
const reviewTimes = root.querySelector('[data-review-times]');
// DA-FR-133: version of docs/PRIVACY_POLICY.md accepted by signing in.
const POLICY_VERSION = '2.0';
let endpoint = '';
let user = null;
let generation = 0;
let lastData = null;

const copy = {
  ru: {
    removed: 'Билеты, контакты и прогресс удалены.',
    badReference: 'Проверьте номер билета.',
    openTicket: 'Открыть билет',
    tgOn: 'Подключён',
    tgOff: 'Не подключён',
    tgGet: 'Подключить',
    tgUnlink: 'Отключить',
    tgWait: 'Нажмите Start в Telegram. Подключение подтверждается в течение 5 минут.',
    tgDown: 'Сервис уведомлений недоступен. Попробуйте позже.',
    loading: 'Загружаем ваш аккаунт…',
    auth: 'Войдите через Google, чтобы открыть аккаунт.',
    unavailable: 'Личный кабинет сейчас недоступен. Попробуйте позже.',
    hour: 'ч',
    noTickets: 'Пока нет билетов.',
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
    details: 'Проверьте ник или основание проверки.',
    removing: 'Данные аккаунта удаляются.',
    notFound: 'Билет не найден.',
  },
  en: {
    removed: 'Tickets, contacts and progress deleted.',
    badReference: 'Check the ticket reference.',
    openTicket: 'Open ticket',
    tgOn: 'Connected',
    tgOff: 'Not connected',
    tgGet: 'Connect',
    tgUnlink: 'Disconnect',
    tgWait: 'Press Start in Telegram. The connection is confirmed within 5 minutes.',
    tgDown: 'The notification service is unavailable. Try again later.',
    loading: 'Loading your account…',
    auth: 'Sign in with Google to open your account.',
    unavailable: 'The account is unavailable. Try again later.',
    hour: 'h',
    noTickets: 'No tickets yet.',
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
    details: 'Check the nickname or review reason.',
    removing: 'Account data removal is in progress.',
    notFound: 'Ticket not found.',
  },
  it: {
    removed: 'Biglietti, contatti e progressi eliminati.',
    badReference: 'Controlla il riferimento del biglietto.',
    openTicket: 'Apri il biglietto',
    tgOn: 'Collegato',
    tgOff: 'Non collegato',
    tgGet: 'Collega',
    tgUnlink: 'Scollega',
    tgWait: 'Premi Start in Telegram. Il collegamento viene confermato entro 5 minuti.',
    tgDown: 'Il servizio di notifica non è disponibile. Riprova più tardi.',
    loading: 'Caricamento del tuo account…',
    auth: 'Accedi con Google per aprire il tuo account.',
    unavailable: 'L’account non è disponibile. Riprova più tardi.',
    hour: 'h',
    noTickets: 'Non ci sono ancora biglietti.',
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
    details: 'Controlla il soprannome o il motivo.',
    removing: 'Eliminazione dei dati dell’account in corso.',
    notFound: 'Biglietto non trovato.',
  },
};

const language = () => (copy[document.documentElement.lang] ? document.documentElement.lang : 'ru');
const t = (key) => copy[language()][key] ?? copy[language()].unavailable;
const label = (key) => copy[language()][key];
function setStatus(key) {
  status.dataset.code = key;
  status.textContent = key ? t(key) : '';
  status.dataset.tone = ['', 'loading', 'saved', 'auth'].includes(key) ? '' : 'error';
}
const node = (tag, value = '') => {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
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

function render(data) {
  lastData = data;
  showPrivate(true);
  markCurrentTier(data.summary.tier);
  markNextTier(data.summary);
  review.hidden = !data.owner;
  profile.elements.nickname.value = data.nickname;
  root.querySelector('[data-account-nickname]').textContent = data.nickname || 'SkyClub';
  root.querySelector('[data-account-tier]').textContent = data.summary.tier;
  root.querySelector('[data-account-progress]').textContent = data.summary.nextTier
    ? `${t('next')}: ${hours(Math.max(0, data.summary.nextTierAtMs - data.summary.durationMs))} ${t('hour')} · ${data.summary.nextTier}`
    : t('elite');
  const statistics = root.querySelector('[data-account-statistics]');
  statistics.replaceChildren();
  for (const [title, value] of [
    [t('flights'), String(data.summary.completedFlights)],
    [
      'SkyClub Points',
      new Intl.NumberFormat(language()).format(skyclubPoints(data.summary.durationMs)),
    ],
    [t('hours'), hours(data.summary.durationMs)],
    [t('distance'), new Intl.NumberFormat(language()).format(data.summary.distanceKm)],
    [t('airports'), String(data.summary.airports.length)],
    [t('countries'), String(data.summary.countries)],
    [t('longest'), `${hours(data.summary.longestFlightMs)} ${t('hour')}`],
  ]) {
    const tile = node('div');
    tile.append(node('dt', title), node('dd', value));
    statistics.append(tile);
  }
  const visited = data.summary.airports.length > 0;
  const flown = data.journeys.length > 0;
  root.querySelector('[data-account-empty]').hidden = visited || flown;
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
  const tickets = root.querySelector('[data-account-tickets]');
  tickets.replaceChildren();
  if (!data.tickets.length) tickets.append(node('li', t('noTickets')));
  for (const ticket of data.tickets) {
    const journey = data.journeys.find((item) => item.reference === ticket.reference);
    const item = node('li');
    const line = node('span');
    line.append(
      node('strong', `${ticket.departure} → ${ticket.arrival} · ${ticket.seat}`),
      node(
        'span',
        ` · ${ticket.reference.slice(0, 8)} · ${t(ticket.status === 'cancelled' ? 'cancelled' : (journey?.status ?? 'pending'))}`,
      ),
    );
    const open = node('button', t('openTicket'));
    open.type = 'button';
    open.className = 'button';
    open.dataset.ticketReference = ticket.reference;
    item.append(line, open);
    tickets.append(item);
  }
  renderTicket();
}

function renderTicket() {
  const ticket =
    lastData?.tickets.find((item) => item.reference === opened) ??
    (looked?.reference === opened ? looked : null);
  showTicket(ticket ?? null, language(), lastData?.journeys);
}

root.querySelector('[data-account-tickets]').addEventListener('click', (event) => {
  const reference = event.target.closest('button')?.dataset.ticketReference;
  if (!reference) return;
  opened = reference;
  renderTicket();
  ticketNode.focus();
});

// Ticket by reference and removal of the reservation data (DA-FR-154, #218).
function setDataStatus(key) {
  dataStatus.dataset.code = key;
  dataStatus.textContent = key ? t(key) : '';
  dataStatus.dataset.tone = ['', 'loading', 'removed'].includes(key) ? '' : 'error';
}
lookup.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!user) return;
  const reference = lookup.elements.reference.value.trim().toLowerCase();
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(reference))
    return setDataStatus('badReference');
  const id = generation;
  const button = lookup.querySelector('button');
  button.disabled = true;
  try {
    const receipt = await api('/tickets/' + reference);
    if (id !== generation) return;
    looked = receipt;
    opened = receipt.reference;
    setDataStatus('');
    renderTicket();
    ticketNode.focus();
  } catch (error) {
    if (id === generation) setDataStatus(error.message);
  } finally {
    button.disabled = false;
  }
});

const removalButton = removal.querySelector('button');
const syncRemoval = () => {
  removalButton.disabled = !removal.querySelector('input').checked;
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
  if (!user || !lastData || !removal.reportValidity()) return;
  const id = generation;
  removalButton.disabled = true;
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
    looked = null;
    lookup.reset();
    removal.reset();
    render({ ...lastData, nickname: '', tickets: [], journeys: [], summary: emptySummary });
    telegramRefresh();
    channels.refresh();
    setDataStatus('removed');
  } catch (error) {
    if (id === generation) setDataStatus(error.message);
  } finally {
    syncRemoval();
  }
});

let firebase = null;
const channels = notificationChannels(root, {
  language: () => language(),
  context: () => ({ user, app: firebase, language: language() }),
});

// Telegram channel (DA-FR-135).
const telegram = root.querySelector('[data-telegram]');
const telegramState = telegram.querySelector('[data-telegram-state]');
const telegramConnect = telegram.querySelector('[data-telegram-connect]');
const telegramOpen = telegram.querySelector('[data-telegram-open]');
const telegramUnlink = telegram.querySelector('[data-telegram-unlink]');
let telegramTimer = 0;
const telegramLink = (action) => notifier(user, '/telegram/link', { action });
function telegramView(linked, waiting = false) {
  telegramState.dataset.tone = '';
  telegramState.textContent = waiting ? t('tgWait') : linked ? t('tgOn') : t('tgOff');
  telegramConnect.textContent = t('tgGet');
  telegramUnlink.textContent = t('tgUnlink');
  telegramConnect.hidden = linked;
  telegramUnlink.hidden = !linked;
  if (linked || !waiting) telegramOpen.hidden = true;
}
async function telegramRefresh() {
  clearTimeout(telegramTimer);
  try {
    const { linked } = await telegramLink('status');
    telegramView(linked, !telegramOpen.hidden && !linked);
    if (!telegramOpen.hidden && !linked) telegramTimer = setTimeout(telegramRefresh, 8000);
  } catch {
    telegramState.textContent = t('tgDown');
    telegramState.dataset.tone = 'error';
  }
}
telegramConnect.addEventListener('click', async () => {
  telegramConnect.disabled = true;
  try {
    const { url } = await telegramLink('code');
    telegramOpen.href = url;
    telegramOpen.hidden = false;
    telegramView(false, true);
    telegramTimer = setTimeout(telegramRefresh, 8000);
  } catch {
    telegramState.textContent = t('tgDown');
    telegramState.dataset.tone = 'error';
  } finally {
    telegramConnect.disabled = false;
  }
});
telegramUnlink.addEventListener('click', async () => {
  try {
    await telegramLink('unlink');
    telegramView(false);
  } catch {
    telegramState.textContent = t('tgDown');
    telegramState.dataset.tone = 'error';
  }
});

async function refresh() {
  const id = generation;
  setStatus('loading');
  await api('/account/reconcile', {});
  const data = await api('/account');
  if (data.consentVersion !== POLICY_VERSION)
    await api('/account/consent', { version: POLICY_VERSION }).catch(() => {});
  if (id !== generation) return;
  render(data);
  telegramRefresh();
  channels.refresh();
  setStatus('');
}

profile.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!user || !profile.reportValidity()) return;
  const requester = user;
  const id = generation;
  const button = profile.querySelector('button');
  button.disabled = true;
  try {
    await api('/account/profile', { nickname: profile.elements.nickname.value }, requester);
    if (id !== generation) return;
    await refresh();
    setStatus('saved');
  } catch (error) {
    if (id === generation) setStatus(error.message);
  } finally {
    button.disabled = false;
  }
});

function syncReviewFields() {
  reviewTimes.hidden = review.elements.action.value !== 'correct';
  for (const name of ['blockOffAt', 'blockOnAt'])
    review.elements[name].required = !reviewTimes.hidden;
}
review.elements.action.addEventListener('change', syncReviewFields);
review.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!user || !review.reportValidity()) return;
  const requester = user;
  const id = generation;
  const button = review.querySelector('button');
  button.disabled = true;
  const input = {
    reference: review.elements.reference.value.trim(),
    action: review.elements.action.value,
    reason: review.elements.reason.value,
  };
  if (input.action === 'correct') {
    input.blockOffAt = new Date(review.elements.blockOffAt.value).getTime();
    input.blockOnAt = new Date(review.elements.blockOnAt.value).getTime();
  }
  try {
    await api('/admin/review', input, requester);
    if (id !== generation) return;
    await refresh();
    review.reset();
    syncReviewFields();
    setStatus('saved');
  } catch (error) {
    if (id === generation) setStatus(error.message);
  } finally {
    button.disabled = false;
  }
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
  login.addEventListener('click', () => {
    const provider = new sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    sdk.signInWithPopup(auth, provider).catch(() => {
      setStatus('auth');
      status.dataset.tone = 'error';
    });
  });
  sdk.onAuthStateChanged(auth, async (current) => {
    generation++;
    user = current;
    lastData = null;
    showPrivate(false);
    // Signed in: no guest texts, even while the data loads or the service is down.
    for (const hint of guestHints) hint.hidden = Boolean(current);
    markCurrentTier(null);
    markNextTier(null);
    review.hidden = true;
    root.querySelector('[data-account-statistics]').replaceChildren();
    root.querySelector('[data-account-map]').replaceChildren();
    root.querySelector('[data-account-airports]').replaceChildren();
    root.querySelector('[data-account-journeys]').replaceChildren();
    root.querySelector('[data-account-tickets]').replaceChildren();
    opened = '';
    looked = null;
    lookup.reset();
    removal.reset();
    syncRemoval();
    setDataStatus('');
    renderTicket();
    login.hidden = Boolean(current);
    setStatus(current ? 'loading' : 'auth');
    if (current) {
      try {
        await refresh();
      } catch (error) {
        setStatus(error.message);
      }
    }
  });
}

start().catch(() => {
  setStatus('unavailable');
});

new MutationObserver(() => {
  if (lastData) {
    const draftNickname = profile.elements.nickname.value;
    render(lastData);
    profile.elements.nickname.value = draftNickname;
    channels.draw();
  }
  if (status.dataset.code) setStatus(status.dataset.code);
  if (dataStatus.dataset.code) setDataStatus(dataStatus.dataset.code);
}).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
