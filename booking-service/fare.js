import snapshot from './airport-coordinates.json' with { type: 'json' };

const classFactors = { economy: 1, comfort: 1.5, business: 3, first: 6 };
const seatFactors = { standard: 1, aisle: 1, window: 1.05, exit: 1.1, extraLegroom: 1.2 };
const radians = Math.PI / 180;

const maxMinutes = 1440;

function routeDistance(departure, arrival) {
  if (
    departure === arrival ||
    !Object.hasOwn(snapshot.airports, departure) ||
    !Object.hasOwn(snapshot.airports, arrival)
  )
    return null;
  const [latitude, longitude] = snapshot.airports[departure];
  const [targetLatitude, targetLongitude] = snapshot.airports[arrival];
  const haversine =
    Math.sin(((targetLatitude - latitude) * radians) / 2) ** 2 +
    Math.cos(latitude * radians) *
      Math.cos(targetLatitude * radians) *
      Math.sin(((targetLongitude - longitude) * radians) / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function supportsRoute(departure, arrival) {
  return routeDistance(departure, arrival) !== null;
}

// Rounded great-circle distance in km, or null for an unsupported route.
export function routeKm(departure, arrival) {
  const distance = routeDistance(departure, arrival);
  return distance === null ? null : Math.round(distance);
}

// Fare in cents: (km x EUR 0.07 + filed minutes x EUR 0.50) x class x highest seat factor,
// rounded once. Returns null without a supported route or a valid filed duration.
export function quoteFare(departure, arrival, seat, minutes) {
  const distance = routeDistance(departure, arrival);
  if (distance === null || !Number.isInteger(minutes) || minutes < 1 || minutes > maxMinutes)
    return null;
  const premium = Math.max(1, ...seat.attributes.map((id) => seatFactors[id]));
  const fareCents = Math.round((distance * 7 + minutes * 50) * classFactors[seat.cabin] * premium);
  return {
    distanceKm: Math.round(distance),
    filedMinutes: minutes,
    fareCents,
    discountCents: fareCents,
    totalCents: 0,
    airportSource: snapshot.source,
  };
}
