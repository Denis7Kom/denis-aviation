import snapshot from './airport-coordinates.json' with { type: 'json' };

const classFactors = { economy: 1, comfort: 1.5, business: 3, first: 6 };
const seatFactors = { standard: 1, aisle: 1, window: 1.05, exit: 1.1, extraLegroom: 1.2 };
const radians = Math.PI / 180;

export function quoteFare(departure, arrival, seat) {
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
  const distance = 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, haversine)));
  const premium = Math.max(1, ...seat.attributes.map((id) => seatFactors[id]));
  const fareCents = Math.round(distance * 7 * classFactors[seat.cabin] * premium);
  return {
    distanceKm: Math.round(distance),
    fareCents,
    discountCents: fareCents,
    totalCents: 0,
    airportSource: snapshot.source,
  };
}
