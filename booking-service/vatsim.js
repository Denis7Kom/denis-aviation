import { OWNER_CID, observeNetwork } from '../src/live-flight/state.js';

const FEED = 'https://data.vatsim.net/v3/vatsim-data.json';
const CACHE_MS = 15_000;
const TIMEOUT_MS = 5_000;
const MAX_MINUTES = 1_440;

// Whole minutes of the owner's filed plan, or null when it is absent, invalid
// or belongs to another flight than the one offered for booking.
export function filedMinutes(feed, flight, now) {
  const observation = observeNetwork(feed, OWNER_CID, now);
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

async function readFeed() {
  const response = await fetch(FEED, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error('VATSIM HTTP ' + response.status);
  return response.json();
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
