import { Buffer } from 'node:buffer';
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

// The feed is about 2.4 MB, and a free Worker has 10 ms of processor time per run. The bytes are
// searched as Latin-1, where one byte is one character, so nothing is decoded but the entries of
// one pilot. The sections after the pilots are short and are looked for from the end.
export function pilotFeed(bytes, cid) {
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).latin1Slice();
  const start = text.indexOf('"pilots":[');
  const end = text.lastIndexOf('"controllers":[');
  const header = /"update_timestamp":"([^"]{1,40})"/.exec(text.slice(0, start));
  if (start < 0 || end < start || !header) throw new Error('VATSIM feed format');
  const mark = '{"cid":' + cid + ',';
  const utf8 = new TextDecoder();
  const entries = (from, to) => {
    const section = text.slice(from, to);
    const found = [];
    for (let at = section.indexOf(mark); at >= 0; at = section.indexOf(mark, at + 1)) {
      const next = section.indexOf('{"cid":', at + 1);
      const stop = next < 0 ? section.lastIndexOf(']') : section.lastIndexOf(',', next);
      found.push(JSON.parse(utf8.decode(bytes.subarray(from + at, from + stop))));
    }
    return found;
  };
  const planned = text.lastIndexOf('"prefiles":[');
  const plannedEnd = text.lastIndexOf('"facilities":[');
  return {
    general: { update_timestamp: header[1] },
    pilots: entries(start, end),
    // Without this section only planned flights are unknown; a live flight is still followed.
    prefiles: planned < end || plannedEnd < planned ? [] : entries(planned, plannedEnd),
  };
}

export async function readFeed() {
  const response = await fetch(FEED, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error('VATSIM HTTP ' + response.status);
  return pilotFeed(new Uint8Array(await response.arrayBuffer()), OWNER_CID);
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
