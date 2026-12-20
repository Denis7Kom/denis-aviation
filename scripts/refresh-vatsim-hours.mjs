import { writeFile } from 'node:fs/promises';
import { OWNER_CID } from '../src/live-flight/state.js';
import { recordedPilotMinutes } from '../src/live-flight/pilot-time.js';

const endpoint = new URL('https://api.vatsim.net/v2/members/' + OWNER_CID + '/history');
const pageSize = 100;
const sessions = [];
const seen = new Set();
let total = null;

do {
  endpoint.searchParams.set('limit', String(pageSize));
  endpoint.searchParams.set('offset', String(sessions.length));
  const result = await fetch(endpoint, { signal: AbortSignal.timeout(15_000) });
  if (!result.ok) throw new Error('VATSIM history HTTP ' + result.status);
  const { count, items } = await result.json();
  if (
    !Number.isSafeInteger(count) ||
    count < 0 ||
    !Array.isArray(items) ||
    (total !== null && total !== count)
  ) {
    throw new Error('VATSIM history changed or has an invalid shape. Retry the refresh.');
  }
  total = count;
  if (items.length !== Math.min(pageSize, total - sessions.length)) {
    throw new Error('VATSIM returned incomplete pilot history');
  }
  for (const session of items) {
    const id = session?.id;
    if (
      !Number.isSafeInteger(id) ||
      seen.has(id) ||
      String(session.vatsim_id) !== String(OWNER_CID)
    ) {
      throw new Error('VATSIM returned a duplicate or mismatched pilot session');
    }
    seen.add(id);
    sessions.push({ start: session.start, end: session.end });
  }
} while (sessions.length < total);

const snapshot = {
  pilotMinutes: recordedPilotMinutes(sessions),
  sessions: sessions.length,
  observedAt: new Date().toISOString(),
};
const path = new URL('../src/live-flight/pilot-hours.json', import.meta.url);
await writeFile(path, JSON.stringify(snapshot, null, 2) + '\n');
console.log('Recorded VATSIM pilot history as of ' + snapshot.observedAt);
