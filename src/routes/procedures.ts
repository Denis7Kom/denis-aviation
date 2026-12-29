// The way out of an airport (SID) and into it (STAR) as pilots fly it: the runway, turns at fixes and
// levels between them (DA-FR-273). The runway is real, the fixes show the principle and are not a chart.
export type Place = [latitude: number, longitude: number];
type Miles = [east: number, north: number];
export type Runway = [low: string, heading: number, high: string];
/** `at` is the share of the way where the fix lies. */
export type Fix = { at: number; point: Miles; level: string };
export type Procedure = {
  runway: string;
  heading: number;
  way: Miles[];
  fixes: Fix[];
  length: number;
};

const RADIAN = Math.PI / 180;
const TURN = 4;

const wrap = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180;
const go = ([east, north]: Miles, heading: number, miles: number): Miles => [
  east + miles * Math.sin(heading * RADIAN),
  north + miles * Math.cos(heading * RADIAN),
];
const between = (a: Miles, b: Miles) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function bearing([lat1, lon1]: Place, [lat2, lon2]: Place): number {
  const [a, b, turn] = [lat1 * RADIAN, lat2 * RADIAN, (lon2 - lon1) * RADIAN];
  const east = Math.sin(turn) * Math.cos(b);
  const north = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn);
  return (Math.atan2(east, north) / RADIAN + 360) % 360;
}

export function toPlace([latitude, longitude]: Place, [east, north]: Miles): Place {
  return [latitude + north / 60, longitude + east / 60 / Math.cos(latitude * RADIAN)];
}

// An aircraft does not turn on the spot: it leaves the leg before the fix and joins the next one after it.
function fly(corners: Miles[], levels: string[]): Pick<Procedure, 'way' | 'fixes' | 'length'> {
  const way: Miles[] = [corners[0]!];
  const marks: number[] = [0];
  for (let i = 1; i < corners.length - 1; i++) {
    const [before, corner, after] = [corners[i - 1]!, corners[i]!, corners[i + 1]!];
    const part = (end: Miles): Miles => {
      const share = Math.min(TURN, between(corner, end) / 2) / between(corner, end);
      return [corner[0] + (end[0] - corner[0]) * share, corner[1] + (end[1] - corner[1]) * share];
    };
    const [start, end] = [part(before), part(after)];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const mix = (n: 0 | 1) =>
        (1 - t) ** 2 * start[n] + 2 * t * (1 - t) * corner[n] + t ** 2 * end[n];
      const point: Miles = [mix(0), mix(1)];
      // On a short leg one turn ends where the next begins: the same place is not needed twice.
      if (between(way.at(-1)!, point) > 0.001) way.push(point);
      if (k === 5) marks.push(way.length - 1);
    }
  }
  way.push(corners.at(-1)!);
  marks.push(way.length - 1);
  const done = [0];
  for (let i = 1; i < way.length; i++) done.push(done[i - 1]! + between(way[i - 1]!, way[i]!));
  const length = done.at(-1)!;
  return {
    way,
    length,
    fixes: marks.map((index, i) => ({
      at: done[index]! / length,
      point: way[index]!,
      level: levels[i]!,
    })),
  };
}

const end = ([low, heading, high]: Runway, useLow: boolean) =>
  useLow ? { runway: low, heading } : { runway: high, heading: (heading + 180) % 360 };

/** Take-off towards the route, a turn away from the axis and back, then the course to the first point. */
export function departure(runway: Runway, course: number): Procedure {
  const chosen = end(runway, Math.abs(wrap(course - runway[1])) <= 90);
  const turn = wrap(course - chosen.heading);
  const side = turn < 0 ? -1 : 1;
  const start: Miles = [0, 0];
  const climb = go(start, chosen.heading, 7);
  const first = go(climb, chosen.heading + turn / 2 + side * 38, 10);
  const second = go(first, course - side * 24, 12);
  return {
    ...chosen,
    ...fly(
      [start, climb, first, second, go(second, course, 13)],
      ['RWY', '3 000 FT', '6 000 FT', 'FL100', 'FL180'],
    ),
  };
}

/** Arrival against the landing course: past the field, the third turn, the fourth, the final. */
export function arrival(runway: Runway, course: number): Procedure {
  const chosen = end(runway, Math.abs(wrap(course - runway[1])) > 90);
  const { heading } = chosen;
  const entry = go([0, 0], course, -44);
  const across = entry[0] * Math.cos(heading * RADIAN) - entry[1] * Math.sin(heading * RADIAN);
  const side = heading + (across < 0 ? -90 : 90);
  const abeam = go(go([0, 0], side, 8), heading, 12);
  const base = go(go([0, 0], side, 8), heading, -15);
  const final = go([0, 0], heading, -15);
  const middle: Miles = [(entry[0] + abeam[0]) / 2, (entry[1] + abeam[1]) / 2];
  const bend = go(middle, side, 5);
  return {
    ...chosen,
    ...fly(
      [entry, bend, abeam, base, final, [0, 0]],
      ['FL240', 'FL120', '6 000 FT', '4 000 FT', '3 000 FT', 'RWY'],
    ),
  };
}
