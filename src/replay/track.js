import { PHASES } from '../flight-lifecycle/phase.js';
import { milesBetween } from '../live-flight/state.js';

// The record of a flight and any moment of it (DA-FR-224).
const GAP = 180;
const AIRBORNE = ['takeoff', 'climb', 'cruise', 'descent', 'approach'];

export function readTrack({ points, ...flight }) {
  let distance = 0;
  let before = null;
  const track = points.split(';').map((text) => {
    const [seconds, latitude, east, altitude, speed, phase] = text.split(',').map(Number);
    let longitude = east / 1000;
    // Over the 180th meridian the way goes on, not around the world.
    if (before) longitude += Math.round((before.longitude - longitude) / 360) * 360;
    const point = { seconds, latitude: latitude / 1000, longitude, altitude, speed };
    if (before) distance += milesBetween([before.latitude, before.longitude], point);
    before = { ...point, phase: PHASES[phase] ?? 'unknown', distance };
    return before;
  });
  return { ...flight, track, seconds: before.seconds };
}

// A part without data after this point.
export const gapAfter = (track, index) =>
  index >= 0 && index + 1 < track.length && track[index + 1].seconds - track[index].seconds > GAP;

// The last point that is not later than the moment.
function indexAt(track, seconds) {
  let low = 0;
  let high = track.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (track[middle].seconds <= seconds) low = middle;
    else high = middle - 1;
  }
  return low;
}

export function moment({ track }, seconds) {
  const index = indexAt(track, seconds);
  const from = track[index];
  const to = track[index + 1] ?? from;
  const part = to === from ? 0 : Math.max(0, seconds - from.seconds) / (to.seconds - from.seconds);
  const between = (name) => from[name] + (to[name] - from[name]) * part;
  const values = ['latitude', 'longitude', 'altitude', 'speed', 'distance'];
  return {
    ...Object.fromEntries(values.map((name) => [name, between(name)])),
    ...{ seconds, index, phase: from.phase },
  };
}

// The direction on the drawing: from the last to the next point that lies elsewhere.
export function direction({ track }, { index }) {
  const elsewhere = (a, b) => a.latitude !== b.latitude || a.longitude !== b.longitude;
  const here = track[index];
  const next = track.slice(index + 1).find((point) => elsewhere(point, here));
  if (next) return [here, next];
  const last = track.slice(0, index).findLast((point) => elsewhere(point, here));
  return last ? [last, here] : null;
}

// What happened and when, in order; an event without its data is absent.
export function events({ track, seconds }) {
  const first = (test, from = 0) => track.findIndex((point, index) => index >= from && test(point));
  const airborne = ({ phase }) => AIRBORNE.includes(phase);
  const takeoff = first(airborne);
  const cruise = first(({ phase }) => phase === 'cruise');
  const top = track.findLastIndex(({ phase }) => phase === 'cruise');
  const down = track.findLastIndex(airborne);
  const found = [
    ['offBlocks', 0],
    ['takeoff', takeoff],
    ['cruise', cruise],
    ['descent', top < 0 ? -1 : first(({ phase }) => ['descent', 'approach'].includes(phase), top)],
    ['landing', down < 0 || down === track.length - 1 ? -1 : down + 1],
  ];
  return [
    ...found
      .filter(([, index]) => index >= 0)
      .map(([name, index]) => ({ name, seconds: track[index].seconds })),
    ...(track.at(-1).phase === 'taxiIn' ? [{ name: 'onBlocks', seconds }] : []),
  ];
}
