const comingFlight = (journeys, now) => {
  const flown = new Set(journeys.map(({ reference }) => reference));
  return ({ departsAt, status, reference, course }) =>
    status !== 'cancelled' &&
    departsAt > now - DAY &&
    !flown.has(reference) &&
    // The flight is over, although its hours are not here yet (DA-FR-360).
    !['landed', 'uncredited'].includes(course?.state);
};

// The ticket of the next flight, for the top of the cabinet (DA-FR-303).
export const nearestTicket = (tickets, journeys, now) =>
  tickets
    .filter(comingFlight(journeys, now))
    .sort((left, right) => left.departsAt - right.departsAt)[0] ?? null;

// The order of tickets in the cabinet: coming flights by departure, then the others, newest first
// (DA-FR-189). A cancelled ticket stands right above the one issued instead of it (DA-FR-195).
export function ticketGroups(tickets, journeys, now) {
  const coming = comingFlight(journeys, now);
  const later = new Map(tickets.filter(({ replaces }) => replaces).map((t) => [t.replaces, t]));
  return tickets
    .filter(({ replaces }) => !tickets.some(({ reference }) => reference === replaces))
    .map((first) => {
      const group = [first];
      while (later.has(group.at(-1).reference)) group.push(later.get(group.at(-1).reference));
      return group;
    })
    .sort((a, b) => {
      const [left, right] = [a.at(-1), b.at(-1)];
      if (coming(left) !== coming(right)) return coming(left) ? -1 : 1;
      if (coming(left)) return left.departsAt - right.departsAt;
      return right.confirmedAt - left.confirmedAt;
    });
}
// A flight may leave late and last half a day.
const DAY = 24 * 3600_000;

export const formerTicket = (ticket, tickets) =>
  (ticket?.replaces && tickets?.find(({ reference }) => reference === ticket.replaces)) || null;

// The replacements already played on this device.
export function seenReplacements(key = 'dk-replaced-tickets') {
  let seen = [];
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) seen = saved;
  } catch {
    // Without the storage a replacement is played again after a reload.
  }
  return {
    isNew: (ticket) =>
      Boolean(ticket?.replaces) &&
      ticket.status !== 'cancelled' &&
      !seen.includes(ticket.reference),
    add({ reference }) {
      seen = [...seen, reference].slice(-50);
      try {
        localStorage.setItem(key, JSON.stringify(seen));
      } catch {
        // See above.
      }
    },
  };
}
