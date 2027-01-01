import assert from 'node:assert/strict';
import { bookingApi } from '../../booking-service/worker.js';
import { firestore } from '../../booking-service/firestore.js';
import { retryDirtyRankings } from '../../booking-service/ranking.js';
import { readBookingRows } from '../../booking-service/prebooking.js';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { assertFails } from '@firebase/rules-unit-testing';
import { announceChanges } from '../../telegram-notifier/change-notices.js';
import d1 from '../helpers/memory-d1.cjs';

const { memoryD1 } = d1;

export async function assertBookingTransactions(environment, project, host) {
  const now = Date.now();
  const flight = {
    id: 'a0b12c34-6d78-4123-a4f6-fabc123defab',
    status: 'active',
    phase: 'pushback',
    boardingClosed: false,
    telemetryTime: now,
    callsign: 'TEST74',
    departure: 'UUEE',
    arrival: 'LIRF',
    aircraft: 'B77W',
  };
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'liveFlight', 'current'), flight);
  });
  const api = bookingApi({
    connect: async () => firestore({ project, token: 'owner', endpoint: 'http://' + host }),
    authenticate: async (token) => ({ uid: token, owner: token === 'owner' }),
    now: () => now,
    plan: async () => 120,
  });
  async function call(path, uid, data) {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: data ? 'POST' : 'GET',
        headers: { authorization: 'Bearer ' + uid, 'content-type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined,
      }),
      {},
    );
    return { status: response.status, data: await response.json() };
  }
  const available = await call('/availability', 'alice');
  assert.equal(available.status, 200);
  const { itinerary: initialItinerary } = available.data;
  assert.equal(initialItinerary.version, 6);
  const input = {
    operation: '910b6ce9-ae5d-4c8b-97a9-dfbca428d027',
    flight: flight.id,
    family: initialItinerary.family,
    version: initialItinerary.version,
    departure: 'UUEE',
    arrival: 'LIRF',
    cabin: 'comfort',
    seat: '14A',
    nickname: 'Fixture passenger',
    email: 'fixture@example.invalid',
  };
  const race = await Promise.all([
    call('/reservations', 'alice', input),
    call('/reservations', 'bob', { ...input, operation: '810b6ce9-ae5d-4c8b-97a9-dfbca428d027' }),
  ]);
  assert.deepEqual(race.map((result) => result.status).sort(), [200, 409]);
  const winner = race.findIndex((result) => result.status === 200);
  const uid = ['alice', 'bob'][winner];
  const receipt = race[winner].data;
  const submitted = winner
    ? { ...input, operation: '810b6ce9-ae5d-4c8b-97a9-dfbca428d027' }
    : input;
  assert.equal((await call('/reservations', uid, submitted)).data.reference, receipt.reference);
  assert.equal((await call('/account', uid)).data.nickname, input.nickname);
  assert.equal(
    (await call('/account/profile', uid, { nickname: 'Implicit legacy change' })).status,
    409,
  );
  assert.equal((await call('/account', uid)).data.nickname, input.nickname);
  assert.equal((await call('/tickets/' + receipt.reference, ['bob', 'alice'][winner])).status, 404);
  const completedAt = now + 3600000;
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'flightHistory', flight.id), {
      ...flight,
      status: 'completed',
      phase: 'parked',
      blockOffAt: now,
      blockOnAt: completedAt,
      telemetryTime: completedAt,
      timingReliable: true,
      arrivalStationary: true,
      autoArrivalGate: 'A10',
    });
  });
  assert.equal((await call('/account/reconcile', uid, {})).data.credits, 1);
  const account = await call('/account', uid);
  assert.equal(account.status, 200);
  assert.equal(account.data.summary.durationMs, 3600000);
  assert.equal((await call('/account/reconcile', uid, {})).data.credits, 0);
  assert.equal((await call('/account', uid)).data.summary.completedFlights, 1);
  assert.equal((await call('/account', ['bob', 'alice'][winner])).data.summary.completedFlights, 0);
  assert.equal(
    (await call('/account/profile', uid, { action: 'rename', nickname: 'Aviator' })).status,
    200,
  );
  const store = firestore({ project, token: 'owner', endpoint: 'http://' + host });
  const root = 'reservationUsers/' + uid;
  const rankingPath = 'publicPassengers/' + uid;
  assert.equal((await store.get(root)).rankingDirty, false);
  // Model an interrupted derived refresh in the isolated emulator; the indexed retry must restore
  // the existing journey without re-crediting it.
  await store.transaction(async (tx) => {
    const [owner, entry] = await tx.get(root, rankingPath);
    assert.ok(entry);
    return {
      result: null,
      writes: [tx.update(root, { ...owner, rankingDirty: true }), tx.delete(rankingPath)],
    };
  });
  assert.equal(await retryDirtyRankings(store, now), 1);
  assert.equal((await store.get(root)).rankingDirty, false);
  assert.equal((await store.get(rankingPath)).durationMs, 3600000);
  const ranking = await call('/leaderboard');
  assert.deepEqual(ranking.data.passengers, [
    { nickname: 'Aviator', tier: 'Bronze', durationMs: 3600000 },
  ]);
  assert.equal((await call('/data-removal', uid, { confirm: true })).status, 200);
  assert.equal((await call('/tickets/' + receipt.reference, uid)).status, 404);
  assert.equal(await store.get('reservationContacts/' + receipt.reference), null);
  assert.equal(await store.get('reservationBookings/' + receipt.reference), null);
  assert.deepEqual(await store.listDocuments('reservationUsers/' + uid + '/ledger'), []);
  assert.equal(await store.get('publicPassengers/' + uid), null);
  assert.deepEqual(await store.get('reservationFlights/' + flight.id + '/seats/14A'), {
    seat: '14A',
  });

  // DA-FR-192, 193, 195: a published flight with tickets changes its type and is cancelled.
  const date = new Date(now + 3 * 86400000).toISOString().slice(0, 10);
  const planned = { date, time: '14:00', departure: 'LIRN', arrival: 'EGLL', status: 'published' };
  const admin = (data) => call('/admin/schedule', 'owner', data);
  const saved = await admin({ action: 'save', ...planned, aircraft: 'A321' });
  assert.equal(saved.status, 200);
  const { id } = saved.data.flights[0];
  const { family, version } = (await call('/availability?flight=' + id)).data.itinerary;
  const passenger = (seat, cabin, nickname) => ({
    ...{ operation: crypto.randomUUID(), flight: id, family, version, seat, cabin, nickname },
    departure: 'LIRN',
    arrival: 'EGLL',
  });
  assert.equal(
    (await call('/reservations', 'carla', passenger('2A', 'business', 'C'))).status,
    200,
  );
  assert.equal(
    (await call('/reservations', 'dario', passenger('12A', 'economy', 'D'))).status,
    200,
  );
  const inside = await store.transaction(async (tx) => ({
    result: await tx.list('reservationFlights/' + id + '/seats'),
    writes: [],
  }));
  assert.deepEqual(
    inside.map((seat) => seat.id),
    ['12A', '2A'],
  );
  const change = { action: 'save', ...planned, id, aircraft: 'A320' };
  assert.equal((await admin(change)).data.error, 'confirm');
  const changed = await admin({ ...change, confirmed: 2 });
  assert.equal(changed.status, 200);
  assert.equal(changed.data.flights[0].tickets, 2);
  const [old, next] = (await call('/account', 'carla')).data.tickets.sort((a) =>
    a.status === 'cancelled' ? -1 : 1,
  );
  assert.deepEqual([old.replacedBy, next.seat, next.cabin], [next.reference, '2A', 'economy']);
  // DA-FR-197: the notifier finds both changes, one after the other, with its own queries.
  const { db, sqlite } = await memoryD1();
  for (const uid of ['carla', 'dario'])
    sqlite.prepare("INSERT INTO email_links VALUES (?, ?, 'ru', 'x')").run(uid, uid + '@x.test');
  const local = (text) =>
    text.replaceAll('projects/denis-komarov---aviation/', `projects/${project}/`);
  const emulator = (url, options) =>
    fetch(local(url).replace('https://firestore.googleapis.com', 'http://' + host), {
      ...options,
      ...(options.body ? { body: local(options.body) } : {}),
    });
  for (const [minutes, found] of [
    [2, 2],
    [7, 0],
  ])
    assert.equal(await announceChanges(db, 'owner', emulator, now + minutes * 60_000), found);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM email_delivery').get().n, 2);
  assert.equal((await call('/data-removal', 'dario', { confirm: true })).status, 200);
  const seats = await store.listDocuments('reservationFlights/' + id + '/seats');
  assert.deepEqual(
    seats.map((seat) => [seat.id, seat.reference]),
    [['2A', next.reference]],
  );
  // DA-FR-198, 199: a new time keeps the ticket; the administrator cancels one ticket.
  const later = { ...change, time: '16:00', confirmed: 1 };
  assert.equal((await admin(later)).status, 200);
  const moved = await store.get('reservationBookings/' + next.reference);
  assert.equal(moved.movedFrom, Date.parse(date + 'T14:00Z'));
  const { itinerary } = (await call('/availability?flight=' + id)).data;
  const sold = await call('/reservations', 'elena', {
    ...passenger('14C', 'economy', 'E'),
    ...{ family: itinerary.family, version: itinerary.version },
  });
  assert.equal(sold.status, 200);
  const { reference } = sold.data;
  assert.equal((await call('/admin/ticket/cancel', 'owner', { reference })).status, 200);
  assert.equal(await store.get('reservationFlights/' + id + '/seats/14C'), null);
  assert.equal((await admin({ action: 'end', id, status: 'cancelled', confirmed: 1 })).status, 200);
  assert.deepEqual(await store.listDocuments('reservationFlights/' + id + '/seats'), []);
  assert.ok(
    (await call('/account', 'carla')).data.tickets.every(({ status }) => status === 'cancelled'),
  );
  // REST IN query with document-name cursor, missing cancellation flags and more than 200 rows.
  const aliases = Array.from({ length: 31 }, (_, index) => 'indexed-test-' + index);
  const referenceAt = (index) => 'indexed-' + String(index).padStart(4, '0');
  await store.transaction(async (tx) => ({
    result: null,
    writes: Array.from({ length: 280 }, (_, index) =>
      tx.create('reservationBookings/' + referenceAt(index), {
        uid: 'synthetic-query',
        flight: aliases[index < 250 ? 0 : (index % 30) + 1],
        ...(index < 10 ? { cancelled: true } : {}),
      }),
    ),
  }));
  const indexed = await readBookingRows(store, aliases);
  assert.equal(indexed.length, 270);
  assert.deepEqual(
    indexed.map(({ id }) => id),
    Array.from({ length: 270 }, (_, i) => referenceAt(i + 10)),
  );
  await store.transaction(async (tx) => ({
    result: null,
    writes: [tx.delete('reservationBookings/' + referenceAt(215))],
  }));
  assert.deepEqual(
    (await readBookingRows(store, aliases, { after: referenceAt(215), limit: 4 })).map(
      ({ id }) => id,
    ),
    [216, 217, 218, 219].map(referenceAt),
  );
  const milesEnv = {
    SKYCLUB_V2_ACCRUAL: 'true',
    SKYCLUB_V2_UI: 'true',
    SKYCLUB_V2_REDEMPTION: 'true',
    SKYCLUB_V2_SETTLEMENT: 'true',
  };
  const milesUid = 'miles-fixture';
  const milesRoot = 'reservationUsers/' + milesUid;
  const milesFlight = { ...flight, id: '84bc91b7-4cd7-4d95-bc45-73032c0a3ce3' };
  const { settleSkyMiles } = await import('../../booking-service/skyclub-booking.js');
  const milesCall = async (path, data, uid = milesUid) => {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: data ? 'POST' : 'GET',
        headers: { authorization: 'Bearer ' + uid, 'content-type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined,
      }),
      milesEnv,
    );
    return { status: response.status, data: await response.json() };
  };
  await store.transaction(async (tx) => ({
    result: null,
    writes: [
      tx.update('liveFlight/current', milesFlight),
      tx.create(milesRoot, {}),
      tx.create(milesRoot + '/profile/current', { nickname: 'Miles fixture' }),
      tx.create(milesRoot + '/journeys/old', {
        status: 'credited',
        durationMs: 3_600_000,
        blockOnAt: now,
        departure: 'UUEE',
        arrival: 'LIRF',
      }),
      tx.create(milesRoot + '/wallet/current', {
        sm: 999,
        reservedSm: 0,
        xp: 1000,
        legacyDurationMs: 3_600_000,
      }),
    ],
  }));
  assert.equal((await milesCall('/account/skyclub-ranking', { enabled: true })).status, 200);
  const rank = await milesCall('/leaderboard?period=month&metric=xp');
  assert.equal(rank.status, 200, JSON.stringify(rank));
  assert.deepEqual(rank.data.passengers, [
    {
      nickname: 'Miles fixture',
      tier: 'Bronze',
      level: 4,
      completedFlights: 1,
      durationMs: 3_600_000,
      xp: 150,
      details: { durationMs: 3_600_000, completedFlights: 1, xp: 1000, levelXp: 100 },
    },
  ]);
  const weeklyRank = await milesCall('/leaderboard?period=week&metric=xp');
  assert.equal(weeklyRank.status, 200);
  assert.deepEqual(weeklyRank.data.passengers, rank.data.passengers);
  assert.equal((await milesCall('/account/skyclub-ranking', { enabled: false })).status, 200);
  assert.deepEqual((await milesCall('/leaderboard?period=month&metric=xp')).data.passengers, []);
  assert.equal(
    (await milesCall('/admin/settings', { skyclubDiscountPercent: 20 }, 'owner')).status,
    200,
  );
  const selection = {
    ...input,
    operation: crypto.randomUUID(),
    flight: milesFlight.id,
    nickname: 'Miles fixture',
  };
  const quote = await milesCall('/quote', selection);
  assert.equal(quote.status, 200, JSON.stringify(quote));
  assert.equal(quote.data.skyclubPrice.adminDiscountPercent, 20);
  assert.equal(quote.data.skyclubPrice.effectiveDiscountPercent, 25);
  const sale = await milesCall('/reservations', {
    ...selection,
    skyclubQuote: quote.data.skyclubQuote,
  });
  assert.equal(sale.status, 200, JSON.stringify(sale));
  assert.equal(
    (await milesCall('/admin/settings', { skyclubDiscountPercent: 0 }, 'owner')).status,
    200,
  );
  assert.equal(sale.data.skyclubPrice.adminDiscountPercent, 20);
  assert.equal(
    (await store.get(milesRoot + '/wallet/current')).reservedSm,
    quote.data.skyclubPrice.sm,
  );
  assert.equal(
    (await milesCall('/tickets/' + sale.data.reference, null, 'other-passenger')).status,
    404,
  );
  await store.transaction(async (tx) => ({
    result: null,
    writes: [
      tx.update('liveFlight/current', {
        ...milesFlight,
        phase: 'takeoff',
        airborneObservedAt: now,
      }),
    ],
  }));
  await settleSkyMiles(store, now);
  await settleSkyMiles(store, now);
  const wallet = await store.get(milesRoot + '/wallet/current');
  assert.equal(wallet.reservedSm, 0);
  assert.equal(wallet.sm, 999 - quote.data.skyclubPrice.sm);
  const manualUid = 'manual-sm-fixture';
  const manualRoot = 'reservationUsers/' + manualUid;
  const manualWallet = { sm: 300, reservedSm: 100, xp: 75, legacyDurationMs: 1800000 };
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, manualRoot + '/profile/current'), { nickname: 'Adjustment fixture' });
    await setDoc(doc(db, manualRoot + '/wallet/current'), manualWallet);
  });
  const adjustment = {
    id: manualUid,
    key: crypto.randomUUID(),
    delta: 50,
    reason: 'Emulator fixture',
    confirm: true,
  };
  const path = '/admin/skyclub-wallet';
  async function manualCall(who, data) {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: 'POST',
        headers: { authorization: 'Bearer ' + who, 'content-type': 'application/json' },
        body: JSON.stringify(data),
      }),
      { SKYCLUB_V2_ACCRUAL: 'true', SKYCLUB_MANUAL_SM: 'true' },
    );
    return { status: response.status, data: await response.json() };
  }
  assert.equal((await manualCall(manualUid, adjustment)).status, 403);
  const claims = await Promise.all([
    manualCall('owner', adjustment),
    manualCall('owner', adjustment),
  ]);
  assert.deepEqual(
    claims.map(({ status }) => status),
    [200, 200],
  );
  assert.deepEqual(claims[0].data, claims[1].data);
  assert.deepEqual(await store.get(manualRoot + '/wallet/current'), { ...manualWallet, sm: 350 });
  assert.equal((await manualCall('owner', { ...adjustment, delta: 51 })).status, 409);
  assert.equal(
    (await manualCall('owner', { ...adjustment, key: crypto.randomUUID(), delta: -251 })).status,
    409,
  );
  const event = await store.get(manualRoot + '/walletEvents/admin-sm-' + adjustment.key);
  const noticePath = 'walletNotices/' + String(event.noticeVersion).padStart(16, '0');
  assert.equal((await store.get(noticePath)).uid, manualUid);
  const direct = environment.authenticatedContext(manualUid).firestore();
  await assertFails(getDoc(doc(direct, noticePath)));
  await assertFails(setDoc(doc(direct, noticePath), { uid: manualUid, delta: 500 }));
  await store.removePassenger(manualUid);
  assert.equal(await store.get(noticePath), null);
  assert.equal(await store.get('adminLog/admin-sm-' + adjustment.key), null);
  assert.equal(await store.get(manualRoot + '/wallet/current'), null);
  console.log(
    'PASS: real Firestore owner-only manual adjustment, transaction race, private outbox and account removal',
  );
  console.log(
    'PASS: real Firestore SkyClub ranking privacy, paid reservation and idempotent settlement',
  );
  console.log('PASS: real Firestore indexed query, multi-page results and deleted cursor');
  console.log('PASS: real Firestore transaction race, retry, private ticket and data removal');
}
