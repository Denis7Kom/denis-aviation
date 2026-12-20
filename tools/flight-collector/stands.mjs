const metresPerDegree = 111_195;
const rad = Math.PI / 180;
const prefixes = [
  '',
  'P',
  'NP',
  'NEP',
  'EP',
  'SEP',
  'SP',
  'SWP',
  'WP',
  'NWP',
  'GATE ',
  'DOCK ',
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
];

function standLabel(stand) {
  const name = prefixes[stand.name];
  const suffix = stand.suffix >= 12 ? prefixes[stand.suffix] : '';
  if (
    !name ||
    suffix === undefined ||
    !Number.isInteger(stand.number) ||
    stand.number < 0 ||
    stand.number > 3999
  )
    return null;
  return name + stand.number + suffix;
}

export function samePosition(a, b, maxDistance) {
  const east = (a.longitude - b.longitude) * metresPerDegree * Math.cos(a.latitude * rad);
  const north = (a.latitude - b.latitude) * metresPerDegree;
  return Math.hypot(east, north) <= maxDistance;
}

export function matchStand(scenery, sample, stationarySince, airport) {
  if (
    scenery?.airport !== airport ||
    !sample.onGround ||
    !sample.parkingBrake ||
    sample.pushback ||
    sample.speed > 1 ||
    !Number.isFinite(stationarySince) ||
    sample.time - stationarySince < 3000 ||
    !Number.isFinite(sample.heading) ||
    !Array.isArray(scenery.stands)
  )
    return '';
  const longitudeOffset =
    (sample.longitude - scenery.longitude) * metresPerDegree * Math.cos(scenery.latitude * rad);
  const latitudeOffset = (sample.latitude - scenery.latitude) * metresPerDegree;
  const nearby = scenery.stands.filter(
    (stand) =>
      stand.radius >= 6 && Math.hypot(longitudeOffset - stand.x, latitudeOffset - stand.z) <= 23,
  );
  if (nearby.length !== 1) return '';
  const stand = nearby[0];
  const angle = Math.abs(((sample.heading - stand.heading + 540) % 360) - 180);
  return angle <= 25 &&
    Math.hypot(longitudeOffset - stand.x, latitudeOffset - stand.z) <=
      Math.min(18, stand.radius * 0.8)
    ? standLabel(stand) || ''
    : '';
}
