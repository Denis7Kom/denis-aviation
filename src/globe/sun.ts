const DEGREE = Math.PI / 180;
const DAY = 86_400_000;

/** The point of the Earth right under the sun, in degrees; exact to about half a degree. */
export function subsolarPoint(time: number): { latitude: number; longitude: number } {
  const days = time / DAY - 10957.5; // From 2000-01-01, 12:00 UTC.
  const anomaly = (357.529 + 0.98560028 * days) * DEGREE;
  const mean = 280.459 + 0.98564736 * days;
  const ecliptic = (mean + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * DEGREE;
  const tilt = 23.439 * DEGREE;
  const latitude = Math.asin(Math.sin(tilt) * Math.sin(ecliptic)) / DEGREE;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(ecliptic), Math.cos(ecliptic)) / DEGREE;
  const sidereal = 280.46061837 + 360.98564736629 * days;
  const longitude = ((((ascension - sidereal + 180) % 360) + 360) % 360) - 180;
  return { latitude, longitude };
}
