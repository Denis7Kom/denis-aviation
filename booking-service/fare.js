import snapshot from './airport-coordinates.json' with { type: 'json' };
import { fareFactor } from '../src/data/fare-factors.js';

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

// Block time of a flight without a filed plan, in minutes (DA-FR-190).
export function estimatedMinutes(departure, arrival) {
  return Math.round(((routeKm(departure, arrival) ?? 0) / 830 + 0.5) * 60);
}

// Fare in cents: (km x EUR 0.07 + filed minutes x EUR 0.50) x class x highest seat factor,
// rounded once. Returns null without a supported route or a valid filed duration.
export function quoteFare(departure, arrival, seat, minutes, discountPercent = 100) {
  const distance = routeDistance(departure, arrival);
  if (distance === null || !Number.isInteger(minutes) || minutes < 1 || minutes > maxMinutes)
    return null;
  const fareCents = Math.round((distance * 7 + minutes * 50) * fareFactor(seat));
  const discountCents = Math.round((fareCents * discountPercent) / 100);
  return {
    distanceKm: Math.round(distance),
    filedMinutes: minutes,
    fareCents,
    discountCents,
    totalCents: fareCents - discountCents,
    airportSource: snapshot.source,
  };
}
