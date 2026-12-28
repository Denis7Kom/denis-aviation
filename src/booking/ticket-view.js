import { departureGate } from '../flight-lifecycle/gate.js';
import { readPublicFlight, readPublicGates } from '../flight-lifecycle/store.js';
import { downloadPass, passElement, passFacts } from './boarding-pass.js';

const labels = {
  ru: {
    heading: 'Ваш билет',
    distance: 'Расстояние',
    price: 'Условный тариф',
    discount: (percent) => `Скидка ${percent}%`,
    total: 'К оплате',
    reference: 'Номер билета',
    download: 'Скачать билет',
    failed: 'Не удалось сохранить файл. Попробуйте ещё раз.',
    flight: 'Рейс отменён, билет больше не действует.',
    seats: 'Самолёт заменён, и мест на всех не хватило. Вам не досталось места, билет отменён.',
    aircraft: 'Самолёт заменён, этот билет отменён. Вместо него выдан новый.',
    change: (from, to) => `Самолёт заменён: вместо ${from} полетит ${to}. Доплачивать не нужно.`,
    sameSeat: (seat) => `Ваше место прежнее: ${seat}.`,
    newSeat: (from, to) => `Ваше место было ${from}, стало ${to}.`,
  },
  en: {
    heading: 'Your ticket',
    distance: 'Distance',
    price: 'Simulated fare',
    discount: (percent) => `${percent}% discount`,
    total: 'Total due',
    reference: 'Ticket reference',
    download: 'Download ticket',
    failed: 'The file could not be saved. Try again.',
    flight: 'The flight is cancelled, this ticket is no longer valid.',
    seats:
      'The aircraft was changed and has fewer seats. There was no seat left for you, the ticket is cancelled.',
    aircraft:
      'The aircraft was changed and this ticket is cancelled. A new one was issued instead.',
    change: (from, to) =>
      `The aircraft was changed from ${from} to ${to}. There is nothing to pay.`,
    sameSeat: (seat) => `Your seat is the same: ${seat}.`,
    newSeat: (from, to) => `Your seat was ${from}, now it is ${to}.`,
  },
  it: {
    heading: 'Il tuo biglietto',
    distance: 'Distanza',
    price: 'Tariffa simulata',
    discount: (percent) => `Sconto del ${percent}%`,
    total: 'Totale da pagare',
    reference: 'Riferimento biglietto',
    download: 'Scarica il biglietto',
    failed: 'Impossibile salvare il file. Riprova.',
    flight: 'Il volo è cancellato, il biglietto non è più valido.',
    seats:
      'L’aereo è cambiato e ha meno posti. Per te non è rimasto un posto, il biglietto è annullato.',
    aircraft:
      'L’aereo è cambiato e questo biglietto è annullato. Al suo posto ne è stato emesso uno nuovo.',
    change: (from, to) => `L’aereo è cambiato: ${to} al posto di ${from}. Non c’è nulla da pagare.`,
    sameSeat: (seat) => `Il tuo posto resta ${seat}.`,
    newSeat: (from, to) => `Il tuo posto era ${from}, ora è ${to}.`,
  },
};

function node(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

const place = ({ seat, cabin }) => `${seat} (${cabin})`;

export function fareRows(pricing, language) {
  const text = labels[language];
  const money = new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' });
  return [
    [
      text.distance,
      new Intl.NumberFormat(language).format(pricing.distanceKm) +
        (language === 'ru' ? ' км' : ' km'),
    ],
    [text.price, money.format(pricing.fareCents / 100)],
    [
      text.discount(
        pricing.fareCents ? Math.round((pricing.discountCents / pricing.fareCents) * 100) : 100,
      ),
      money.format(pricing.discountCents / 100),
    ],
    [text.total, money.format(pricing.totalCents / 100)],
  ];
}

// The gate shown now for this flight; an older ticket keeps the gate of its booking.
async function readGate(ticket) {
  const signal = AbortSignal.timeout(8000);
  const [gates, flight] = await Promise.all([
    readPublicGates(ticket.id, signal).catch(() => null),
    readPublicFlight(signal).catch(() => null),
  ]);
  return departureGate(ticket, gates, flight) || (ticket.gate ?? '');
}

// Shows one ticket in `container`: the boarding pass, the fare and the download button. The ticket
// that replaced another one stands under the cancelled one (DA-FR-195).
export function ticketView(container) {
  const gates = new Map();
  let drawn = '';
  let shown = null;
  let movement = Promise.resolve();
  let settled = '';

  function show(ticket, language, journeys = [], former = null) {
    container.hidden = !ticket;
    shown = ticket ? [ticket, language, journeys, former] : null;
    if (!ticket) {
      container.replaceChildren();
      drawn = '';
      settled = '';
      return;
    }
    const cancelled = ticket.status === 'cancelled';
    if (!cancelled && !gates.has(ticket.id)) {
      gates.set(ticket.id, ticket.gate ?? '');
      readGate(ticket).then(async (gate) => {
        await movement; // a gate that comes late does not cut the movement short
        gates.set(ticket.id, gate);
        if (shown?.[0].id === ticket.id) show(...shown);
      });
    }
    const facts = passFacts(ticket, language, {
      gate: gates.get(ticket.id),
      arrived: journeys.some(
        (item) =>
          (item.flight === ticket.id || item.reference === ticket.reference) &&
          item.status === 'credited' &&
          !cancelled,
      ),
    });
    // The page redraws often; the same ticket must not play its entrance again.
    const before = former && passFacts(former, language, { gate: former.gate });
    const state = JSON.stringify([ticket.reference, language, facts, before]);
    if (state === drawn) return;
    drawn = state;
    const text = labels[language];
    const rows = node('dl', '', 'ticket-details');
    for (const [label, value] of [
      ...fareRows(ticket, language),
      [text.reference, ticket.reference],
    ]) {
      const row = node('div');
      row.append(node('dt', label), node('dd', value));
      rows.append(row);
    }
    const button = node('button', text.download, 'button ticket-download');
    button.type = 'button';
    const problem = node('p', '', 'ticket-problem');
    problem.setAttribute('role', 'status');
    button.addEventListener('click', async () => {
      button.disabled = true;
      problem.textContent = '';
      try {
        await downloadPass(facts);
      } catch {
        problem.textContent = text.failed;
      } finally {
        button.disabled = false;
      }
    });
    const foot = node('div', '', 'ticket-foot');
    foot.append(rows, button);
    const card = passElement(facts);
    // A redraw of the same ticket, with its gate or in another language, comes without an entrance.
    if (settled === ticket.reference) card.dataset.settled = '';
    settled = ticket.reference;
    // Written after the region is in the page, so a screen reader says it once.
    const news = node('p', '', 'ticket-news');
    news.setAttribute('role', 'status');
    if (cancelled) foot.hidden = true;
    let passes = card;
    if (before) {
      passes = node('div', '', 'pass-pair');
      const old = passElement(before);
      for (const item of [old, card]) item.dataset.settled = '';
      passes.append(old, card);
    }
    container.replaceChildren(node('h3', text.heading), news, passes, foot, problem);
    news.textContent = cancelled
      ? (text[ticket.cancelReason] ?? text.flight)
      : before
        ? text.change(former.aircraft, ticket.aircraft) +
          ' ' +
          (place(before) === place(facts)
            ? text.sameSeat(place(facts))
            : text.newSeat(place(before), place(facts)))
        : '';
    news.hidden = !news.textContent;
  }
  // Plays the issue of the ticket that is shown now (DA-FR-179).
  show.print = (play) => {
    movement = play(container.querySelector('.pass-card')).catch(() => {});
  };
  // Plays the replacement of the ticket that is shown now (DA-FR-196).
  show.replace = (play) => {
    const pair = container.querySelector('.pass-pair');
    if (pair) movement = play(pair).catch(() => {});
  };
  return show;
}
