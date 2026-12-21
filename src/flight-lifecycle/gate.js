// The departure gate of one flight: entered by the owner first, observed by the collector second.
export function departureGate({ id, departure }, gates, flight) {
  if (gates?.departureAirport === departure && gates.departureGate) return gates.departureGate;
  return flight?.id === id ? (flight.autoDepartureGate ?? '') : '';
}
