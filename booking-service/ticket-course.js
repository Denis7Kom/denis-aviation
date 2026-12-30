import { arrivesAt } from './connections.js';
import { eligibleFlight } from './loyalty.js';
import { RECONNECT_MS, SILENCE_MS } from './tracker.js';

// What has happened to the flight of a ticket (DA-FR-370). `record` is the followed flight from
// `flightHistory`, `flight` the one of the planner. Nothing is returned before the departure, and
// for a ticket whose hours are credited: the journey itself says it.
export function ticketCourse(ticket, record, flight, now) {
  if (ticket.status === 'cancelled') return null;
  const at = record?.blockOffAt || 0;
  const uncredited = { state: 'uncredited', at: at || ticket.departsAt || ticket.confirmedAt };
  if (record?.status === 'completed')
    return eligibleFlight(ticket, record, record.id)
      ? { state: 'landed', at: record.blockOnAt }
      : uncredited;
  // The owner has completed the flight without an arrival time (DA-FR-334).
  if (flight?.status === 'completed') return uncredited;
  const seen = record?.telemetryTime ?? 0;
  if (!at) {
    // The planner decides about its own flights; any other one waits as long as a silence may last.
    const last = Math.max(seen, record?.departsAt ?? 0, ticket.departsAt ?? 0, ticket.confirmedAt);
    return flight || now - last <= SILENCE_MS ? null : uncredited;
  }
  if (record.status === 'active' && now - seen <= RECONNECT_MS) {
    const { departure, arrival } = record;
    const blockMinutes = flight?.arrival === arrival ? flight.blockMinutes : undefined;
    const due = arrivesAt({ departsAt: at, departure, arrival, blockMinutes });
    // A late flight has no estimate: a time that has passed says nothing.
    return { state: 'flying', at, ...(due > now ? { arrivesAt: due } : {}) };
  }
  // Without the planner nobody can end the flight by hand, so the wait ends with the silence.
  return flight || now - seen <= SILENCE_MS ? { state: 'unseen', at } : uncredited;
}
