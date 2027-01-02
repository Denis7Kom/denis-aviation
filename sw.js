// The build derives the cache revision from published content. Photos are not in it: each one
// is kept after it has been seen (DA-FR-297).
const CACHE_PREFIX = 'denis-aviation-';
const BUILD_REVISION = '8995c5526fe54b54';
const RUNTIME_REVISION = 'f473622ea98ffba5';
const ASSET_REVISIONS = {"account-page.js":"876bb427fa30509c","aircraft-renderer.js":"207b7c0e0b91f536","airport-place-labels.js":"844712c1e2483063","app.js":"5da8358b59d7f528","assets/icons/apple-touch-icon.png":"312a3ee56d8c0d33","assets/icons/icon-192.png":"13351094acc348bc","assets/icons/icon-512.png":"788811cd6649458c","aviation-resources.css":"2ac6161feb25a908","booking-page.js":"f209bbb70ff0d3d8","console-page.js":"495ec519929f0e8b","contact-page.js":"ac26163bbd3d8545","earth-data.js":"2e9d18073c434dea","events-page.js":"df3a861106125a2f","favicon.svg":"8b2eae79ceda67e6","fleet-page.js":"90416b8f2c885f43","flight-log-page.js":"4297b9f593cf2551","flights-motion.js":"2b058a1c62de7f18","gallery-data.js":"7f2d15df5b9d5d2f","gallery-page.js":"3641d6a32cceb8de","glass.css":"279c9aac4eda62ce","glass.js":"32c3774f03acc11d","home-board.js":"c02280a771ac41e7","home-motion.js":"74a3e8d4b972a35d","home-radar.js":"b4438c55dcb8eb73","home-sky.js":"ad35ecb673f9bcce","home.css":"d3a943e57743f672","legacy-navigation.js":"7fc75c82f03e6bac","live-flight.js":"dc8c3aef23026208","page-shell.js":"b5f1a2c0a1a3da0e","photo-slideshow.js":"ceaffe5be870c76c","pwa.js":"a20ce9e8fe63ac9f","request-status.js":"a33ee0786f206f27","request-view.js":"d6cc38f9cc6adb0e","requests-fluid.js":"1e6a84bd824394da","requests.css":"1f926876bc7970d7","requests.js":"8a818781851d9f57","schedule-page.js":"ce68991f550af493","site-guide.css":"a90a379a22f3fed6","site-guide.js":"16219074dfe0ac98","style.css":"7cbf32aedce12d34","touch.css":"7990a7f615023f15","vote-page.js":"c69b703b5231cbbb"};
const CACHE_NAME = `${CACHE_PREFIX}release-4.61.0-${BUILD_REVISION}`;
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
  'requests.html',
];
// A page is kept under one name: with or without index.html, without the words after «?».
const pageFile = (route) => './' + route + (route.endsWith('.html') ? '' : 'index.html');
// How long a saved page may wait for the network (DA-FR-341).
const PATIENCE = 3000;
// The generated content keys match the HTML. Lazy scripts share a revision of their own.
const revised = (path) => {
  const file = path.slice(2).split('?')[0];
  const revision = ['palette.js', 'profile-ticket.js'].includes(file)
    ? RUNTIME_REVISION
    : ASSET_REVISIONS[file];
  return revision ? path + (path.includes('?') ? '&' : '?') + 'r=' + revision : path;
};
const SHELL = [
  ...PUBLIC_ROUTES.map(pageFile),
  './manifest.webmanifest',
  './favicon.svg',
  './vendor/fonts/manrope-latin.woff2',
  './vendor/fonts/manrope-cyrillic.woff2',
  './vendor/fonts/plex-mono-latin-400.woff2',
  './vendor/fonts/plex-mono-cyrillic-400.woff2',
  './style.css?v=shared',
  './home.css?v=505',
  './touch.css?v=505',
  './glass.css?v=506',
  './glass.js?v=506',
  './home-board.js?v=565',
  './site-guide.css?v=24',
  './aviation-resources.css?v=505',
  './site-guide.js?v=505',
  './photo-slideshow.js?v=67',
  './gallery-data.js?v=photos-43',
  './aircraft-renderer.js?v=doors-505',
  './app.js?v=565',
  './pwa.js?v=67',
  './airport-place-labels.js?v=1',
  './page-shell.js?v=565',
  './palette.js?v=565',
  './profile-ticket.js?v=565',
  './home-motion.js?v=505',
  './flights-motion.js?v=505',
  './home-sky.js?v=505',
  './live-flight.js?v=565',
  './events-page.js?v=565',
  './schedule-page.js?v=565',
  './vote-page.js?v=565',
  './fleet-page.js?v=578',
  './flight-log-page.js?v=565',
  './home-radar.js?v=269',
  './booking-page.js?v=578',
  './account-page.js?v=578',
  './console-page.js?v=505',
  './requests.css?v=505',
  './requests.js?v=505',
  './requests-fluid.js?v=1',
  './legacy-navigation.js?v=67',
  './earth-data.js?v=67',
  './gallery-page.js?v=67',
  './contact-page.js?v=67',
  './request-view.js?v=505',
  './request-status.js?v=565',

  './assets/apron-at-sunset.webp',
  './assets/podium-sky.webp',
  './assets/airway-chart.svg',
  './assets/wave-far.svg',
  './assets/wave-near.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
].map(revised);

self.addEventListener('install', (event) => {
  // `no-cache` asks the server whether a stored file is still right and downloads only new ones.
  const fresh = SHELL.map((url) => new Request(url, { cache: 'no-cache' }));
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(fresh)));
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

// Content-revised assets and pictures can be served directly from the current cache.
async function cacheFirst(request, cacheKey = request) {
  const cache = await caches.open(CACHE_NAME);
  return (await cache.match(cacheKey)) || networkFirst(request, cacheKey);
}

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

// The network comes first, but on a weak one the saved page opens after three seconds; the answer
// that comes later is kept for the next visit.
async function openPage(event, cacheKey) {
  const online = networkFirst(event.request, cacheKey);
  event.waitUntil(online);
  const saved = new Promise((resolve) => setTimeout(resolve, PATIENCE)).then(async () => {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(cacheKey)) || online;
  });
  return Promise.race([online, saved]);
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
      event.respondWith(openPage(event, pageFile(route)));
    }
    return;
  }

  if (!['script', 'style', 'image', 'font', 'manifest'].includes(request.destination)) return;
  // Old HTML/manifest or an OS icon request without a hash can reuse the current
  // canonical icon cache key. Do not duplicate the four images under old aliases.
  const path = url.pathname.slice(scopePath.length);
  if (!url.search && (path === 'favicon.svg' || /^assets\/icons\/(?:icon-192|icon-512|apple-touch-icon)\.png$/.test(path))) {
    const current = new URL(revised('./' + path), self.registration.scope).href;
    event.respondWith(cacheFirst(request, current));
    return;
  }

  const lasting = url.searchParams.has('r') || ['image', 'font'].includes(request.destination);
  event.respondWith(lasting ? cacheFirst(request) : networkFirst(request, request));
});

const utcTime = (time, language) =>
  new Intl.DateTimeFormat(language || 'ru', {
    ...{ day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' },
    ...{ hourCycle: 'h23', timeZone: 'UTC' },
  }).format(time) + ' UTC';

// The owner summary alone is Rome-first, matching the full-text notice.
function summaryClock(time, language) {
  const lang = ['ru', 'en', 'it'].includes(language) ? language : 'ru';
  const date = (timeZone) =>
    new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone }).format(time);
  const local = new Intl.DateTimeFormat(lang, {
    dateStyle: 'long',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'Europe/Rome',
  }).format(time);
  const utc = new Intl.DateTimeFormat(lang, {
    ...(date('Europe/Rome') === date('UTC') ? {} : { dateStyle: 'long' }),
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'UTC',
  }).format(time);
  return `${local} (${utc} UTC)`;
}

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
      passenger: 'бронь отменена по вашему запросу.',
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
      passenger: 'your booking was cancelled at your request.',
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
      passenger: 'la prenotazione è stata annullata su tua richiesta.',
      none: 'il nuovo aeromobile ha meno posti e il biglietto è stato annullato. Ci scusiamo.',
    },
  };
  const text = texts[language] || texts.ru;
  const place = (seat, cabin) => `${seat} (${text.cabins[cabin] || cabin})`;
  const route = `${change.departure} → ${change.arrival}: `;
  const when = (time) => utcTime(time, language);
  if (kind === 'cancelled') return route + (text[change.reason] || text.flight);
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
    'skyclub-gift': { ru: 'Подарок SkyClub', en: 'SkyClub gift', it: 'Regalo SkyClub' },
    'skyclub-debit': { ru: 'Списание SkyMiles', en: 'SkyMiles deduction', it: 'Addebito SkyMiles' },
    'daily-reward-ready': { ru: 'Ежедневная награда', en: 'Daily reward', it: 'Premio giornaliero' },
    request: { ru: 'Новая заявка', en: 'New request', it: 'Nuova richiesta' },
    status: {
      ru: 'Статус заявки изменён',
      en: 'Request status changed',
      it: 'Stato della richiesta aggiornato',
    },
    gate: { ru: 'Смена гейта', en: 'Gate change', it: 'Cambio di gate' },
    ticket: { ru: 'Ваш билет', en: 'Your ticket', it: 'Il tuo biglietto' },
    purchase: { ru: 'Куплен билет', en: 'Ticket bought', it: 'Biglietto acquistato' },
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
    test: { ru: 'Проверка', en: 'Check', it: 'Prova' },
    ticketCancelled: { ru: 'Отмена билета', en: 'Ticket cancelled', it: 'Biglietto annullato' },
    message: {
      ru: 'Новый ответ по заявке',
      en: 'New request reply',
      it: 'Nuova risposta alla richiesta',
    },
  };
  if (!Object.hasOwn(titles, data.kind)) return;
  const reminder = data.kind === 'daily-reward-ready';
  let reminderText = '';
  if (reminder) {
    let day;
    try {
      day = JSON.parse(data.detail).day;
    } catch (_) {
      return;
    }
    if (day !== new Date().toISOString().slice(0, 10) || data.requestId !== day) return;
    reminderText =
      {
        ru: 'Новая бесплатная попытка уже доступна.',
        en: 'Your new free attempt is ready.',
        it: 'Il tuo nuovo tentativo gratuito è disponibile.',
      }[data.language] || 'Новая бесплатная попытка уже доступна.';
  }
  const wallet = ['skyclub-gift', 'skyclub-debit'].includes(data.kind);
  let walletText = '';
  if (wallet) {
    let amount;
    try {
      amount = JSON.parse(data.detail).amount;
    } catch (_) {
      return;
    }
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000) return;
    const text = {
      ru: [`Вам подарили ${amount} SM! Поздравляем!`, `У Вас списалось ${amount} SM.`],
      en: [
        `You received ${amount} SM as a gift! Congratulations!`,
        `${amount} SM were deducted from your balance.`,
      ],
      it: [
        `Hai ricevuto ${amount} SM in regalo! Congratulazioni!`,
        `Sono state scalate ${amount} SM dal tuo saldo.`,
      ],
    }[data.language] || [
      `Вам подарили ${amount} SM! Поздравляем!`,
      `У Вас списалось ${amount} SM.`,
    ];
    walletText = text[data.kind === 'skyclub-gift' ? 0 : 1];
  }
  const gate = data.kind === 'gate' ? String(data.detail || '').split('|') : null;
  const gateWord = {
    departure: { ru: 'гейт вылета', en: 'departure gate', it: 'gate di partenza' },
    arrival: { ru: 'гейт прилёта', en: 'arrival gate', it: 'gate di arrivo' },
  };
  const word = gate && (gateWord[gate[0]] || gateWord.departure);
  let flight = null;
  const changes = ['aircraft', 'time', 'cancelled'];
  if (['ticket', 'purchase', 'registration', 'sale', ...changes].includes(data.kind)) {
    try {
      flight = JSON.parse(data.detail);
    } catch (_) {
      return;
    }
  }
  const summary = data.kind === 'purchase' && flight?.summary === true;
  const named = summary
    ? { ru: 'Сводка билетов', en: 'Ticket summary', it: 'Riepilogo biglietti' }
    : titles[['admin', 'passenger'].includes(flight?.reason) ? 'ticketCancelled' : data.kind];
  const title = 'Denis Aviation · ' + (named[data.language] || named.ru);
  const place = { ru: 'место', en: 'seat', it: 'posto' };
  const sold = { ru: 'продано билетов', en: 'tickets sold', it: 'biglietti venduti' };
  const changed =
    flight && changes.includes(data.kind) && flightChange(data.kind, flight, data.language);
  const summaryText = summary
    ? `${flight.callsign ? flight.callsign + ': ' : ''}${flight.departure} → ${flight.arrival} · ${{ ru: 'Вылет', en: 'Departure', it: 'Partenza' }[data.language] || 'Вылет'} ${summaryClock(flight.departsAt, data.language)} · ${{ ru: 'Куплено билетов', en: 'Tickets bought', it: 'Biglietti acquistati' }[data.language] || 'Куплено билетов'}: ${flight.sold}`
    : '';
  const about =
    summaryText ||
    changed ||
    (data.kind === 'sale' && salesList(flight, data.language)) ||
    (flight &&
      // A flight of the schedule has no callsign until its plan is filed.
      `${flight.callsign ? flight.callsign + ': ' : ''}${flight.departure} → ${flight.arrival}` +
        (flight.seat ? `, ${place[data.language] || place.ru} ${flight.seat}` : '') +
        (flight.gate ? `, ${{ ru: 'гейт' }[data.language] || 'gate'} ${flight.gate}` : '') +
        (flight.sold ? `, ${sold[data.language] || sold.ru}: ${flight.sold}` : ''));
  const targets = {
    'skyclub-gift': './account/',
    'skyclub-debit': './account/',
    'daily-reward-ready': './account/#overview',
    gate: './',
    test: './account/#profile',
    ticket: './account/#tickets',
    purchase: './admin/',
    aircraft: './account/#tickets',
    time: './account/#tickets',
    cancelled: ['admin', 'passenger'].includes(flight?.reason)
      ? './account/#tickets'
      : './flights/#schedule',
    registration: './flights/#sim-reservations',
    sale:
      flight?.flights?.length === 1 && !flight.more
        ? `./flights/?flight=${encodeURIComponent(flight.flights[0].id)}#sim-reservations`
        : './flights/#schedule',
  };
  const works = {
    ru: 'Уведомления на этом устройстве работают.',
    en: 'Notifications work on this device.',
    it: 'Le notifiche funzionano su questo dispositivo.',
  };
  const said =
    reminderText || walletText || (data.kind === 'test' ? works[data.language] || works.ru : about);
  const body = said
    ? said
    : gate
      ? `${gate[1] || ''}: ${word[data.language] || word.ru} ${gate[2] || ''}${gate[3] ? ` (${gate[3]})` : ''}`
      : data.language === 'it'
        ? 'Apri le richieste per vedere le novità.'
        : data.language === 'en'
          ? 'Open requests to see what changed.'
          : 'Открой заявки, чтобы посмотреть изменения.';
  // The picture tells the kind of the notice (DA-FR-311): the names of telegram-notifier/notice-text.js.
  const lost = data.kind === 'aircraft' && !flight.seat;
  const picture = lost ? 'cancelled' : data.kind === 'request' ? 'status' : data.kind;
  const open = { ru: 'Открыть', en: 'Open', it: 'Apri' };
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      ...(data.kind === 'test' || reminder
        ? {}
        : { image: new URL(`./assets/notices/${picture}.jpg`, self.registration.scope).href }),
      actions: [{ action: 'open', title: open[data.language] || open.ru }],
      icon: new URL(revised('./assets/icons/icon-192.png'), self.registration.scope).href,
      tag: `aviation-${data.kind}-${data.requestId || 'requests'}`,
      // Without it a second reply on the same request replaces the first one silently.
      renotify: !reminder,
      ...(reminder ? { silent: true } : {}),
      data: {
        requestId: targets[data.kind] ? '' : data.requestId || '',
        target: targets[data.kind] || './requests.html',
      },
    }),
  );
});
// A window that is open already shows the page; one with the request form keeps what is written in it.
async function showPage(address) {
  const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const free = open.filter(
    ({ url }) =>
      url.startsWith(self.registration.scope) && !new URL(url).pathname.endsWith('/requests.html'),
  );
  const window = free.find(({ focused }) => focused) || free[0];
  if (window) {
    try {
      const shown = await window.navigate(address);
      if (shown) return await shown.focus();
    } catch (_) {
      // A window of another version of the site cannot be moved: a new one opens.
    }
  }
  return self.clients.openWindow(address);
}
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(
    event.notification.data?.target || './requests.html',
    self.registration.scope,
  );
  if (/^[A-Za-z0-9_-]{1,128}$/.test(event.notification.data?.requestId || ''))
    target.searchParams.set('request', event.notification.data.requestId);
  event.waitUntil(showPage(target.href));
});
