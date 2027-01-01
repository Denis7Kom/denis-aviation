import { seatCollection } from './prebooking.js';
import { isCurrentFlight } from './admin.js';
import { AWAITING, MATCH_WINDOW } from './schedule.js';
import { SILENCE_MS } from './tracker.js';
import { CABIN_DETAIL_POLICY } from '../src/data/policy-version.js';
import { initials } from '../src/data/passenger-initials.ts';

const terminal = (flight) => ['completed', 'cancelled'].includes(flight?.status);

export function cabinSeats(seats, hidden, publicNames) {
  const hiddenIds = new Set(hidden.map(({ id }) => id));
  return {
    taken: seats.map(({ id }) => id),
    passengers: Object.fromEntries(
      seats
        .filter(
          ({ name, uid, shareCabin, cabinInitials, cabinPolicy }) =>
            name &&
            uid &&
            !hiddenIds.has(uid) &&
            (publicNames ||
              shareCabin === true ||
              cabinInitials === true ||
              cabinPolicy === CABIN_DETAIL_POLICY),
        )
        .map(({ id, name, cabinInitials }) => [
          id,
          !publicNames && cabinInitials === true ? initials(name) : name,
        ]),
    ),
  };
}

// The requested ID is the one on the ticket. A schedule entry can link to the current or archived VATSIM record.
export async function passengerCabin(store, uid, id, live, flights, now, saleNames) {
  const root = 'reservationUsers/' + uid;
  const [owner, lock] = await Promise.all([store.get(root), store.get(root + '/flights/' + id)]);
  if (owner?.removing || !lock?.reference) return null;
  const ticket = await store.get(root + '/tickets/' + lock.reference);
  if (!ticket || ticket.id !== id || ticket.status === 'cancelled') return null;

  const planned = flights.find((flight) => flight.id === id || flight.flight === id);
  const observedId = planned?.flight || id;
  const current = live?.id === observedId ? live : null;
  const record = current ?? (await store.get('flightHistory/' + observedId));
  if (terminal(planned) || terminal(record) || record?.blockOnAt) return null;
  // The published flight can still be waiting at the gate after its sales cutoff.
  const awaiting = AWAITING.includes(planned?.status) && now - planned.departsAt <= MATCH_WINDOW;
  const inFlight =
    isCurrentFlight(record, now) &&
    (record.status !== 'active' || now - record.telemetryTime <= SILENCE_MS);
  if (!awaiting && !inFlight) return null;

  const ids = [...new Set([planned?.id, observedId, id].filter(Boolean))];
  const [byFlight, hidden, publicNames] = await Promise.all([
    Promise.all(
      ids.map(async (flightId) => {
        const path = 'reservationFlights/' + flightId;
        const bound = await store.get(path);
        if (bound?.replacing) return [];
        if (flightId !== id) {
          if (!bound || bound.family !== ticket.family || bound.version !== ticket.version)
            return [];
        }
        return store.listDocuments(seatCollection(flightId, bound?.seatGeneration));
      }),
    ),
    store.listDocuments('topHidden'),
    saleNames(id),
  ]);
  const seats = new Map(byFlight.flat().map((seat) => [seat.id, seat]));
  const own = byFlight[ids.indexOf(id)].find(({ reference }) => reference === ticket.reference);
  if (!own || own.id !== ticket.seat) return null;
  seats.set(own.id, own);
  return { ...cabinSeats([...seats.values()], hidden, publicNames), seat: ticket.seat };
}
