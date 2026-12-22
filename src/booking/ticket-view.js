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
  },
};

function node(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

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

// Shows one ticket in `container`: the boarding pass, the fare and the download button.
export function ticketView(container) {
  const gates = new Map();
  let drawn = '';
  let shown = null;
  let movement = Promise.resolve();
  let settled = '';

  function show(ticket, language, journeys = []) {
    container.hidden = !ticket;
    shown = ticket ? [ticket, language, journeys] : null;
    if (!ticket) {
      container.replaceChildren();
      drawn = '';
      settled = '';
      return;
    }
    if (!gates.has(ticket.id)) {
      gates.set(ticket.id, ticket.gate ?? '');
      readGate(ticket).then(async (gate) => {
        await movement; // a gate that comes late does not cut the movement short
        gates.set(ticket.id, gate);
        if (shown?.[0].id === ticket.id) show(...shown);
      });
    }
    const facts = passFacts(ticket, language, {
      gate: gates.get(ticket.id),
      arrived: journeys.some((item) => item.flight === ticket.id && item.status === 'credited'),
    });
    // The page redraws often; the same ticket must not play its entrance again.
    const state = JSON.stringify([ticket.reference, language, facts]);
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
    container.replaceChildren(node('h3', text.heading), card, foot, problem);
  }
  // Plays the issue of the ticket that is shown now (DA-FR-179).
  show.print = (play) => {
    movement = play(container.querySelector('.pass-card')).catch(() => {});
  };
  return show;
}
