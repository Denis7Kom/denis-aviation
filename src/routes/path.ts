import {
  arrival,
  bearing,
  departure,
  toPlace,
  type Place,
  type Procedure,
  type Runway,
} from './procedures.ts';

// The whole way of a flight of the log: SID, points of the route, STAR (DA-FR-273). The clock of the
// replay gives the two ends more time than their miles, otherwise nobody would see them.
export type Flight = { from: string; to: string; a: Place; b: Place; via: Place[] };
export type Point = { place: Place; name: string };
export type FlightPath = {
  sid: Procedure;
  star: Procedure;
  points: Point[];
  /** Where the aircraft is at a moment of the replay, 0 to 1. */
  at(progress: number): Place;
  /** The moment when it passes a point of the route. */
  passed(place: Place): number;
};
export const SID_ENDS = 0.2;
export const STAR_BEGINS = 0.76;

const RADIAN = Math.PI / 180;
type Vector = [number, number, number];
const toVector = ([latitude, longitude]: Place): Vector => [
  Math.cos(latitude * RADIAN) * Math.cos(longitude * RADIAN),
  Math.sin(latitude * RADIAN),
  Math.cos(latitude * RADIAN) * Math.sin(longitude * RADIAN),
];
const angle = (a: Vector, b: Vector) =>
  Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/** A point of the shortest way between two places. */
export function between(from: Place, to: Place, share: number): Place {
  const [a, b] = [toVector(from), toVector(to)];
  const whole = angle(a, b);
  if (whole < 1e-6) return from;
  const [p, q] = [Math.sin((1 - share) * whole), Math.sin(share * whole)];
  const [x, y, z] = a.map((value, i) => (value * p + b[i]! * q) / Math.sin(whole)) as Vector;
  return [Math.asin(Math.max(-1, Math.min(1, y))) / RADIAN, Math.atan2(z, x) / RADIAN];
}

type Way = { at(share: number): Place; share(place: Place): number };
function along(places: Place[]): Way {
  const vectors = places.map(toVector);
  const done = [0];
  for (let i = 1; i < places.length; i++)
    done.push(done[i - 1]! + angle(vectors[i - 1]!, vectors[i]!));
  return {
    at(share) {
      const wanted = Math.max(0, Math.min(1, share)) * done.at(-1)!;
      let i = 1;
      while (i < places.length - 1 && wanted > done[i]!) i++;
      const leg = done[i]! - done[i - 1]!;
      return between(places[i - 1]!, places[i]!, leg ? (wanted - done[i - 1]!) / leg : 0);
    },
    share: (place) => done[places.indexOf(place)]! / done.at(-1)!,
  };
}

// Airways are not straight: between two points of the log lies one more, a little aside.
function withFixes(places: Place[]): Point[] {
  const points: Point[] = [];
  places.forEach((place, i) => {
    points.push({ place, name: `WP${String(i + 1).padStart(2, '0')}` });
    const next = places[i + 1];
    if (!next) return;
    const [latitude, longitude] = between(place, next, 0.52);
    const aside = (i % 2 ? -1 : 1) * Math.min(1.1, Math.abs(next[1] - place[1]) * 0.05 + 0.35);
    points.push({ place: [latitude + aside, longitude], name: '' });
  });
  return points;
}

export function flightPath(flight: Flight, runways: Record<string, Runway>): FlightPath {
  const { a, b, via } = flight;
  const sid = departure(runways[flight.from]!, bearing(a, via[0] ?? b));
  // The course at the airport, not at the last point: on a long leg they differ.
  const star = arrival(runways[flight.to]!, (bearing(b, via.at(-1) ?? a) + 180) % 360);
  const points = withFixes(via);
  const out = sid.way.map((point) => toPlace(a, point));
  const back = star.way.map((point) => toPlace(b, point));
  const ways = [
    along(out),
    along([out.at(-1)!, ...points.map(({ place }) => place), back[0]!]),
    along(back),
  ] as const;
  return {
    sid,
    star,
    points,
    at(progress) {
      if (progress <= SID_ENDS) return ways[0].at(progress / SID_ENDS);
      if (progress >= STAR_BEGINS) return ways[2].at((progress - STAR_BEGINS) / (1 - STAR_BEGINS));
      return ways[1].at((progress - SID_ENDS) / (STAR_BEGINS - SID_ENDS));
    },
    passed: (place) => SID_ENDS + ways[1].share(place) * (STAR_BEGINS - SID_ENDS),
  };
}
