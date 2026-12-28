import { milesBetween } from '../src/live-flight/state.js';

// Night on a flight (DA-FR-211): the sun is more than 6 degrees below the horizon at the place of
// the aircraft, which flies the great circle with even speed.
const radians = Math.PI / 180;
const J2000 = Date.UTC(2000, 0, 1, 12);
const DAY = 86_400_000;
const STEP = 5 * 60_000;
const NIGHT = Math.sin(-6 * radians);

// Sine of the height of the sun, by the short formulas of the Astronomical Almanac.
function sunHeight([latitude, longitude], time) {
  const days = (time - J2000) / DAY;
  const anomaly = (357.529 + 0.98560028 * days) * radians;
  const mean = 280.459 + 0.98564736 * days;
  const ecliptic = (mean + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * radians;
  const tilt = 23.439 * radians;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(ecliptic));
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(ecliptic), Math.cos(ecliptic));
  const sidereal = (18.697374558 + 24.06570982441908 * days) * 15 * radians;
  const angle = sidereal + longitude * radians - ascension;
  return (
    Math.sin(latitude * radians) * Math.sin(declination) +
    Math.cos(latitude * radians) * Math.cos(declination) * Math.cos(angle)
  );
}

export const isNight = (place, time) => sunHeight(place, time) < NIGHT;

// A point of the great circle; `part` goes from 0 at the start to 1 at the end.
export function pointBetween(from, to, part) {
  const distance = nauticalMiles(from, to) / 3440.065;
  if (!distance) return from;
  const a = Math.sin((1 - part) * distance) / Math.sin(distance);
  const b = Math.sin(part * distance) / Math.sin(distance);
  const vector = ([latitude, longitude], weight) => [
    weight * Math.cos(latitude * radians) * Math.cos(longitude * radians),
    weight * Math.cos(latitude * radians) * Math.sin(longitude * radians),
    weight * Math.sin(latitude * radians),
  ];
  const end = vector(to, b);
  const [x, y, z] = vector(from, a).map((value, index) => value + end[index]);
  return [Math.atan2(z, Math.hypot(x, y)) / radians, Math.atan2(y, x) / radians];
}

export const nauticalMiles = (from, to) =>
  milesBetween(from, { latitude: to[0], longitude: to[1] });

export function nightTime(from, to, start, end) {
  const steps = Math.max(1, Math.ceil((end - start) / STEP));
  let dark = 0;
  for (let step = 0; step < steps; step++) {
    const part = (step + 0.5) / steps;
    if (isNight(pointBetween(from, to, part), start + (end - start) * part)) dark++;
  }
  return Math.round(((end - start) * dark) / steps);
}
