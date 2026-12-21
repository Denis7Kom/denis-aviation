const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

// Read-only manifest of the current flight for the owner. Eligibility and
// seats are never changed here (DA-FR-130).
export async function manifest(store, currentPath = 'liveFlight/current') {
  const flight = await store.get(currentPath);
  if (!flight || typeof flight.id !== 'string' || !uuid.test(flight.id))
    return { flight: null, rows: [] };
  const bookings = (await store.listDocuments('reservationBookings')).filter(
    (booking) => booking.flight === flight.id,
  );
  const rows = [];
  for (const booking of bookings) {
    const ticket = await store.get('reservationUsers/' + booking.uid + '/tickets/' + booking.id);
    if (!ticket) continue;
    rows.push({
      reference: booking.id,
      seat: ticket.seat,
      cabin: ticket.cabin,
      passenger: ticket.passenger,
      confirmedAt: ticket.confirmedAt,
    });
  }
  rows.sort((a, b) => String(a.seat).localeCompare(String(b.seat), 'en', { numeric: true }));
  return {
    flight: {
      callsign: flight.callsign,
      departure: flight.departure,
      arrival: flight.arrival,
      aircraft: flight.aircraft,
    },
    rows,
  };
}
