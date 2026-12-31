// The home card has one action, driven by confirmed ownership for that flight (DA-FR-406).
const copy = {
  ru: { buy: 'Купить билет', own: 'Мой билет', check: 'Проверить билет' },
  en: { buy: 'Buy a ticket', own: 'My ticket', check: 'Check ticket' },
  it: { buy: 'Compra il biglietto', own: 'Il mio biglietto', check: 'Verifica biglietto' },
};

export function homePlanKey(plan) {
  return plan?.callsign &&
    plan.departure &&
    plan.arrival &&
    plan.aircraft &&
    Number.isSafeInteger(plan.departsAt)
    ? JSON.stringify([plan.callsign, plan.departure, plan.arrival, plan.aircraft, plan.departsAt])
    : '';
}

// A filed plan can lack a server ID. Use the availability result only if it matches all plan fields.
export function homeFlightId(id, key, itinerary) {
  if (id) return id;
  return key && key === homePlanKey(itinerary) ? itinerary?.id || '' : '';
}

export function homeTicketAction({
  id,
  canBook,
  status,
  owned,
  pending,
  fallback,
  expanded,
  locale,
  siteRoot,
}) {
  if (pending) return { mode: 'none' };
  const labels = copy[locale] ?? copy.ru;
  const local = status === 'ready';
  const fallbackAllowed = !status || status === 'unavailable';
  let mode = 'none';
  if (id && (local ? owned : fallbackAllowed && fallback === 'own')) mode = 'own';
  else if (canBook)
    mode = id && (local || (fallbackAllowed && fallback === 'buy')) ? 'buy' : 'check';
  else if (status === 'error' && id) mode = 'check';
  if (mode === 'none') return { mode };
  const inline = local && mode !== 'check' && Boolean(id);
  const target = id ? '?flight=' + encodeURIComponent(id) : '';
  return {
    mode,
    inline,
    text: labels[mode],
    href: inline ? '#booking-block' : siteRoot + 'flights/' + target + '#sim-reservations',
    expanded: inline && mode === 'own' ? Boolean(expanded) : null,
  };
}

export function renderHomeTicketAction(element, state) {
  const action = homeTicketAction(state);
  const hidden = action.mode === 'none';
  const inline = String(Boolean(action.inline));
  if (element.hidden !== hidden) element.hidden = hidden;
  if (element.dataset.action !== action.mode) element.dataset.action = action.mode;
  if (element.dataset.inline !== inline) element.dataset.inline = inline;
  if (action.mode === 'none') {
    element.removeAttribute('href');
    element.removeAttribute('aria-controls');
    element.removeAttribute('aria-expanded');
    if (element.textContent) element.textContent = '';
    return action;
  }
  if (element.getAttribute('href') !== action.href) element.setAttribute('href', action.href);
  if (element.textContent !== action.text) element.textContent = action.text;
  if (action.expanded !== null) {
    element.setAttribute('aria-controls', 'booking-block');
    element.setAttribute('aria-expanded', String(action.expanded));
  } else {
    element.removeAttribute('aria-controls');
    element.removeAttribute('aria-expanded');
  }
  return action;
}
