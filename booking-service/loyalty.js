import airports from './airport-coordinates.json' with { type: 'json' };
import { NETWORK_OBSERVER } from './tracker.js';
import countries from './airport-countries.json' with { type: 'json' };

export const tiers = [
  ['Explorer', 0],
  ['Bronze', 1],
  ['Silver', 4],
  ['Gold', 10],
  ['Platinum', 20],
  ['Diamond', 40],
  ['Elite', 80],
];

// `flown` is the live flight that was recognised as the flight of the ticket under another id.
export function eligibleFlight(ticket, flight, flown = '') {
  return (
    Boolean(ticket && flight) &&
    ticket.status !== 'cancelled' &&
    (flown || ticket.id) === flight.id &&
    ticket.departure === flight.departure &&
    // A ticket of the schedule belongs to the flight, whatever type is flown (DA-FR-192).
    (ticket.scheduled === true || ticket.aircraft === flight.aircraft) &&
    flight.status === 'completed' &&
    flight.phase === 'parked' &&
    flight.arrivalStationary === true &&
    // The public feed has no stands: standing still at the arrival airport is the evidence.
    (Boolean(flight.autoArrivalGate) || flight.collector === NETWORK_OBSERVER) &&
    flight.timingReliable === true &&
    Number.isSafeInteger(flight.blockOffAt) &&
    Number.isSafeInteger(flight.blockOnAt) &&
    flight.blockOffAt > 0 &&
    flight.blockOnAt > flight.blockOffAt &&
    flight.blockOnAt === flight.telemetryTime
  );
}

export function airport(code) {
  const coordinates = airports.airports[code];
  if (!coordinates) return null;
  return {
    code,
    latitude: coordinates[0],
    longitude: coordinates[1],
    country: countries[code] ?? null,
  };
}

export function accountSummary(journeys) {
  const credited = journeys.filter((item) => item.status === 'credited');
  const durationMs = credited.reduce((sum, item) => sum + item.durationMs, 0);
  const distanceKm = credited.reduce((sum, item) => sum + (item.distanceKm ?? 0), 0);
  const visited = new Map();
  for (const journey of credited)
    for (const code of [journey.departure, journey.arrival]) {
      const location = airport(code);
      if (location) visited.set(code, location);
    }
  const tierIndex = tiers.findLastIndex(([, hours]) => durationMs >= hours * 3600_000);
  return {
    completedFlights: credited.length,
    durationMs,
    distanceKm,
    longestFlightMs: credited.reduce((longest, item) => Math.max(longest, item.durationMs), 0),
    tier: tiers[tierIndex][0],
    nextTier: tiers[tierIndex + 1]?.[0] ?? null,
    nextTierAtMs: tiers[tierIndex + 1]?.[1] * 3600_000 || null,
    airports: [...visited.values()].sort((a, b) => a.code.localeCompare(b.code)),
    countries: new Set([...visited.values()].map((item) => item.country).filter(Boolean)).size,
  };
}
