import { direction, gapAfter } from './track.js';

export type Place = [longitude: number, latitude: number];
type Point = { longitude: number; latitude: number };
export type Moment = Point & { index: number };
export type Flight = { track: Point[] };

const place = ({ longitude, latitude }: Point): Place => [longitude, latitude];

// The recorded parts of the track and the straight lines over the parts without data.
export function parts({ track }: Flight) {
  const known: { first: number; way: Place[] }[] = [{ first: 0, way: [] }];
  const gaps: Place[][] = [];
  track.forEach((point, index) => {
    const before = track[index - 1];
    if (before && gapAfter(track, index - 1)) {
      gaps.push([place(before), place(point)]);
      known.push({ first: index, way: [] });
    }
    known.at(-1)!.way.push(place(point));
  });
  return { known, gaps };
}

// What is flown up to the moment; a part without data is not drawn as flown.
export function flown(flight: Flight, known: ReturnType<typeof parts>['known'], now: Moment) {
  const done = known
    .filter(({ first }) => first <= now.index)
    .map(({ first, way }) => way.slice(0, now.index - first + 1));
  if (!gapAfter(flight.track, now.index)) done.at(-1)?.push(place(now));
  return done.filter((way) => way.length > 1);
}

export function bounds({ track }: Flight): [Place, Place] {
  const east = track.map(({ longitude }) => longitude);
  const north = track.map(({ latitude }) => latitude);
  return [
    [Math.min(...east), Math.min(...north)],
    [Math.max(...east), Math.max(...north)],
  ];
}

// The course of the aircraft in degrees from the north; without a way there is none.
export function course(flight: Flight, now: Moment): number | null {
  const way = direction(flight, now) as [Point, Point] | null;
  if (!way) return null;
  const [from, to] = way;
  const radians = Math.PI / 180;
  const turn = (to.longitude - from.longitude) * radians;
  const [start, end] = [from.latitude * radians, to.latitude * radians];
  const x = Math.sin(turn) * Math.cos(end);
  const y = Math.cos(start) * Math.sin(end) - Math.sin(start) * Math.cos(end) * Math.cos(turn);
  return (Math.atan2(x, y) / radians + 360) % 360;
}
