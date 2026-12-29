import { OWNER_CID } from '../src/live-flight/state.js';

const HOURS_PATH = 'pilotHours/current';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

// Hours of the pilot on VATSIM (DA-FR-296). The network is asked once a day, on the first visit
// after it is due. The question is booked for an hour ahead before it is sent, so several copies of
// the service ask only once, and a silent network is asked again after this hour.
export async function dailyHours(store, now, history) {
  const { row, due } = await store.transaction(async (tx) => {
    const [row] = await tx.get(HOURS_PATH);
    if (row && now < row.askAt) return { result: { row, due: false }, writes: [] };
    const booked = { ...row, askAt: now + HOUR };
    const write = row ? tx.update(HOURS_PATH, booked) : tx.create(HOURS_PATH, booked);
    return { result: { row: booked, due: true }, writes: [write] };
  });
  if (!due) return row;
  const fresh = await history(OWNER_CID, now).catch(() => null);
  if (!fresh) return row;
  const next = { ...fresh, askAt: now + DAY };
  await store.transaction(async (tx) => ({ writes: [tx.update(HOURS_PATH, next)] }));
  return next;
}
