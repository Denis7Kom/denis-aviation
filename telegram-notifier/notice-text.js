import { aircraftName } from '../src/data/aircraft-types.js';

// Texts of the notices in three languages, shared by the channels that show a full text.
export const SITE = 'https://denis7kom.github.io/denis-aviation/';
const REPLY_MAX = 150;

// The picture tells the kind of a notice before a word is read (DA-FR-311); sw.js has the same names.
// `sign` opens the Telegram message, `accent` is the line and the button of the letter.
const looks = {
  ticket: { sign: '🎫', accent: '#1A55B0' },
  purchase: { sign: '💺', accent: '#8A5A00' },
  registration: { sign: '✅', accent: '#1B6E3F' },
  gate: { sign: '🚪', accent: '#8A5A00' },
  aircraft: { sign: '🔄', accent: '#1A55B0' },
  time: { sign: '🕒', accent: '#8A5A00' },
  cancelled: { sign: '❌', accent: '#B3261E' },
  sale: { sign: '🛫', accent: '#1A55B0' },
  status: { sign: '📋', accent: '#1A55B0' },
  message: { sign: '💬', accent: '#1A55B0' },
  'skyclub-gift': { sign: '🎁', accent: '#1B6E3F' },
  'skyclub-debit': { sign: '🎟️', accent: '#B3261E' },
};
const look = (name) => ({ ...looks[name], picture: `${SITE}assets/notices/${name}.jpg` });

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (sign) => entities[sign]);

const statuses = {
  ru: {
    new: 'новая',
    review: 'на рассмотрении',
    confirmed: 'подтверждена',
    declined: 'отклонена',
    completed: 'выполнена',
    cancelled: 'отменена',
  },
  en: {
    new: 'new',
    review: 'under review',
    confirmed: 'confirmed',
    declined: 'declined',
    completed: 'completed',
    cancelled: 'cancelled',
  },
  it: {
    new: 'nuova',
    review: 'in esame',
    confirmed: 'confermata',
    declined: 'rifiutata',
    completed: 'completata',
    cancelled: 'annullata',
  },
};
const cabins = {
  ru: { economy: 'Эконом', comfort: 'Комфорт', business: 'Бизнес', first: 'Первый' },
  en: { economy: 'Economy', comfort: 'Comfort', business: 'Business', first: 'First' },
  it: { economy: 'Economy', comfort: 'Comfort', business: 'Business', first: 'Prima' },
};
const texts = {
  ru: {
    status: ['Статус заявки изменён', (value) => `Статус вашей заявки изменён: ${value}.`],
    message: ['Новый ответ по заявке', (value) => `Новый ответ по вашей заявке: ${value}`],
    request: ['Новое событие по заявке', () => 'Новое событие по вашей заявке.'],
    openRequests: 'Открыть заявки',
    gateTitle: (flight) => `Рейс ${flight}: смена гейта`,
    gate: (flight, arrival, gate, before) =>
      `Рейс ${flight}: гейт ${arrival ? 'прилёта' : 'вылета'} ${gate}${before ? ` (был ${before})` : ''}`,
    openSite: 'Открыть рейс',
    registrationTitle: (flight) => `Регистрация на рейс ${flight} открыта`,
    registration: (flight, from, to, gate) =>
      `Открыта регистрация на рейс ${flight} ${from} → ${to}${gate ? `, гейт ${gate}` : ''}. Она закроется, когда самолёт начнёт движение.`,
    choose: 'Выбрать место',
    ticketTitle: (flight) => `Ваш билет на рейс ${flight}`,
    purchaseSummaryTitle: (route) => `Сводка билетов: ${route}`,
    purchaseSummary: (flight, time, sold) => `${flight} · Вылет ${time} · Куплено билетов: ${sold}`,
    purchaseTitle: (route) => `Куплен билет: ${route}`,
    purchase: ({ passenger, flight, seat, time, sold }) =>
      `${passenger}: рейс ${flight}, место ${seat}. Вылет: ${time}. Продано билетов на рейс: ${sold}.`,
    openAdmin: 'Открыть «Админку»',
    ticket: (flight, seat) =>
      `Билет подтверждён: рейс ${flight}, место ${seat}. Его можно открыть и скачать в кабинете.`,
    openTicket: 'Открыть и скачать билет',
    aircraftTitle: (route) => `Замена воздушного судна на рейсе ${route}`,
    aircraft: ({ flight, from, to, seat, before }) =>
      `Уважаемый пассажир! На рейсе ${flight} произведена замена воздушного судна: ${from} на ${to}. Ваш билет переоформлен без доплаты. ` +
      (seat === before ? `Место сохранено: ${seat}. ` : `Новое место: ${seat}, ранее ${before}. `) +
      'Приносим извинения за возможные неудобства.',
    noSeat: ({ flight, from }) =>
      `Уважаемый пассажир! На рейсе ${flight} воздушное судно ${from} заменено на другое, меньшей вместимости. К сожалению, свободного места для вас не осталось, и ваш билет отменён. Приносим извинения за неудобства.`,
    movedToo: (time, before) => ` Новое время вылета: ${time}, ранее ${before}.`,
    timeTitle: (route) => `Изменение времени вылета рейса ${route}`,
    time: ({ flight, time, before, seat }) =>
      `Уважаемый пассажир! Время вылета рейса ${flight} изменено. Новое время: ${time}, ранее ${before}. Ваш билет действителен, место сохранено: ${seat}. Приносим извинения за возможные неудобства.`,
    flightTitle: (route) => `Отмена рейса ${route}`,
    flight: ({ flight, time, seat }) =>
      `Уважаемый пассажир! Рейс ${flight}, ${time}, отменён. Ваш билет, место ${seat}, больше не действителен. Приносим извинения за неудобства. Другие рейсы опубликованы в расписании.`,
    openSchedule: 'Открыть расписание',
    adminTitle: (route) => `Отмена билета на рейс ${route}`,
    admin: ({ flight, time, seat }) =>
      `Уважаемый пассажир! Ваш билет на рейс ${flight}, ${time}, место ${seat}, отменён администрацией Denis Aviation. Если у вас есть вопросы, отправьте заявку на сайте.`,
    passenger: ({ flight, time, seat }) =>
      `Бронь на рейс ${flight}, ${time}, место ${seat}, отменена по вашему запросу.`,
    openCabinet: 'Открыть кабинет',
    saleTitle: 'Открыта продажа билетов',
    sale: (route, time, aircraft) =>
      `Уважаемый пассажир! Открыта продажа билетов на рейс ${route}. Вылет: ${time}, воздушное судно ${aircraft}. Место можно выбрать на сайте.`,
    sales: 'Уважаемый пассажир! Открыта продажа билетов на новые рейсы.',
    more: (count) => `Другие новые рейсы: ${count}.`,
    fields: ['ПАССАЖИР', 'РЕЙС', 'КЛАСС', 'МЕСТО', 'ГЕЙТ', 'ДАТА', 'САМОЛЁТ', 'БИЛЕТ'],
  },
  en: {
    status: ['Request status changed', (value) => `The status of your request is now: ${value}.`],
    message: ['New reply to your request', (value) => `New reply to your request: ${value}`],
    request: ['Request update', () => 'Your request has an update.'],
    openRequests: 'Open requests',
    gateTitle: (flight) => `Flight ${flight}: gate change`,
    gate: (flight, arrival, gate, before) =>
      `Flight ${flight}: ${arrival ? 'arrival' : 'departure'} gate ${gate}${before ? ` (was ${before})` : ''}`,
    openSite: 'Open the flight',
    registrationTitle: (flight) => `Registration for flight ${flight} is open`,
    registration: (flight, from, to, gate) =>
      `Registration is open for flight ${flight} ${from} → ${to}${gate ? `, gate ${gate}` : ''}. It closes when the aircraft starts moving.`,
    choose: 'Choose a seat',
    ticketTitle: (flight) => `Your ticket for flight ${flight}`,
    purchaseSummaryTitle: (route) => `Ticket summary: ${route}`,
    purchaseSummary: (flight, time, sold) =>
      `${flight} · Departure ${time} · Tickets bought: ${sold}`,
    purchaseTitle: (route) => `Ticket bought: ${route}`,
    purchase: ({ passenger, flight, seat, time, sold }) =>
      `${passenger}: flight ${flight}, seat ${seat}. Departure: ${time}. Tickets sold for the flight: ${sold}.`,
    openAdmin: 'Open the admin page',
    ticket: (flight, seat) =>
      `Ticket confirmed: flight ${flight}, seat ${seat}. Open and download it in your cabinet.`,
    openTicket: 'Open and download the ticket',
    aircraftTitle: (route) => `Change of aircraft on flight ${route}`,
    aircraft: ({ flight, from, to, seat, before }) =>
      `Dear passenger, the aircraft on flight ${flight} has been changed from ${from} to ${to}. Your ticket has been reissued at no extra cost. ` +
      (seat === before
        ? `Your seat is unchanged: ${seat}. `
        : `New seat: ${seat}, previously ${before}. `) +
      'We apologise for any inconvenience.',
    noSeat: ({ flight, from }) =>
      `Dear passenger, the ${from} on flight ${flight} has been replaced by a smaller aircraft. Unfortunately no seat was left for you, and your ticket has been cancelled. We apologise for the inconvenience.`,
    movedToo: (time, before) => ` New departure time: ${time}, previously ${before}.`,
    timeTitle: (route) => `New departure time of flight ${route}`,
    time: ({ flight, time, before, seat }) =>
      `Dear passenger, the departure time of flight ${flight} has been changed. New time: ${time}, previously ${before}. Your ticket remains valid and your seat is unchanged: ${seat}. We apologise for any inconvenience.`,
    flightTitle: (route) => `Flight ${route} cancelled`,
    flight: ({ flight, time, seat }) =>
      `Dear passenger, flight ${flight}, ${time}, has been cancelled. Your ticket, seat ${seat}, is no longer valid. We apologise for the inconvenience. Other flights are published in the schedule.`,
    openSchedule: 'Open the schedule',
    adminTitle: (route) => `Ticket for flight ${route} cancelled`,
    admin: ({ flight, time, seat }) =>
      `Dear passenger, your ticket for flight ${flight}, ${time}, seat ${seat}, has been cancelled by the administration of Denis Aviation. If you have any questions, please send a request on the website.`,
    passenger: ({ flight, time, seat }) =>
      `Your booking for flight ${flight}, ${time}, seat ${seat}, was cancelled at your request.`,
    openCabinet: 'Open your cabinet',
    saleTitle: 'Tickets are on sale',
    sale: (route, time, aircraft) =>
      `Dear passenger, tickets for flight ${route} are now on sale. Departure: ${time}, aircraft ${aircraft}. You can choose your seat on the website.`,
    sales: 'Dear passenger, tickets for new flights are now on sale.',
    more: (count) => `Other new flights: ${count}.`,
    fields: ['PASSENGER', 'FLIGHT', 'CLASS', 'SEAT', 'GATE', 'DATE', 'AIRCRAFT', 'TICKET'],
  },
  it: {
    status: [
      'Stato della richiesta aggiornato',
      (value) => `Lo stato della tua richiesta è ora: ${value}.`,
    ],
    message: [
      'Nuova risposta alla richiesta',
      (value) => `Nuova risposta alla tua richiesta: ${value}`,
    ],
    request: ['Novità sulla richiesta', () => 'C’è una novità sulla tua richiesta.'],
    openRequests: 'Apri le richieste',
    gateTitle: (flight) => `Volo ${flight}: cambio di gate`,
    gate: (flight, arrival, gate, before) =>
      `Volo ${flight}: gate di ${arrival ? 'arrivo' : 'partenza'} ${gate}${before ? ` (era ${before})` : ''}`,
    openSite: 'Apri il volo',
    registrationTitle: (flight) => `Registrazione aperta per il volo ${flight}`,
    registration: (flight, from, to, gate) =>
      `La registrazione per il volo ${flight} ${from} → ${to}${gate ? `, gate ${gate}` : ''} è aperta. Si chiude quando l’aereo inizia a muoversi.`,
    choose: 'Scegli il posto',
    ticketTitle: (flight) => `Il tuo biglietto per il volo ${flight}`,
    purchaseSummaryTitle: (route) => `Riepilogo biglietti: ${route}`,
    purchaseSummary: (flight, time, sold) =>
      `${flight} · Partenza ${time} · Biglietti acquistati: ${sold}`,
    purchaseTitle: (route) => `Biglietto acquistato: ${route}`,
    purchase: ({ passenger, flight, seat, time, sold }) =>
      `${passenger}: volo ${flight}, posto ${seat}. Partenza: ${time}. Biglietti venduti per il volo: ${sold}.`,
    openAdmin: 'Apri la pagina admin',
    ticket: (flight, seat) =>
      `Biglietto confermato: volo ${flight}, posto ${seat}. Puoi aprirlo e scaricarlo nell’area personale.`,
    openTicket: 'Apri e scarica il biglietto',
    aircraftTitle: (route) => `Cambio di aeromobile sul volo ${route}`,
    aircraft: ({ flight, from, to, seat, before }) =>
      `Gentile passeggero, l’aeromobile del volo ${flight} è cambiato: da ${from} a ${to}. Il tuo biglietto è stato riemesso senza costi aggiuntivi. ` +
      (seat === before
        ? `Il posto è invariato: ${seat}. `
        : `Nuovo posto: ${seat}, prima ${before}. `) +
      'Ci scusiamo per l’eventuale disagio.',
    noSeat: ({ flight, from }) =>
      `Gentile passeggero, sul volo ${flight} l’aeromobile ${from} è stato sostituito con uno più piccolo. Purtroppo non è rimasto un posto per te e il biglietto è stato annullato. Ci scusiamo per il disagio.`,
    movedToo: (time, before) => ` Nuovo orario di partenza: ${time}, prima ${before}.`,
    timeTitle: (route) => `Nuovo orario di partenza del volo ${route}`,
    time: ({ flight, time, before, seat }) =>
      `Gentile passeggero, l’orario di partenza del volo ${flight} è cambiato. Nuovo orario: ${time}, prima ${before}. Il biglietto resta valido e il posto è invariato: ${seat}. Ci scusiamo per l’eventuale disagio.`,
    flightTitle: (route) => `Volo ${route} cancellato`,
    flight: ({ flight, time, seat }) =>
      `Gentile passeggero, il volo ${flight}, ${time}, è stato cancellato. Il biglietto, posto ${seat}, non è più valido. Ci scusiamo per il disagio. Gli altri voli sono pubblicati nel programma.`,
    openSchedule: 'Apri il programma',
    adminTitle: (route) => `Biglietto per il volo ${route} annullato`,
    admin: ({ flight, time, seat }) =>
      `Gentile passeggero, il biglietto per il volo ${flight}, ${time}, posto ${seat}, è stato annullato dall’amministrazione di Denis Aviation. Per qualsiasi domanda invia una richiesta sul sito.`,
    passenger: ({ flight, time, seat }) =>
      `La prenotazione del volo ${flight}, ${time}, posto ${seat}, è stata annullata su tua richiesta.`,
    openCabinet: 'Apri l’area personale',
    saleTitle: 'Biglietti in vendita',
    sale: (route, time, aircraft) =>
      `Gentile passeggero, sono in vendita i biglietti per il volo ${route}. Partenza: ${time}, aeromobile ${aircraft}. Puoi scegliere il posto sul sito.`,
    sales: 'Gentile passeggero, sono in vendita i biglietti per nuovi voli.',
    more: (count) => `Altri nuovi voli: ${count}.`,
    fields: ['PASSEGGERO', 'VOLO', 'CLASSE', 'POSTO', 'GATE', 'DATA', 'AEREO', 'BIGLIETTO'],
  },
};

// The boarding pass of a letter.
function passOf(ticket, lang) {
  const date = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' });
  const values = [
    ticket.passenger,
    ticket.callsign || '—',
    cabins[lang][ticket.cabin] ?? ticket.cabin,
    ticket.seat,
    ticket.gate || '—',
    date.format(ticket.departsAt || ticket.confirmedAt),
    ticket.aircraft,
    ticket.reference.slice(0, 8).toUpperCase(),
  ];
  return {
    from: ticket.departure,
    to: ticket.arrival,
    fields: texts[lang].fields.map((label, index) => [label, values[index]]),
  };
}

const clock = (lang) => {
  const format = new Intl.DateTimeFormat(lang, {
    dateStyle: 'long',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'UTC',
  });
  return (time) => format.format(time) + ' UTC';
};

// Owner ticket summaries use the pilot's Rome time first; all stored times and
// other notices stay in UTC. Include the UTC calendar date when local midnight differs.
function summaryClock(lang, time) {
  const local = new Intl.DateTimeFormat(lang, {
    dateStyle: 'long',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'Europe/Rome',
  }).format(time);
  const localDate = new Intl.DateTimeFormat(lang, {
    dateStyle: 'long',
    timeZone: 'Europe/Rome',
  }).format(time);
  const utcDate = new Intl.DateTimeFormat(lang, {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(time);
  const utc =
    localDate === utcDate
      ? new Intl.DateTimeFormat(lang, {
          timeStyle: 'short',
          hourCycle: 'h23',
          timeZone: 'UTC',
        }).format(time) + ' UTC'
      : clock(lang)(time);
  return `${local} (${utc})`;
}

// Published flights with tickets on sale: one, or a short list (DA-FR-230).
function saleContent({ flights, more }, lang) {
  const text = texts[lang];
  const when = clock(lang);
  const route = ({ departure, arrival }) => `${departure} → ${arrival}`;
  const [first] = flights;
  if (flights.length === 1 && !more)
    return {
      ...look('sale'),
      title: `${text.saleTitle}: ${route(first)}`,
      body: text.sale(route(first), when(first.departsAt), aircraftName(first.aircraft)),
      action: text.choose,
      url: SITE + 'tickets/?flight=' + first.id,
    };
  const list = flights.map((flight) => `${route(flight)}, ${when(flight.departsAt)}.`);
  return {
    ...look('sale'),
    title: text.saleTitle,
    body: [text.sales, ...list, ...(more ? [text.more(more)] : [])].join('\n'),
    action: text.openSchedule,
    url: SITE + 'flights/#schedule',
  };
}

// A flight with tickets has another aircraft or time, or the flight or the ticket is cancelled.
function changeContent(kind, change, lang) {
  const text = texts[lang];
  const route = `${change.departure} → ${change.arrival}`;
  const place = (seat, cabin) => `${seat} (${cabins[lang][cabin] ?? cabin})`;
  const when = clock(lang);
  const named = `${change.callsign ? change.callsign + ' ' : ''}${route}`;
  const cabinet = SITE + 'account/#tickets';
  if (kind === 'cancelled') {
    const own = ['admin', 'passenger'].includes(change.reason);
    const seat = place(change.seat, change.cabin);
    return {
      ...look('cancelled'),
      title: (own ? text.adminTitle : text.flightTitle)(route),
      body: (own ? text[change.reason] : text.flight)({
        flight: named,
        time: when(change.departsAt),
        seat,
      }),
      action: own ? text.openCabinet : text.openSchedule,
      url: own ? cabinet : SITE + 'flights/#schedule',
    };
  }
  if (kind === 'time')
    return {
      ...look('time'),
      change: [when(change.movedFrom), when(change.departsAt)],
      title: text.timeTitle(route),
      body: text.time({
        flight: named,
        time: when(change.departsAt),
        before: when(change.movedFrom),
        seat: place(change.seat, change.cabin),
      }),
      action: text.openTicket,
      url: cabinet,
      pass: passOf(change, lang),
    };
  const about = {
    flight: `${named}, ${when(change.departsAt)},`,
    from: aircraftName(change.from),
  };
  if (!change.seat)
    return {
      ...look('cancelled'),
      title: text.aircraftTitle(route),
      body: text.noSeat(about),
      action: text.openCabinet,
      url: cabinet,
    };
  return {
    ...look('aircraft'),
    change: [aircraftName(change.from), aircraftName(change.to)],
    title: text.aircraftTitle(route),
    body:
      text.aircraft({
        ...about,
        to: aircraftName(change.to),
        seat: place(change.seat, change.cabin),
        before: place(change.beforeSeat, change.beforeCabin),
      }) + (change.movedFrom ? text.movedToo(when(change.departsAt), when(change.movedFrom)) : ''),
    action: text.openTicket,
    url: cabinet,
    pass: passOf({ ...change, aircraft: change.to }, lang),
  };
}

// `detail` is a status, a reply, "leg|flight|gate|before", or JSON for a flight or a ticket.
export function noticeContent(kind, detail = '', language = 'ru') {
  const lang = Object.hasOwn(texts, language) ? language : 'ru';
  const text = texts[lang];
  if (kind === 'daily-reward-ready') {
    const [title, body, action] = {
      ru: ['Ежедневная награда', 'Новая бесплатная попытка уже доступна.', 'Открыть награду'],
      en: ['Daily reward', 'Your new free attempt is ready.', 'Open reward'],
      it: [
        'Premio giornaliero',
        'Il tuo nuovo tentativo gratuito è disponibile.',
        'Apri il premio',
      ],
    }[lang];
    return { sign: '🎁', title, body, action, url: SITE + 'account/#overview' };
  }
  if (['skyclub-gift', 'skyclub-debit'].includes(kind)) {
    const { amount } = JSON.parse(detail);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1_000_000)
      throw Error('Invalid wallet notice');
    const words = {
      ru: [
        'Подарок SkyClub',
        'Списание SkyMiles',
        `Вам подарили ${amount} SM! Поздравляем!`,
        `У Вас списалось ${amount} SM.`,
        'Открыть личный кабинет',
      ],
      en: [
        'SkyClub gift',
        'SkyMiles deduction',
        `You received ${amount} SM as a gift! Congratulations!`,
        `${amount} SM were deducted from your balance.`,
        'Open your account',
      ],
      it: [
        'Regalo SkyClub',
        'Addebito SkyMiles',
        `Hai ricevuto ${amount} SM in regalo! Congratulazioni!`,
        `Sono state scalate ${amount} SM dal tuo saldo.`,
        'Apri il tuo account',
      ],
    }[lang];
    const gift = kind === 'skyclub-gift';
    return {
      ...look(kind),
      title: words[gift ? 0 : 1],
      body: words[gift ? 2 : 3],
      action: words[4],
      url: SITE + 'account/',
    };
  }
  if (kind === 'gate') {
    const [leg, flight, gate, before] = detail.split('|');
    return {
      ...look('gate'),
      change: [before, gate],
      title: text.gateTitle(flight),
      body: text.gate(flight, leg === 'arrival', gate, before),
      action: text.openSite,
      url: SITE,
    };
  }
  if (kind === 'registration') {
    const { callsign, departure, arrival, gate } = JSON.parse(detail);
    return {
      ...look('registration'),
      title: text.registrationTitle(callsign),
      body: text.registration(callsign, departure, arrival, gate),
      action: text.choose,
      url: SITE + 'tickets/',
    };
  }
  if (['ticket', 'purchase'].includes(kind)) {
    const ticket = JSON.parse(detail);
    const { callsign, departure, arrival, seat } = ticket;
    const route = `${departure} → ${arrival}`;
    // The callsign of a flight of the schedule is not public until the plan is filed (DA-FR-184).
    const flight = callsign ? `${callsign} ${route}` : route;
    if (kind === 'purchase' && ticket.summary === true)
      return {
        ...look('purchase'),
        title: text.purchaseSummaryTitle(route),
        body: text.purchaseSummary(flight, summaryClock(lang, ticket.departsAt), ticket.sold),
        action: text.openAdmin,
        url: SITE + 'admin/',
      };
    const pass = passOf(ticket, lang);
    if (kind === 'purchase')
      return {
        ...look('purchase'),
        title: text.purchaseTitle(route),
        body: text.purchase({
          ...{ passenger: ticket.passenger, flight, sold: ticket.sold },
          seat: `${seat} (${cabins[lang][ticket.cabin] ?? ticket.cabin})`,
          time: clock(lang)(ticket.departsAt || ticket.confirmedAt),
        }),
        action: text.openAdmin,
        url: SITE + 'admin/',
        pass,
      };
    return {
      ...look('ticket'),
      title: text.ticketTitle(callsign || route),
      body: text.ticket(flight, seat),
      action: text.openTicket,
      url: SITE + 'account/#tickets',
      pass,
    };
  }
  if (kind === 'sale') return saleContent(JSON.parse(detail), lang);
  if (['aircraft', 'time', 'cancelled'].includes(kind))
    return changeContent(kind, JSON.parse(detail), lang);
  const known = ['status', 'message'].includes(kind) ? kind : 'request';
  const [title, body] = text[known];
  const value =
    known === 'status'
      ? (statuses[lang][detail] ?? detail)
      : detail.length > REPLY_MAX
        ? detail.slice(0, REPLY_MAX) + '…'
        : detail;
  return {
    ...look(known === 'message' ? 'message' : 'status'),
    title,
    body: body(value),
    action: text.openRequests,
    url: SITE + 'requests.html#list-panel',
  };
}
