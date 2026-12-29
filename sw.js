// Increase the cache version when changing the pre-cached app shell.
const CACHE_PREFIX = 'denis-aviation-';
const CACHE_NAME = `${CACHE_PREFIX}release-4.34.1`;
const PUBLIC_ROUTES = [
  '',
  'flights/',
  'fleet/',
  'destinations/',
  'game/',
  'gallery/',
  'about/',
  'resources/',
  'contact/',
  'booking/',
  'skyclub/',
  'tickets/',
  'account/',
  'admin/',
  'privacy/',
];
const SHELL = [
  ...PUBLIC_ROUTES.map((path) => './' + path + 'index.html'),
  './manifest.webmanifest',
  './favicon.svg',
  './style.css?v=live-362',
  './style.css?v=booking-362',
  './style.css?v=account-362',
  './home.css?v=362',
  './touch.css?v=362',
  './glass.css?v=362',
  './glass.js?v=362',
  './home-board.js?v=362',
  './site-guide.css?v=22',
  './aviation-resources.css?v=2',
  './site-guide.js?v=362',
  './photo-slideshow.js?v=67',
  './assets/developer-portfolio-preview-v2.webp',
  './assets/infinite-flight-profile-preview.webp',
  './assets/aerial-portfolio-preview-v2.webp',
  './gallery-data.js?v=photos-43',
  './aircraft-renderer.js?v=bank-59',
  './app.js?v=362',
  './pwa.js?v=67',
  './page-shell.js?v=362',
  './palette.js?v=362',
  './home-motion.js?v=362',
  './flights-motion.js?v=362',
  './home-sky.js?v=67',
  './live-flight.js?v=362',
  './events-page.js?v=246',
  './schedule-page.js?v=362',
  './vote-page.js?v=362',
  './fleet-page.js?v=362',
  './flight-log-page.js?v=362',
  './home-radar.js?v=269',
  './booking-page.js?v=362',
  './account-page.js?v=362',
  './admin-page.js?v=362',
  './console-page.js?v=362',
  './legacy-navigation.js?v=67',
  './earth-data.js?v=67',
  './gallery-page.js?v=67',
  './contact-page.js?v=67',
  './request-view.js?v=362',
  './request-status.js?v=362',

  './assets/apron-at-sunset.webp',
  './assets/podium-sky.webp',
  './assets/gallery/msfs-2026-126.webp',
  './assets/gallery/delta-flight-02.webp',
  './assets/gallery/msfs-2026-120.webp',
  './assets/gallery/nov-2026-15.webp',
  './assets/gallery/msfs-2026-117.webp',
  './assets/gallery/delta-apron-01.webp',
  './assets/gallery/nov-2026-85.webp',
  './assets/gallery/nov-2026-84.webp',
  './assets/gallery/nov-2026-76.webp',
  './assets/gallery/nov-2026-71.webp',
  './assets/gallery/nov-2026-70.webp',
  './assets/gallery/nov-2026-69.webp',
  './assets/gallery/nov-2026-67.webp',
  './assets/gallery/nov-2026-65.webp',
  './assets/gallery/nov-2026-64.webp',
  './assets/gallery/nov-2026-58.webp',
  './assets/gallery/nov-2026-52.webp',
  './assets/gallery/nov-2026-47.webp',
  './assets/gallery/nov-2026-45.webp',
  './assets/gallery/nov-2026-33.webp',
  './assets/gallery/nov-2026-38.webp',
  './assets/gallery/msfs-2026-122.webp',
  './assets/gallery/moment-24.webp',
  './assets/gallery/msfs-2026-119.webp',
  './assets/gallery/nov-2026-29.webp',
  './assets/gallery/nov-2026-28.webp',
  './assets/gallery/moment-38.webp',
  './assets/gallery/nov-2026-31.webp',
  './assets/gallery/msfs-2026-129.webp',
  './assets/gallery/moment-81.webp',
  './assets/gallery/msfs-2026-128.webp',
  './assets/if-refueling.jpg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, cacheKey) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(cacheKey, response.clone());
      } catch (_) {
        // Quota or storage failures must not block an online response.
      }
    }
    return response;
  } catch (_) {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(cacheKey)) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const scopePath = new URL(self.registration.scope).pathname;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scopePath)) return;

  if (request.mode === 'navigate') {
    const path = url.pathname.slice(scopePath.length);
    const route = path.endsWith('index.html') ? path.slice(0, -'index.html'.length) : path;
    if (PUBLIC_ROUTES.includes(route)) {
      event.respondWith(networkFirst(request, './' + route + 'index.html'));
    }
    return;
  }

  if (!['script', 'style', 'image', 'font', 'manifest'].includes(request.destination)) return;
  event.respondWith(networkFirst(request, request));
});

const utcTime = (time, language) =>
  new Intl.DateTimeFormat(language || 'ru', {
    ...{ day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' },
    ...{ hourCycle: 'h23', timeZone: 'UTC' },
  }).format(time) + ' UTC';

// The published flights with tickets on sale (DA-FR-230).
function salesList({ flights, more }, language) {
  const others = { ru: 'Другие новые рейсы', en: 'Other new flights', it: 'Altri nuovi voli' };
  return [
    ...flights.map(
      ({ departure, arrival, departsAt }) =>
        `${departure} → ${arrival}, ${utcTime(departsAt, language)}`,
    ),
    ...(more ? [`${others[language] || others.ru}: ${more}`] : []),
  ].join('; ');
}

// One official sentence about a change of the flight or of the ticket (DA-FR-197 to 199).
function flightChange(kind, change, language) {
  const texts = {
    ru: {
      cabins: { economy: 'Эконом', comfort: 'Комфорт', business: 'Бизнес', first: 'Первый' },
      done: 'рейс выполнит',
      seat: 'Билет переоформлен, место',
      before: 'ранее',
      time: 'новое время вылета',
      moved: 'Новое время вылета',
      kept: 'Билет действителен, место',
      flight: 'рейс отменён, ваш билет больше не действителен. Приносим извинения.',
      admin: 'ваш билет отменён администрацией Denis Aviation.',
      none: 'на новом воздушном судне не хватило мест, ваш билет отменён. Приносим извинения.',
    },
    en: {
      cabins: { economy: 'Economy', comfort: 'Comfort', business: 'Business', first: 'First' },
      done: 'the flight will be operated by',
      seat: 'Ticket reissued, seat',
      before: 'previously',
      time: 'new departure time',
      moved: 'New departure time',
      kept: 'Your ticket is valid, seat',
      flight: 'the flight has been cancelled, your ticket is no longer valid. We apologise.',
      admin: 'your ticket has been cancelled by the administration of Denis Aviation.',
      none: 'the new aircraft has fewer seats and your ticket has been cancelled. We apologise.',
    },
    it: {
      cabins: { economy: 'Economy', comfort: 'Comfort', business: 'Business', first: 'Prima' },
      done: 'il volo sarà operato con',
      seat: 'Biglietto riemesso, posto',
      before: 'prima',
      time: 'nuovo orario di partenza',
      moved: 'Nuovo orario di partenza',
      kept: 'Il biglietto è valido, posto',
      flight: 'il volo è stato cancellato, il biglietto non è più valido. Ci scusiamo.',
      admin: 'il biglietto è stato annullato dall’amministrazione di Denis Aviation.',
      none: 'il nuovo aeromobile ha meno posti e il biglietto è stato annullato. Ci scusiamo.',
    },
  };
  const text = texts[language] || texts.ru;
  const place = (seat, cabin) => `${seat} (${text.cabins[cabin] || cabin})`;
  const route = `${change.departure} → ${change.arrival}: `;
  const when = (time) => utcTime(time, language);
  if (kind === 'cancelled') return route + (change.reason === 'admin' ? text.admin : text.flight);
  if (kind === 'time')
    return (
      route +
      `${text.time} ${when(change.departsAt)}, ${text.before} ${when(change.movedFrom)}. ` +
      `${text.kept} ${place(change.seat, change.cabin)}.`
    );
  if (!change.seat) return route + text.none;
  const seat = place(change.seat, change.cabin);
  const before = place(change.beforeSeat, change.beforeCabin);
  return (
    route +
    `${text.done} ${change.to}. ${text.seat} ${seat}` +
    (seat === before ? '.' : `, ${text.before} ${before}.`) +
    (change.movedFrom ? ` ${text.moved}: ${when(change.departsAt)}.` : '')
  );
}
self.addEventListener('push', (event) => {
  let payload;
  try {
    payload = event.data?.json();
  } catch (_) {
    return;
  }
  const data = payload?.data || {};
  const titles = {
    request: { ru: 'Новая заявка', en: 'New request', it: 'Nuova richiesta' },
    status: {
      ru: 'Статус заявки изменён',
      en: 'Request status changed',
      it: 'Stato della richiesta aggiornato',
    },
    gate: { ru: 'Смена гейта', en: 'Gate change', it: 'Cambio di gate' },
    ticket: { ru: 'Ваш билет', en: 'Your ticket', it: 'Il tuo biglietto' },
    registration: {
      ru: 'Регистрация открыта',
      en: 'Registration is open',
      it: 'Registrazione aperta',
    },
    aircraft: {
      ru: 'Замена воздушного судна',
      en: 'Change of aircraft',
      it: 'Cambio di aeromobile',
    },
    time: {
      ru: 'Изменение времени вылета',
      en: 'New departure time',
      it: 'Nuovo orario di partenza',
    },
    sale: { ru: 'Открыта продажа билетов', en: 'Tickets are on sale', it: 'Biglietti in vendita' },
    cancelled: { ru: 'Отмена рейса', en: 'Flight cancelled', it: 'Volo cancellato' },
    ticketCancelled: { ru: 'Отмена билета', en: 'Ticket cancelled', it: 'Biglietto annullato' },
    message: {
      ru: 'Новый ответ по заявке',
      en: 'New request reply',
      it: 'Nuova risposta alla richiesta',
    },
  };
  if (!Object.hasOwn(titles, data.kind)) return;
  const gate = data.kind === 'gate' ? String(data.detail || '').split('|') : null;
  const gateWord = {
    departure: { ru: 'гейт вылета', en: 'departure gate', it: 'gate di partenza' },
    arrival: { ru: 'гейт прилёта', en: 'arrival gate', it: 'gate di arrivo' },
  };
  const word = gate && (gateWord[gate[0]] || gateWord.departure);
  let flight = null;
  const changes = ['aircraft', 'time', 'cancelled'];
  if (['ticket', 'registration', 'sale', ...changes].includes(data.kind)) {
    try {
      flight = JSON.parse(data.detail);
    } catch (_) {
      return;
    }
  }
  const named = titles[flight?.reason === 'admin' ? 'ticketCancelled' : data.kind];
  const title = 'Denis Aviation · ' + (named[data.language] || named.ru);
  const place = { ru: 'место', en: 'seat', it: 'posto' };
  const changed =
    flight && changes.includes(data.kind) && flightChange(data.kind, flight, data.language);
  const about =
    changed ||
    (data.kind === 'sale' && salesList(flight, data.language)) ||
    (flight &&
      `${flight.callsign}: ${flight.departure} → ${flight.arrival}` +
        (flight.seat ? `, ${place[data.language] || place.ru} ${flight.seat}` : '') +
        (flight.gate ? `, ${{ ru: 'гейт' }[data.language] || 'gate'} ${flight.gate}` : ''));
  const targets = {
    gate: './',
    ticket: './account/#tickets',
    aircraft: './account/#tickets',
    time: './account/#tickets',
    cancelled: flight?.reason === 'admin' ? './account/#tickets' : './flights/#schedule',
    registration: './flights/#sim-reservations',
    sale:
      flight?.flights?.length === 1 && !flight.more
        ? `./flights/?flight=${encodeURIComponent(flight.flights[0].id)}#sim-reservations`
        : './flights/#schedule',
  };
  const body = about
    ? about
    : gate
      ? `${gate[1] || ''}: ${word[data.language] || word.ru} ${gate[2] || ''}${gate[3] ? ` (${gate[3]})` : ''}`
      : data.language === 'it'
        ? 'Apri le richieste per vedere le novità.'
        : data.language === 'en'
          ? 'Open requests to see what changed.'
          : 'Открой заявки, чтобы посмотреть изменения.';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: new URL('./assets/icons/icon-192.png', self.registration.scope).href,
      tag: `aviation-${data.kind}-${data.requestId || 'requests'}`,
      // Without it a second reply on the same request replaces the first one silently.
      renotify: true,
      data: {
        requestId: targets[data.kind] ? '' : data.requestId || '',
        target: targets[data.kind] || './requests.html',
      },
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(
    event.notification.data?.target || './requests.html',
    self.registration.scope,
  );
  if (/^[A-Za-z0-9_-]{1,128}$/.test(event.notification.data?.requestId || ''))
    target.searchParams.set('request', event.notification.data.requestId);
  event.waitUntil(self.clients.openWindow(target.href));
});
