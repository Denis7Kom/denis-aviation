import { writeFile } from 'node:fs/promises';
import { readPilotHistory } from '../src/live-flight/pilot-history.js';
import { OWNER_CID } from '../src/live-flight/state.js';

const snapshot = await readPilotHistory(OWNER_CID, Date.now());
const path = new URL('../src/live-flight/pilot-hours.json', import.meta.url);
await writeFile(path, JSON.stringify(snapshot, null, 2) + '\n');
console.log('Recorded VATSIM pilot history as of ' + snapshot.observedAt);
