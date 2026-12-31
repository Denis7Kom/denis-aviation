const reference = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

// Own confirmed tickets from the account response, newest first. Rows without a valid
// reference or a seat are ignored, so a damaged record never breaks the list.
export function ownTickets(account) {
  if (!Array.isArray(account?.tickets)) return [];
  return account.tickets
    .filter(
      (item) =>
        item &&
        typeof item.reference === 'string' &&
        reference.test(item.reference) &&
        typeof item.seat === 'string' &&
        item.status !== 'cancelled',
    )
    .sort((a, b) => (Number(b.confirmedAt) || 0) - (Number(a.confirmedAt) || 0));
}

// The passenger's ticket for the flight currently offered for booking, or null.
export function ticketForFlight(tickets, flight) {
  if (typeof flight !== 'string' || !flight) return null;
  return (
    tickets.find((item) => item.id === flight) ??
    tickets.find((item) => item.liveFlightId === flight) ??
    null
  );
}

// The name for the next ticket and SkyClub: the remembered one, else the name on the newest ticket.
export function passengerName(data) {
  return data?.nickname || ownTickets(data)[0]?.passenger || '';
}
