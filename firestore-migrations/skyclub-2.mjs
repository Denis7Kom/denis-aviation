import { firestore } from '../booking-service/firestore.js';
import { migrateWallet, openingWallet, walletPath } from '../booking-service/skyclub-wallet.js';

const host = process.env.FIRESTORE_EMULATOR_HOST ?? '';
if (!/^(?:127\.0\.0\.1|localhost):[0-9]{1,5}$/.test(host))
  throw new Error('Set FIRESTORE_EMULATOR_HOST to the local emulator host and port');
if (process.argv.slice(2).some((arg) => arg !== '--apply')) throw new Error('Unsupported option');

const apply = process.argv.includes('--apply');
const store = firestore({
  project: 'demo-denis-aviation-rules',
  token: 'owner',
  endpoint: 'http://' + host,
});
const totals = { candidates: 0, migrated: 0, existing: 0, openingSm: 0, openingXp: 0 };
for (const { id } of await store.listDocuments('reservationUsers')) {
  const account = `reservationUsers/${id}`;
  if (!(await store.get(account + '/profile/current'))) continue;
  totals.candidates++;
  if (await store.get(walletPath(id))) {
    totals.existing++;
    continue;
  }
  const wallet = openingWallet(await store.listDocuments(account + '/journeys'));
  totals.openingSm += wallet.sm;
  totals.openingXp += wallet.xp;
  if (apply && (await migrateWallet(store, id))) totals.migrated++;
}
console.log(JSON.stringify({ apply, ...totals }));
