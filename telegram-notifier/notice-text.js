import { aircraftName } from '../src/data/aircraft-types.js';

// Texts of the notices in three languages, shared by the channels that show a full text.
export const SITE = 'https://denis7kom.github.io/denis-aviation/';
const REPLY_MAX = 150;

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
    ticket: (flight, from, to, seat) =>
      `Билет подтверждён: рейс ${flight} ${from} → ${to}, место ${seat}. Его можно открыть и скачать в кабинете.`,
    openTicket: 'Открыть и скачать билет',
    aircraftTitle: (route) => `Замена воздушного судна на рейсе ${route}`,
    aircraft: ({ flight, from, to, seat, before }) =>
      `Уважаемый пассажир! На рейсе ${flight} произведена замена воздушного судна: ${from} на ${to}. Ваш билет переоформлен без доплаты. ` +
      (seat === before ? `Место сохранено: ${seat}. ` : `Новое место: ${seat}, ранее ${before}. `) +
      'Приносим извинения за возможные неудобства.',
    noSeat: ({ flight, from }) =>
      `Уважаемый пассажир! На рейсе ${flight} воздушное судно ${from} заменено на другое, меньшей вместимости. К сожалению, свободного места для вас не осталось, и ваш билет отменён. Приносим извинения за неудобства.`,
    openCabinet: 'Открыть кабинет',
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
    ticket: (flight, from, to, seat) =>
      `Ticket confirmed: flight ${flight} ${from} → ${to}, seat ${seat}. Open and download it in your cabinet.`,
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
    openCabinet: 'Open your cabinet',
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
    ticket: (flight, from, to, seat) =>
      `Biglietto confermato: volo ${flight} ${from} → ${to}, posto ${seat}. Puoi aprirlo e scaricarlo nell’area personale.`,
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
    openCabinet: 'Apri l’area personale',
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

// `detail` is a status, a reply, "leg|flight|gate|before", or JSON for a flight or a ticket.
export function noticeContent(kind, detail = '', language = 'ru') {
  const lang = Object.hasOwn(texts, language) ? language : 'ru';
  const text = texts[lang];
  if (kind === 'gate') {
    const [leg, flight, gate, before] = detail.split('|');
    return {
      title: text.gateTitle(flight),
      body: text.gate(flight, leg === 'arrival', gate, before),
      action: text.openSite,
      url: SITE,
    };
  }
  if (kind === 'registration') {
    const { callsign, departure, arrival, gate } = JSON.parse(detail);
    return {
      title: text.registrationTitle(callsign),
      body: text.registration(callsign, departure, arrival, gate),
      action: text.choose,
      url: SITE + 'tickets/',
    };
  }
  if (kind === 'ticket') {
    const ticket = JSON.parse(detail);
    return {
      title: text.ticketTitle(ticket.callsign),
      body: text.ticket(ticket.callsign, ticket.departure, ticket.arrival, ticket.seat),
      action: text.openTicket,
      url: SITE + 'account/#tickets',
      pass: passOf(ticket, lang),
    };
  }
  if (kind === 'aircraft') {
    const change = JSON.parse(detail);
    const route = `${change.departure} → ${change.arrival}`;
    const place = (seat, cabin) => `${seat} (${cabins[lang][cabin] ?? cabin})`;
    const when = new Intl.DateTimeFormat(lang, {
      dateStyle: 'long',
      timeStyle: 'short',
      hourCycle: 'h23',
      timeZone: 'UTC',
    });
    const about = {
      flight: `${change.callsign ? change.callsign + ' ' : ''}${route}, ${when.format(change.departsAt)} UTC,`,
      from: aircraftName(change.from),
    };
    return {
      title: text.aircraftTitle(route),
      body: change.seat
        ? text.aircraft({
            ...about,
            to: aircraftName(change.to),
            seat: place(change.seat, change.cabin),
            before: place(change.beforeSeat, change.beforeCabin),
          })
        : text.noSeat(about),
      action: change.seat ? text.openTicket : text.openCabinet,
      url: SITE + 'account/#tickets',
      ...(change.seat ? { pass: passOf({ ...change, aircraft: change.to }, lang) } : {}),
    };
  }
  const known = ['status', 'message'].includes(kind) ? kind : 'request';
  const [title, body] = text[known];
  const value =
    known === 'status'
      ? (statuses[lang][detail] ?? detail)
      : detail.length > REPLY_MAX
        ? detail.slice(0, REPLY_MAX) + '…'
        : detail;
  return {
    title,
    body: body(value),
    action: text.openRequests,
    url: SITE + 'requests.html#list-panel',
  };
}
