import { flightTime } from '../data/airframe-words.js';

// The state of a ticket in «Мои билеты»: a word with a sign and one line on what comes next
// (DA-FR-370, 371).
const words = {
  ru: {
    seat: 'место',
    booked: 'оформлен',
    left: 'Вылет',
    arrived: 'Прилёт',
    confirmed: [
      'Подтверждён',
      ({ seat }) => `Место ${seat} закреплено за вами. Если рейс изменится, придёт уведомление.`,
    ],
    changed: [
      'Подтверждён',
      ({ seat }) => `Самолёт изменился, место ${seat} закреплено за вами без доплаты.`,
    ],
    released: ['Вылет разрешён', 'Проверка перед вылетом закончена, продажа билетов закрыта.'],
    flying: [
      'В полёте',
      ({ due }) => `${due ? `Прилёт около ${due}. ` : ''}Часы начислятся сами после прилёта.`,
    ],
    landed: ['Прибыл', 'Начисляем часы, обычно это занимает несколько минут.'],
    credited: ['Завершён', ({ time }) => `В SkyClub добавлено ${time}.`],
    unseen: [
      'Часы проверяются',
      'Связь с VATSIM пропала. Когда самолёт появится снова, часы начислятся сами. Если прилёт не был виден, время подтвердит администратор.',
    ],
    uncredited: [
      'Завершён без часов',
      'Прилёт подтвердить не удалось, поэтому часы за этот рейс не начислены.',
    ],
    reversed: ['Начисление отменено', 'Администратор отменил начисление часов за этот рейс.'],
    flight: [
      'Отменён',
      'Рейс отменён, билет больше не действует. Выберите другой рейс в «Расписании».',
    ],
    passenger: ['Бронь отменена', 'Вы отменили бронь.'],
    admin: [
      'Отменён',
      'Билет отменён администрацией Denis Aviation. Если есть вопросы, отправьте заявку на сайте.',
    ],
    seats: [
      'Отменён',
      'Самолёт заменён на меньший, свободного места не осталось. Выберите другой рейс в «Расписании».',
    ],
    replaced: [
      'Заменён',
      ({ from, to }) =>
        `Самолёт изменился${to && to !== from ? `: ${to} вместо ${from}` : ''}. Ваш новый билет стоит ниже, доплаты нет.`,
    ],
  },
  en: {
    seat: 'seat',
    booked: 'booked',
    left: 'Departed',
    arrived: 'Arrived',
    confirmed: [
      'Confirmed',
      ({ seat }) => `Seat ${seat} is yours. If the flight changes, you will get a notice.`,
    ],
    changed: [
      'Confirmed',
      ({ seat }) => `The aircraft has changed, seat ${seat} is yours at no extra cost.`,
    ],
    released: [
      'Cleared to depart',
      'The check before departure is finished and ticket sales are closed.',
    ],
    flying: [
      'In flight',
      ({ due }) =>
        `${due ? `Arrival at about ${due}. ` : ''}Your hours are added by themselves after the arrival.`,
    ],
    landed: ['Arrived', 'We are adding your hours, this usually takes a few minutes.'],
    credited: ['Completed', ({ time }) => `${time} added to SkyClub.`],
    unseen: [
      'Hours being checked',
      'The connection with VATSIM is lost. When the aircraft appears again, your hours are added by themselves. If the arrival was not seen, the administrator confirms the time.',
    ],
    uncredited: [
      'Completed without hours',
      'The arrival could not be confirmed, so no hours were added for this flight.',
    ],
    reversed: ['Credit reversed', 'The administrator has reversed the hours of this flight.'],
    flight: [
      'Cancelled',
      'The flight is cancelled and the ticket is no longer valid. Choose another flight in “Flight schedule”.',
    ],
    passenger: ['Booking cancelled', 'You cancelled this reservation.'],
    admin: [
      'Cancelled',
      'The administration of Denis Aviation has cancelled this ticket. If you have questions, send a request on the website.',
    ],
    seats: [
      'Cancelled',
      'The new aircraft is smaller and no seat was left. Choose another flight in “Flight schedule”.',
    ],
    replaced: [
      'Replaced',
      ({ from, to }) =>
        `The aircraft has changed${to && to !== from ? `: ${to} instead of ${from}` : ''}. Your new ticket is below, at no extra cost.`,
    ],
  },
  it: {
    seat: 'posto',
    booked: 'emesso',
    left: 'Partenza',
    arrived: 'Arrivo',
    confirmed: [
      'Confermato',
      ({ seat }) => `Il posto ${seat} è tuo. Se il volo cambia, riceverai un avviso.`,
    ],
    changed: [
      'Confermato',
      ({ seat }) => `L’aereo è cambiato, il posto ${seat} è tuo senza costi aggiuntivi.`,
    ],
    released: [
      'Partenza autorizzata',
      'Il controllo prima della partenza è finito e la vendita dei biglietti è chiusa.',
    ],
    flying: [
      'In volo',
      ({ due }) =>
        `${due ? `Arrivo verso le ${due}. ` : ''}Le ore si aggiungono da sole dopo l’arrivo.`,
    ],
    landed: ['Arrivato', 'Stiamo aggiungendo le ore, di solito bastano pochi minuti.'],
    credited: ['Completato', ({ time }) => `Aggiunte a SkyClub: ${time}.`],
    unseen: [
      'Ore in verifica',
      'Il collegamento con VATSIM è perso. Quando l’aereo riappare, le ore si aggiungono da sole. Se l’arrivo non è stato visto, l’amministratore conferma l’orario.',
    ],
    uncredited: [
      'Completato senza ore',
      'Non è stato possibile confermare l’arrivo, quindi per questo volo non ci sono ore.',
    ],
    reversed: ['Accredito annullato', 'L’amministratore ha annullato le ore di questo volo.'],
    flight: [
      'Annullato',
      'Il volo è cancellato e il biglietto non è più valido. Scegli un altro volo in «Orario voli».',
    ],
    passenger: ['Prenotazione annullata', 'Hai annullato la prenotazione.'],
    admin: [
      'Annullato',
      'L’amministrazione di Denis Aviation ha annullato il biglietto. Per domande invia una richiesta sul sito.',
    ],
    seats: [
      'Annullato',
      'Il nuovo aereo è più piccolo e non è rimasto un posto. Scegli un altro volo in «Orario voli».',
    ],
    replaced: [
      'Sostituito',
      ({ from, to }) =>
        `L’aereo è cambiato${to && to !== from ? `: ${to} al posto di ${from}` : ''}. Il nuovo biglietto è qui sotto, senza costi aggiuntivi.`,
    ],
  },
};

const signs = {
  ok: 'M4 12l5 5L20 6',
  go: 'M12 3v18M5 10l7-7 7 7',
  fly: 'M3 13l18-8-6 16-3-7z',
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2',
  no: 'M6 6l12 12M18 6L6 18',
  swap: 'M4 8h14l-4-4M20 16H6l4 4',
};
const looks = {
  confirmed: ['ok', ''],
  changed: ['ok', ''],
  released: ['go', 'good'],
  flying: ['fly', ''],
  landed: ['clock', 'wait'],
  credited: ['ok', 'good'],
  unseen: ['clock', 'wait'],
  uncredited: ['no', ''],
  reversed: ['no', ''],
  flight: ['no', 'bad'],
  admin: ['no', 'bad'],
  passenger: ['no', 'bad'],
  seats: ['no', 'bad'],
  replaced: ['swap', ''],
};

function stateOf(ticket, journey, next) {
  if (journey) return journey.status === 'credited' ? 'credited' : 'reversed';
  if (ticket.status === 'cancelled') {
    if (next || ticket.cancelReason === 'aircraft') return 'replaced';
    return ['admin', 'passenger', 'seats'].includes(ticket.cancelReason)
      ? ticket.cancelReason
      : 'flight';
  }
  if (ticket.course) return ticket.course.state;
  if (ticket.released) return 'released';
  return ticket.replaces || ticket.airframeChange ? 'changed' : 'confirmed';
}

const clock = (time) => `${new Date(time).toISOString().slice(11, 16)} UTC`;
const day = (time, language, month) =>
  new Intl.DateTimeFormat(language, { day: 'numeric', month, timeZone: 'UTC' }).format(time);

// `next` is the ticket issued instead of this one.
export function ticketState(ticket, { journey, next, language }) {
  const text = words[language];
  const key = stateOf(ticket, journey, next);
  const { course, seat, departsAt } = ticket;
  const [label, line] = text[key];
  const [sign, tone] = looks[key];
  const when = {
    flying: () => `${text.left} ${clock(course.at)}`,
    unseen: () => `${text.left} ${clock(course.at)}`,
    landed: () => `${text.arrived} ${clock(course.at)}`,
    credited: () => day(journey.blockOffAt, language, 'long'),
    reversed: () => day(journey.blockOffAt, language, 'long'),
    uncredited: () => day(course.at, language, 'long'),
  }[key];
  // A ticket of the time before the planner knows only when it was issued.
  const planned = departsAt
    ? `${day(departsAt, language, 'long')}, ${clock(departsAt)}`
    : `${text.booked} ${day(ticket.confirmedAt, language, 'long')}`;
  return {
    key,
    label,
    tone,
    sign: signs[sign],
    facts: `${when ? when() : planned} · ${text.seat} ${seat}`,
    line:
      typeof line === 'string'
        ? line
        : line({
            seat,
            due: course?.arrivesAt ? clock(course.arrivesAt) : '',
            time: journey ? flightTime(journey.durationMs, language) : '',
            from: ticket.aircraft,
            to: next?.aircraft,
          }),
  };
}
