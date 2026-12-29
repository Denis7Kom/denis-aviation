// The nearest ticket in the menu of the profile (DA-FR-323). The file is read when a signed-in
// person first reaches for the menu; request-status.js says who it is.
import { nearestTicket } from '../account/tickets.js';
import { airportCity } from '../live-flight/city.js';

const copy = {
  ru: {
    title: 'Ближайший билет',
    seat: 'место',
    loading: 'Ищем ваш билет…',
    none: 'Билетов пока нет',
    choose: 'Выбрать рейс',
    unavailable: 'Билет сейчас не загрузился. Он есть в Кабинете.',
  },
  en: {
    title: 'Nearest ticket',
    seat: 'seat',
    loading: 'Looking for your ticket…',
    none: 'No tickets yet',
    choose: 'Choose a flight',
    unavailable: 'The ticket did not load. It is in the Cabinet.',
  },
  it: {
    title: 'Prossimo biglietto',
    seat: 'posto',
    loading: 'Cerchiamo il biglietto…',
    none: 'Ancora nessun biglietto',
    choose: 'Scegli un volo',
    unavailable: 'Il biglietto non si è caricato. È nell’area personale.',
  },
};
const FRESH = 60_000;
const place = document.querySelector('[data-profile-ticket]');
const tier = document.querySelector('[data-profile-tier]');
const site = document.body.dataset.siteRoot;
const language = () => (copy[document.documentElement.lang] ? document.documentElement.lang : 'ru');
let person = null;
let state = 'loading';
let data = null;
let readAt = 0;

function node(name, text, className) {
  const element = document.createElement(name);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function link(path, className, ...children) {
  const element = node('a', '', className);
  element.href = site + path;
  element.append(...children);
  return element;
}

function when(milliseconds) {
  const day = new Intl.DateTimeFormat(language(), {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(milliseconds);
  return `${day}, ${new Date(milliseconds).toISOString().slice(11, 16)} UTC`;
}

function draw() {
  const words = copy[language()];
  tier.textContent = data ? `SkyClub ${data.summary.tier}` : '';
  place.dataset.state = state;
  if (state !== 'ready') return place.replaceChildren(node('p', words[state]));
  const ticket = nearestTicket(data.tickets, data.journeys, Date.now());
  if (!ticket) {
    const lines = [node('b', words.none), node('span', words.choose)];
    return place.replaceChildren(link('flights/#schedule', 'profile-pass empty', ...lines));
  }
  const { departure, arrival, seat, departsAt } = ticket;
  const cities = [departure, arrival].map((code) => airportCity(code, language()) || code);
  place.replaceChildren(
    link(
      'account/#ticket',
      'profile-pass',
      node('small', words.title),
      node('b', cities.join(' → ')),
      node('span', when(departsAt)),
      node('span', `${departure} → ${arrival} · ${words.seat} ${seat}`),
    ),
  );
}

async function read(user) {
  const config = await fetch(site + 'booking-config.json', { cache: 'no-store' });
  const { apiBase } = await config.json();
  const address = new URL(apiBase);
  if (address.protocol !== 'https:') throw new Error('unavailable');
  const response = await fetch(address.href.replace(/\/$/, '') + '/account', {
    headers: { authorization: 'Bearer ' + (await user.getIdToken()) },
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error('unavailable');
  return response.json();
}

async function show(user) {
  if (person?.uid !== user?.uid) {
    data = null;
    readAt = 0;
  }
  person = user;
  if (!user) {
    tier.textContent = '';
    return place.replaceChildren();
  }
  if (Date.now() - readAt < FRESH) return;
  readAt = Date.now();
  state = data ? 'ready' : 'loading';
  draw();
  try {
    const answer = await read(user);
    if (person?.uid !== user.uid) return;
    data = answer;
    state = 'ready';
  } catch {
    if (person?.uid !== user.uid) return;
    // An earlier answer stays; the next opening of the menu asks again.
    state = data ? 'ready' : 'unavailable';
    readAt = 0;
  }
  draw();
}

document.addEventListener('aviation:profile', (event) => show(event.detail));
document.addEventListener('aviation:language', () => person && draw());
