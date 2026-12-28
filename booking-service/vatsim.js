import { OWNER_CID, observeNetwork, observePrefile } from '../src/live-flight/state.js';

const FEED = 'https://data.vatsim.net/v3/vatsim-data.json';
const CACHE_MS = 15_000;
const TIMEOUT_MS = 5_000;
const MAX_MINUTES = 1_440;

// Whole minutes of the owner's filed plan, or null when it is absent, invalid
// or belongs to another flight than the one offered for booking.
export function filedMinutes(feed, flight, now) {
  const observation = observeNetwork(feed, OWNER_CID, now);
  // Before the owner connects, the filed plan of the announced flight is the source (DA-FR-156).
  if (observation.status === 'offline') {
    const plan = observePrefile(feed, OWNER_CID, now);
    const same =
      plan?.arrivesAt &&
      ['callsign', 'departure', 'arrival', 'aircraft'].every((key) => plan[key] === flight[key]);
    const minutes = same ? (plan.arrivesAt - plan.departsAt) / 60_000 : 0;
    return minutes >= 1 && minutes <= MAX_MINUTES ? minutes : null;
  }
  if (observation.status !== 'live') return null;
  const { callsign, departure, arrival, filedDuration } = observation.data;
  if (
    callsign !== flight.callsign ||
    departure !== flight.departure ||
    arrival !== flight.arrival ||
    !Number.isInteger(filedDuration) ||
    filedDuration < 1 ||
    filedDuration > MAX_MINUTES
  )
    return null;
  return filedDuration;
}

// The route of the owner's filed plan while it is in the feed, however late the flight is.
export const filedRoute = (feed) => {
  const plan = feed?.prefiles?.find(({ cid }) => cid === OWNER_CID)?.flight_plan;
  return plan ? plan.departure + '-' + plan.arrival : '';
};

// The feed is about 1.5 MB, and a free Worker has 10 ms of processor time per run. Only the
// feed header and the entries of one pilot are parsed; the rest of the text is skipped.
export function pilotFeed(text, cid) {
  const start = text.indexOf('"pilots":[');
  const end = text.indexOf('"controllers":[', start);
  const header = /"update_timestamp":"([^"]{1,40})"/.exec(text.slice(0, start));
  if (start < 0 || end < 0 || !header) throw new Error('VATSIM feed format');
  const mark = '{"cid":' + cid + ',';
  const entries = (from, to) => {
    const found = [];
    for (let at = text.indexOf(mark, from); at >= 0 && at < to; at = text.indexOf(mark, at + 1)) {
      const next = text.indexOf('{"cid":', at + 1);
      const last = next < 0 || next > to;
      const stop = last ? text.lastIndexOf(']', to) : text.lastIndexOf(',', next);
      found.push(JSON.parse(text.slice(at, stop)));
    }
    return found;
  };
  const planned = text.indexOf('"prefiles":[', end);
  const plannedEnd = text.indexOf('"facilities":[', planned);
  return {
    general: { update_timestamp: header[1] },
    pilots: entries(start, end),
    // Without this section only planned flights are unknown; a live flight is still followed.
    prefiles: planned < 0 || plannedEnd < 0 ? [] : entries(planned, plannedEnd),
  };
}

export async function readFeed() {
  const response = await fetch(FEED, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error('VATSIM HTTP ' + response.status);
  return pilotFeed(await response.text(), OWNER_CID);
}

// Returns an async reader of the filed duration. The feed is shared and cached
// for a short time, so booking traffic does not become VATSIM traffic.
export function vatsimPlan({ readFeedData = readFeed } = {}) {
  let cached;
  return async (flight, now) => {
    if (!cached || now - cached.at >= CACHE_MS || now < cached.at) {
      const entry = { at: now, feed: readFeedData().catch(() => null) };
      cached = entry;
    }
    const feed = await cached.feed;
    return feed ? filedMinutes(feed, flight, now) : null;
  };
}
