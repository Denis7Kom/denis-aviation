import { PHASES } from '../src/flight-lifecycle/phase.js';
import { OWNER_CID, observeNetwork } from '../src/live-flight/state.js';

// The real track of a flight for its replay (DA-FR-222, 223): one point a minute from the feed.
const TRACKS = 'flightTracks/';
const INDEX_PATH = TRACKS + 'index';
const CURRENT_PATH = 'liveFlight/current';
const ENOUGH = 10;
const POINTS = 1500; // a day and more
const FLIGHTS = 1500;

const recordedIn = (index) => (Array.isArray(index?.flights) ? index.flights : []);

// Seconds from the start, thousandths of a degree, feet, knots and the number of the phase.
const point = ({ latitude, longitude, altitude, speed }, phase, seconds) =>
  [
    seconds,
    Math.round(latitude * 1000),
    Math.round(longitude * 1000),
    Math.round(altitude),
    Math.round(speed),
    Math.max(0, PHASES.indexOf(phase)),
  ].join();

export async function recordTrack({ store, source, now }) {
  const { status, time, data } = observeNetwork(source, OWNER_CID, now);
  if (status !== 'live') return 'idle';
  if ([data.latitude, data.longitude, data.altitude, data.speed].includes(null)) return 'idle';
  const live = await store.get(CURRENT_PATH);
  // At the stand the record of the flight may still change to the one of the schedule.
  if (live?.status !== 'active' || !live.blockOffAt || live.callsign !== data.callsign)
    return 'idle';
  const path = TRACKS + live.id;
  return store.transaction(async (tx) => {
    const [track] = await tx.get(path);
    const start = track?.start ?? time;
    const seconds = Math.round((time - start) / 1000);
    if (track && (seconds <= track.last || track.count >= POINTS))
      return { result: 'unchanged', writes: [] };
    const added = point(data, live.phase, seconds);
    const { id, departure, arrival, aircraft, callsign } = live;
    const next = {
      ...{ id, departure, arrival, aircraft, callsign, start },
      last: seconds,
      count: (track?.count ?? 0) + 1,
      points: track ? track.points + ';' + added : added,
    };
    const writes = [track ? tx.update(path, next) : tx.create(path, next)];
    if (next.count === ENOUGH) {
      const [index] = await tx.get(INDEX_PATH);
      const flights = [id, ...recordedIn(index)].slice(0, FLIGHTS);
      writes.push(index ? tx.update(INDEX_PATH, { flights }) : tx.create(INDEX_PATH, { flights }));
    }
    return { result: 'recorded', writes };
  });
}

export const recorded = async (store) => new Set(recordedIn(await store.get(INDEX_PATH)));

// The track for a passenger whose ticket was credited, and for the owner; null for all others.
export async function readTrack(store, { uid, owner }, flight) {
  if (!/^[a-f0-9-]{36}$/.test(flight)) return null;
  const own = owner === true || (await store.get(`reservationUsers/${uid}/journeys/${flight}`));
  const track = own ? await store.get(TRACKS + flight) : null;
  if (!track || track.count < ENOUGH) return null;
  const { departure, arrival, aircraft, callsign, start, points } = track;
  return { departure, arrival, aircraft, callsign, start, points };
}
