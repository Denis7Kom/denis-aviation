import { effectiveSkyMilesDiscount } from './display-price.js';
import { skyclubWords } from '../data/skyclub-words.js';
import { aircraftName } from '../data/aircraft-types.js';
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
    flight: 'Рейс отменён, билет больше не действителен. Приносим извинения за неудобства.',
    admin:
      'Билет отменён администрацией Denis Aviation. Если у вас есть вопросы, отправьте заявку на сайте.',
    seats:
      'Рейс выполнит другое воздушное судно, меньшей вместимости. К сожалению, свободного места для вас не осталось, билет отменён. Приносим извинения за неудобства.',
    aircraft: 'Билет отменён в связи с заменой воздушного судна. Взамен оформлен новый билет.',
    change: (from, to) =>
      `В связи с заменой воздушного судна (${from} на ${to}) ваш билет переоформлен без доплаты.`,
    airframe: ({ from, to }) =>
      `Рейс выполнит другой борт: ${to} вместо ${from}. Билет и место остаются прежними.`,
    sameSeat: (seat) => `Место сохранено: ${seat}.`,
    newSeat: (from, to) => `Новое место: ${to}, ранее ${from}.`,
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
    flight:
      'The flight has been cancelled and this ticket is no longer valid. We apologise for the inconvenience.',
    admin:
      'This ticket has been cancelled by the administration of Denis Aviation. If you have any questions, please send a request on the website.',
    seats:
      'The flight will be operated by a smaller aircraft. Unfortunately no seat was left for you, and the ticket has been cancelled. We apologise for the inconvenience.',
    aircraft:
      'This ticket has been cancelled due to a change of aircraft. A new ticket has been issued.',
    change: (from, to) =>
      `Due to a change of aircraft (${from} to ${to}) your ticket has been reissued at no extra cost.`,
    airframe: ({ from, to }) =>
      `Another aircraft will operate the flight: ${to} instead of ${from}. Your ticket and seat stay the same.`,
    sameSeat: (seat) => `Your seat is unchanged: ${seat}.`,
    newSeat: (from, to) => `New seat: ${to}, previously ${from}.`,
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
    flight:
      'Il volo è stato cancellato e il biglietto non è più valido. Ci scusiamo per il disagio.',
    admin:
      'Biglietto annullato dall’amministrazione di Denis Aviation. Per qualsiasi domanda invia una richiesta sul sito.',
    seats:
      'Il volo sarà operato con un aeromobile più piccolo. Purtroppo non è rimasto un posto per te e il biglietto è stato annullato. Ci scusiamo per il disagio.',
    aircraft: 'Biglietto annullato per cambio di aeromobile. È stato emesso un nuovo biglietto.',
    change: (from, to) =>
      `Per un cambio di aeromobile (da ${from} a ${to}) il tuo biglietto è stato riemesso senza costi aggiuntivi.`,
    airframe: ({ from, to }) =>
      `Il volo sarà operato da un altro aereo: ${to} al posto di ${from}. Biglietto e posto restano invariati.`,
    sameSeat: (seat) => `Il posto è invariato: ${seat}.`,
    newSeat: (from, to) => `Nuovo posto: ${to}, prima ${from}.`,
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
  if (pricing.skyclubPrice) {
    const price = pricing.skyclubPrice;
    const words = skyclubWords[language];
    return [
      [words.discount, effectiveSkyMilesDiscount(price) + '%'],
      [text.total, price.sm + ' SM'],
    ];
  }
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

// How the flight of a ticket has ended, or null (DA-FR-405): with the arrival when it is confirmed,
// and whether its hours count. The hours may follow some minutes after the arrival.
export function ticketFinish(ticket, journeys = []) {
  if (ticket.status === 'cancelled') return null;
  const journey = journeys.find(
    (item) => item.reference === ticket.reference || item.flight === ticket.id,
  );
  if (journey) return { at: journey.blockOnAt, hours: journey.status === 'credited' };
  const { state, at } = ticket.course ?? {};
  if (state === 'landed') return { at, hours: true };
  return state === 'uncredited' ? { hours: false } : null;
}

// The signed stamps of a ticket, each with the time it was put: a second release is a new stamp.
const signedStamps = ({ reference, status, ...ticket }, finish) =>
  Object.entries({
    cancelled: status === 'cancelled' && (ticket.cancelledAt ?? 0),
    replaced: ticket.airframeChange?.at ?? (ticket.replaces ? (ticket.replacedAt ?? 0) : false),
    released: Boolean(ticket.released) && (ticket.releasedAt ?? 0),
    // A flight ends once, also when its hours come or change later.
    finished: Boolean(finish) && 0,
  })
    .filter(([, at]) => at !== false)
    .map(([kind, at]) => ({ kind, key: `${reference}:${kind}:${at}` }));

// The stamps whose movement has already been played on this device (DA-FR-326).
export function seenStamps(name = 'dk-seen-stamps') {
  let seen = [];
  try {
    const saved = JSON.parse(localStorage.getItem(name));
    if (Array.isArray(saved)) seen = saved;
  } catch {
    // Without the storage a stamp is played again after a reload.
  }
  // Gives the kinds of the stamps that are new here and remembers them.
  return function take(ticket, finish) {
    const fresh = signedStamps(ticket, finish).filter(({ key }) => !seen.includes(key));
    if (!fresh.length) return [];
    seen = [...seen, ...fresh.map(({ key }) => key)].slice(-150);
    try {
      localStorage.setItem(name, JSON.stringify(seen));
    } catch {
      // See above.
    }
    return fresh.map(({ kind }) => kind);
  };
}

// Shows one ticket in `container`: the boarding pass, the fare and the download button. The ticket
// that replaced another one stands under the cancelled one (DA-FR-195).
export function ticketView(container, { gateFor = readGate } = {}) {
  const gates = new Map();
  let drawn = '';
  let shown = null;
  let movement = Promise.resolve();
  let settled = '';
  let signing = null;
  let printing = null;
  const takeStamps = seenStamps();

  function show(ticket, language, journeys = [], former = null) {
    container.hidden = !ticket;
    shown = ticket ? [ticket, language, journeys, former] : null;
    // A same-ticket refresh (including a language change) must not replace the moving SVG.
    // A different ticket, sign-out or cancellation still updates immediately.
    if (printing && ticket?.reference === printing.reference && ticket.status !== 'cancelled')
      return;
    if (printing) printing = null;

    if (!ticket) {
      signing?.abort();
      container.replaceChildren();
      drawn = '';
      settled = '';
      return;
    }
    const cancelled = ticket.status === 'cancelled';
    if (!cancelled && !gates.has(ticket.id)) {
      gates.set(ticket.id, ticket.gate ?? '');
      gateFor(ticket).then(async (gate) => {
        await movement; // a gate that comes late does not cut the movement short
        gates.set(ticket.id, gate);
        if (shown?.[0].id === ticket.id) show(...shown);
      });
    }
    const facts = passFacts(ticket, language, {
      gate: gates.get(ticket.id),
      finish: ticketFinish(ticket, journeys),
    });
    // The page redraws often; the same ticket must not play its entrance again.
    const before = former && passFacts(former, language, { gate: former.gate });
    const state = JSON.stringify([ticket.reference, language, facts, before]);
    if (state === drawn) return;
    drawn = state;
    signing?.abort();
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
        ? text.change(aircraftName(former.aircraft), aircraftName(ticket.aircraft)) +
          ' ' +
          (place(before) === place(facts)
            ? text.sameSeat(place(facts))
            : text.newSeat(place(before), place(facts)))
        : ticket.airframeChange
          ? text.airframe(ticket.airframeChange)
          : '';
    news.hidden = !news.textContent;
  }
  // Plays the issue of the ticket that is shown now (DA-FR-179).
  show.print = (play) => {
    const card = container.querySelector('.pass-card');
    if (!shown || container.hidden || !card) return Promise.resolve();
    signing?.abort();
    takeStamps(shown[0], ticketFinish(shown[0], shown[2]));
    const issue = { reference: shown[0].reference, sign: null };
    printing = issue;
    movement = Promise.resolve()
      .then(() => printing === issue && play(card))
      .catch(() => {})
      .finally(() => {
        if (printing !== issue) return;
        printing = null;
        if (shown?.[0].reference === issue.reference) {
          show(...shown);
          if (issue.sign) show.sign(issue.sign);
        }
      });
    return movement;
  };
  // Plays the replacement of the ticket that is shown now (DA-FR-196).
  show.replace = (play) => {
    const pair = container.querySelector('.pass-pair');
    if (!pair) return;
    takeStamps(shown[0], ticketFinish(shown[0], shown[2]));
    movement = play(pair).catch(() => {});
  };
  // Puts the signed stamps the passenger has not seen yet (DA-FR-326).
  show.sign = (play) => {
    if (printing) {
      printing.sign = play;
      return;
    }
    const kinds = shown ? takeStamps(shown[0], ticketFinish(shown[0], shown[2])) : [];
    if (!kinds.length) return;
    signing?.abort();
    signing = new AbortController();
    const { signal } = signing;
    const card = [...container.querySelectorAll('.pass-card')].at(-1);
    // The issue of a ticket (`print`) that follows at once takes the place of this movement.
    movement = Promise.resolve()
      .then(() => signal.aborted || play(card, kinds, signal))
      .catch(() => {});
  };
  return show;
}
