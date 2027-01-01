import { airportCity, airportIata } from '../live-flight/city.js';

// ICAO remains the internal identifier; travellers see the city and, when available, IATA.
export function passengerPlace(code, locale) {
  const name = airportCity(code, locale);
  const iata = airportIata(code);
  return name ? name + (iata ? ' (' + iata + ')' : '') : iata || code;
}

export function passengerRoute(flight, locale) {
  return [flight.departure, flight.arrival].map((code) => passengerPlace(code, locale)).join(' → ');
}

export function choosingFlight(docked, picking) {
  return !docked && picking;
}

function node(tag, text, className = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// One semantic action per card. Once the passenger has chosen, no card is shown.
export function renderFlightPicker(
  root,
  options,
  { visible, selected, disabled, locale, labels, owned, when },
) {
  root.hidden = !visible || !options.length;
  root.setAttribute('aria-label', labels.choose);
  const focused =
    root.contains(globalThis.document.activeElement) && document.activeElement?.dataset.flight;
  root.replaceChildren(
    ...(root.hidden ? [] : options).map((flight) => {
      const purchased = Boolean(owned(flight.id));
      const button = node('button', '', 'flight-option');
      button.type = 'button';
      button.dataset.flight = flight.id;
      button.disabled = disabled;
      button.setAttribute('aria-pressed', String(flight.id === selected));
      button.append(
        node('span', when(flight)),
        node('strong', passengerRoute(flight, locale)),
        ...(flight.aircraft ? [node('span', flight.aircraft)] : []),
        node(
          'span',
          purchased ? '✓ ' + labels.currentTicket : labels.buyFlight,
          purchased ? 'flight-option-owned' : 'flight-option-action',
        ),
      );
      return button;
    }),
  );
  if (focused && !root.hidden)
    [...root.querySelectorAll('button')]
      .find((button) => button.dataset.flight === focused)
      ?.focus();
}
