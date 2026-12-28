import { estimatedMinutes } from './fare.js';

// Flights that go on one from another (DA-FR-216, 217). A chain is not stored: it follows from the
// airports and times, so a moved or cancelled flight leaves no wrong one behind.
const MINUTE = 60_000;
export const SHORTEST = 60;
export const LONGEST = 24 * 60;
const FLIGHTS = 3;
const SHOWN = 20;

// By the plan of SimBrief, otherwise by the estimated block time (DA-FR-190).
export const arrivesAt = ({ departsAt, departure, arrival, blockMinutes }) =>
  departsAt + (blockMinutes ?? estimatedMinutes(departure, arrival)) * MINUTE;

// The time on the ground between two flights that connect, in minutes, or null.
export function transfer(flight, next) {
  if (flight.arrival !== next.departure) return null;
  const minutes = Math.round((next.departsAt - arrivesAt(flight)) / MINUTE);
  return minutes >= SHORTEST && minutes <= LONGEST ? minutes : null;
}

// Journeys of two or three of these flights that come to no airport twice, the earliest first.
export function journeys(flights) {
  const extend = (legs) => {
    const last = legs.at(-1);
    const been = [legs[0].departure, ...legs.map(({ arrival }) => arrival)];
    return flights
      .filter((next) => !been.includes(next.arrival) && transfer(last, next) !== null)
      .map((next) => [...legs, next]);
  };
  const found = [];
  let open = flights.map((flight) => [flight]);
  for (let count = 2; count <= FLIGHTS; count++) {
    open = open.flatMap(extend);
    found.push(...open);
  }
  return found
    .toSorted((a, b) => a[0].departsAt - b[0].departsAt || a.length - b.length)
    .slice(0, SHOWN)
    .map((legs) => ({
      flights: legs.map(({ id }) => id),
      transfers: legs.slice(1).map((next, index) => transfer(legs[index], next)),
    }));
}

const pairs = (flights) =>
  flights.flatMap((flight) =>
    flights
      .filter((next) => transfer(flight, next) !== null)
      .map((next) => ({ flight: flight.id, next: next.id })),
  );

// The connections of published flights that a change of one flight has broken (DA-FR-219).
export function lostConnection(before, after, id) {
  const published = (list) => list.filter(({ status }) => status === 'published');
  const kept = pairs(published(after));
  const lost = pairs(published(before)).find(
    ({ flight, next }) =>
      [flight, next].includes(id) &&
      !kept.some((pair) => pair.flight === flight && pair.next === next),
  );
  if (!lost) return null;
  const other = before.find(
    (flight) => flight.id === (lost.flight === id ? lost.next : lost.flight),
  );
  return { departure: other.departure, arrival: other.arrival };
}

// The transfer before a ticket, when the passenger flies on from another own ticket.
export function withTransfers(tickets, flights) {
  const known = new Map(flights.map((flight) => [flight.id, flight]));
  const own = tickets.filter(({ id, status }) => status !== 'cancelled' && known.has(id));
  return tickets.map((ticket) => {
    if (!own.includes(ticket)) return ticket;
    const flight = known.get(ticket.id);
    const minutes = own
      .map(({ id }) => transfer(known.get(id), flight))
      .find((value) => value !== null);
    return minutes === undefined
      ? ticket
      : { ...ticket, transfer: { airport: flight.departure, minutes } };
  });
}
