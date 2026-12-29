import { recordedPilotMinutes } from './pilot-time.js';

const PAGE = 100;
const MOST = 5_000;

// The whole history of one member of VATSIM as minutes in the air. It is refused unless every page
// arrived and every session belongs to the member (DA-FR-296). The network has no answer for other
// sites, so a browser cannot ask it: the booking service and the build do.
export async function readPilotHistory(cid, now, { fetch = globalThis.fetch } = {}) {
  const address = new URL('https://api.vatsim.net/v2/members/' + cid + '/history');
  const sessions = [];
  const seen = new Set();
  let total = null;
  do {
    address.searchParams.set('limit', String(PAGE));
    address.searchParams.set('offset', String(sessions.length));
    const result = await fetch(address, { signal: AbortSignal.timeout(15_000) });
    if (!result.ok) throw new Error('VATSIM history HTTP ' + result.status);
    const { count, items } = await result.json();
    if (!Number.isSafeInteger(count) || count < 0 || count > MOST || (total ?? count) !== count)
      throw new Error('VATSIM history changed or has an invalid shape. Retry the refresh.');
    total = count;
    if (!Array.isArray(items) || items.length !== Math.min(PAGE, total - sessions.length))
      throw new Error('VATSIM returned incomplete pilot history');
    for (const { id, vatsim_id: owner, start, end } of items) {
      if (!Number.isSafeInteger(id) || seen.has(id) || String(owner) !== String(cid))
        throw new Error('VATSIM returned a duplicate or mismatched pilot session');
      seen.add(id);
      // The connection of this moment has no end yet and is counted after it.
      sessions.push({ start, end: end ?? start });
    }
  } while (sessions.length < total);
  return {
    pilotMinutes: recordedPilotMinutes(sessions),
    sessions: sessions.length,
    observedAt: new Date(now).toISOString(),
  };
}
