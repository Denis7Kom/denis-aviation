import assert from 'node:assert/strict';
import { bookingApi } from '../../booking-service/worker.js';
import { firestore } from '../../booking-service/firestore.js';
import { retryDirtyRankings } from '../../booking-service/ranking.js';
import {
  publicCabinPath,
  PUBLIC_STATE,
  publicationConfig,
} from '../../booking-service/cabin-publication.js';
import { occupancyPath, withCabinOccupancy } from '../../booking-service/cabin-occupancy.js';
import { readBookingRows } from '../../booking-service/prebooking.js';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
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
  const eventEnv = {
    CABIN_OCCUPANCY_SHADOW: 'true',
    CABIN_OCCUPANCY_PUBLIC: 'true',
    CABIN_OCCUPANCY_EPOCH: crypto.randomUUID(),
  };
  async function call(path, uid, data) {
    const response = await api(
      new Request('https://booking.example' + path, {
        method: data ? 'POST' : 'GET',
        headers: { authorization: 'Bearer ' + uid, 'content-type': 'application/json' },
        body: data ? JSON.stringify(data) : undefined,
      }),
      eventEnv,
    );
    return { status: response.status, data: await response.json() };
  }
  assert.equal(
    (await call('/admin/cabin-publication', 'alice', { action: 'prepare', confirm: true })).status,
    403,
  );
  assert.equal(
    (await call('/admin/cabin-publication', 'owner', { action: 'prepare', confirm: true })).data
      .ready,
    false,
  );
  const initialRollout = (await call('/admin/cabin-publication', 'owner')).data;
  assert.equal(initialRollout.prepared, true);
  assert.deepEqual(initialRollout.flights, []);
  assert.equal(
    (await call('/admin/cabin-publication', 'owner', { action: 'enable', confirm: true })).status,
    400,
  );
  assert.deepEqual(
    (
      await call('/admin/cabin-publication', 'owner', {
        action: 'enable',
        confirm: true,
        flights: [],
        expectedRevision: initialRollout.revision,
      })
    ).data,
    { ready: true, verified: true, checked: 0 },
  );

  const available = await call('/availability', 'alice');
  assert.equal(available.data.events, undefined, 'live sale deliberately not negotiated');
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
  const shadowStore = firestore({ project, token: 'owner', endpoint: 'http://' + host });
  const shadow = await shadowStore.get(occupancyPath(flight.id));
  assert.deepEqual(shadow.occupied, ['14A']);
  assert.equal(shadow.ready, true);
  assert.doesNotMatch(JSON.stringify(shadow), /Fixture passenger|fixture@example|reference|uid/);
  const submitted = winner
    ? { ...input, operation: '810b6ce9-ae5d-4c8b-97a9-dfbca428d027' }
    : input;
  assert.equal((await call('/reservations', uid, submitted)).data.reference, receipt.reference);
  assert.deepEqual(await shadowStore.get(occupancyPath(flight.id)), shadow);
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
  assert.equal(
    (await call('/admin/cabin-publication', 'owner', { action: 'revoke', confirm: true })).data
      .ready,
    false,
  );
  const beforeEnable = (await call('/admin/cabin-publication', 'owner')).data;
  assert.ok(beforeEnable.flights.some((f) => f.id === id));
  await store.transaction(async (tx) => ({
    result: null,
    writes: [tx.patch(publicCabinPath(id), { occupied: ['12A'] })],
  }));
  assert.deepEqual(
    (
      await call('/admin/cabin-publication', 'owner', {
        action: 'enable',
        confirm: true,
        flights: [id],
        expectedRevision: beforeEnable.revision,
      })
    ).data,
    { ready: false, verified: false, failed: [id] },
  );
  assert.equal(
    (
      await call('/admin/cabin-publication', 'owner', {
        action: 'backfill',
        confirm: true,
        flight: id,
      })
    ).data.ready,
    true,
  );
  assert.deepEqual(
    (
      await call('/admin/cabin-publication', 'owner', {
        action: 'enable',
        confirm: true,
        flights: [id],
        expectedRevision: beforeEnable.revision,
      })
    ).data,
    { ready: true, verified: true, checked: 1 },
  );
  const legacy = await call('/availability?flight=' + id);
  assert.equal(legacy.data.events, undefined);
  const empty = await call('/availability?flight=' + id + '&events=1');
  assert.equal(empty.data.events.mode, 'scheduled');
  assert.equal((await call('/availability?flight=' + id)).data.events, undefined);
  const publicDoc = doc(environment.unauthenticatedContext().firestore(), publicCabinPath(id));
  assert.deepEqual((await getDoc(publicDoc)).data().occupied, []);
  let unsubscribe = () => {};
  let deadline;
  const publicEvent = new Promise((resolve, reject) => {
    deadline = setTimeout(() => reject(new Error('Public occupancy event deadline')), 30000);
    unsubscribe = onSnapshot(
      publicDoc,
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.metadata.fromCache && snap.data()?.occupied?.join(',') === '12A,2A')
          resolve(snap.data());
      },
      reject,
    );
  });
  // Prevent a rejected listener from becoming unhandled before the HTTP calls finish.
  publicEvent.catch(() => {});
  const { family, version } = empty.data.itinerary;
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
  try {
    assert.deepEqual((await publicEvent).occupied, ['12A', '2A']);
  } finally {
    clearTimeout(deadline);
    unsubscribe();
  }
  const inside = await store.transaction(async (tx) => ({
    result: await tx.list('reservationFlights/' + id + '/seats'),
    writes: [],
  }));
  assert.deepEqual(
    inside.map((seat) => seat.id),
    ['12A', '2A'],
  );
  assert.deepEqual((await store.get(occupancyPath(id))).occupied, ['12A', '2A']);
  const published = (await getDoc(publicDoc)).data();
  assert.deepEqual(published.occupied, ['12A', '2A']);
  assert.doesNotMatch(JSON.stringify(published), /carla|dario|reference|name|uid/i);
  const change = { action: 'save', ...planned, id, aircraft: 'A320' };
  assert.equal((await admin(change)).data.error, 'confirm');
  const changed = await admin({ ...change, confirmed: 2 });
  assert.equal(changed.status, 200);
  assert.equal(changed.data.flights[0].tickets, 2);
  const projection = await store.get(occupancyPath(id));
  assert.equal(projection.aircraft, 'A320');
  assert.equal((await getDoc(publicDoc)).data().aircraft, 'A320');
  assert.deepEqual(
    projection.occupied,
    (await store.listDocuments('reservationFlights/' + id + '/seats')).map(({ id }) => id).sort(),
  );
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
  const beforeErasure = await store.get(PUBLIC_STATE);
  assert.equal((await call('/data-removal', 'dario', { confirm: true })).status, 200);
  assert.equal((await store.get(PUBLIC_STATE)).ready, true);
  assert.notEqual((await store.get(PUBLIC_STATE)).revision, beforeErasure.revision);
  assert.equal(await store.get(publicCabinPath(id)), null);
  await assertFails(getDoc(publicDoc));
  assert.equal(
    await store.get(occupancyPath(id)),
    null,
    'raw erasure atomically invalidates upcoming projection',
  );
  assert.equal(
    (await call('/admin/cabin-occupancy/backfill', 'carla', { flight: id })).status,
    403,
  );
  assert.deepEqual((await call('/admin/cabin-occupancy/backfill', 'owner', { flight: id })).data, {
    ready: true,
    count: 1,
    parity: false,
  });
  assert.equal(
    (
      await call('/admin/cabin-publication', 'owner', {
        action: 'backfill',
        flight: id,
        confirm: true,
      })
    ).data.ready,
    true,
  );
  assert.deepEqual((await getDoc(publicDoc)).data().occupied, ['2A']);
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
  assert.deepEqual((await store.get(occupancyPath(id))).occupied, ['2A']);
  assert.equal((await admin({ action: 'end', id, status: 'cancelled', confirmed: 1 })).status, 200);
  assert.deepEqual(await store.listDocuments('reservationFlights/' + id + '/seats'), []);
  assert.deepEqual((await store.get(occupancyPath(id))).occupied, []);
  assert.equal(await store.get(publicCabinPath(id)), null);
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
    ...eventEnv,
    SKYCLUB_V2_ACCRUAL: 'true',
    SKYCLUB_V2_UI: 'true',
    SKYCLUB_V2_REDEMPTION: 'true',
    SKYCLUB_V2_SETTLEMENT: 'true',
    SKYCLUB_WALLET_HISTORY: 'true',
    SKYCLUB_WALLET_HISTORY_EPOCH: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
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
      tx.create(milesRoot + '/walletEvents/opening', { action: 'opening', sm: 999, xp: 1000 }),
      ...Array.from({ length: 17 }, (_, i) =>
        tx.create(milesRoot + '/walletEvents/zero-' + i, {
          action: 'captured',
          sm: -10,
          reservedSm: -10,
          at: now - 1000 + i,
        }),
      ),
      tx.create(milesRoot + '/walletEvents/old-reward', {
        action: 'reward',
        sm: 10,
        at: now - 2000,
      }),
      tx.create(milesRoot + '/walletEvents/adjust', {
        action: 'admin-adjustment',
        sm: 20,
        at: now - 100,
        reason: 'private fixture reason',
      }),
    ],
  }));
  const seeded = await milesCall('/account/reconcile?include=account', {});
  assert.equal(seeded.status, 200, JSON.stringify(seeded));
  assert.deepEqual(seeded.data.account.smHistory, {
    partial: true,
    entries: [{ at: now - 100, category: 'recalculation', delta: 20 }],
  });
  assert.equal((await milesCall('/account', null, 'other-passenger')).data.smHistory, null);
  const seedBefore = (await store.get(milesRoot + '/wallet/current')).history;
  await milesCall('/account/reconcile?include=account', {});
  assert.deepEqual((await store.get(milesRoot + '/wallet/current')).history, seedBefore);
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
  const beforeDiscount = await store.get(PUBLIC_STATE);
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
  assert.notEqual((await store.get(PUBLIC_STATE)).revision, beforeDiscount.revision);
  assert.equal(
    (await store.get(milesRoot + '/wallet/current')).reservedSm,
    quote.data.skyclubPrice.sm,
  );
  assert.equal(
    (await milesCall('/tickets/' + sale.data.reference, null, 'other-passenger')).status,
    404,
  );
  const seatQuote = await milesCall('/account/ticket/seat', {
    action: 'quote',
    reference: sale.data.reference,
    seat: '14K',
  });
  assert.equal(seatQuote.status, 200, JSON.stringify(seatQuote));
  const moveSeat = {
    action: 'change',
    reference: sale.data.reference,
    seat: '14K',
    operation: crypto.randomUUID(),
    skyclubQuote: seatQuote.data.skyclubQuote,
  };
  assert.equal((await milesCall('/account/ticket/seat', moveSeat)).status, 200);
  assert.deepEqual((await store.get(occupancyPath(milesFlight.id))).occupied, ['14K']);
  const movedProjection = await store.get(occupancyPath(milesFlight.id));
  assert.equal((await milesCall('/account/ticket/seat', moveSeat)).status, 200);
  assert.deepEqual(await store.get(occupancyPath(milesFlight.id)), movedProjection);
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
  const history = (await milesCall('/account')).data.smHistory;
  assert.deepEqual(
    history.entries.map(({ category, delta }) => [category, delta]),
    [
      ['booking', -quote.data.skyclubPrice.sm],
      ['recalculation', 20],
    ],
  );
  assert.equal(history.partial, true);
  assert.doesNotMatch(JSON.stringify(history), /private fixture|walletEvents|adjust/);
  // Pinned emulator: actual API starts both bounded generation jobs. Seed the 49
  // legacy tickets in one synthetic transaction; the paid ticket is a real test reservation.
  const largeDate = new Date(now + 5 * 86400000).toISOString().slice(0, 10);
  const largeSchedule = { ...planned, date: largeDate, aircraft: 'A321' };
  const created = await admin({ action: 'save', ...largeSchedule });
  assert.equal(created.status, 200);
  const largeId = created.data.flights.find(
    ({ departsAt }) => departsAt === Date.parse(largeDate + 'T14:00Z'),
  ).id;
  const { itinerary: largeItinerary } = (await call('/availability?flight=' + largeId)).data;
  const largeUid = 'large-paid-fixture';
  await store.transaction(async (tx) => ({
    result: null,
    writes: [
      tx.create('reservationUsers/' + largeUid + '/wallet/current', {
        sm: 999,
        reservedSm: 0,
        xp: 1000,
        legacyDurationMs: 0,
      }),
    ],
  }));
  const largeInput = {
    ...largeItinerary,
    flight: largeId,
    operation: crypto.randomUUID(),
    seat: '2A',
    cabin: 'business',
    nickname: 'Large paid fixture',
  };
  const largeQuote = await milesCall('/quote', largeInput, largeUid);
  assert.equal(largeQuote.status, 200, JSON.stringify(largeQuote));
  const largeSale = await milesCall(
    '/reservations',
    { ...largeInput, skyclubQuote: largeQuote.data.skyclubQuote },
    largeUid,
  );
  assert.equal(largeSale.status, 200, JSON.stringify(largeSale));
  const { resolveCabinLayout } = await import('../../src/data/cabin-layouts.js');
  const { settleCabinChanges, seatCollection } =
    await import('../../booking-service/prebooking.js');
  const legacySeats = resolveCabinLayout('A321')
    .sections.flatMap(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()))
    .filter(({ id }) => id !== '2A')
    .slice(0, 49);
  await store.transaction(async (tx) => ({
    result: null,
    writes: legacySeats.flatMap((seat, index) => {
      const uid = 'large-legacy-' + index,
        reference = crypto.randomUUID();
      const ticket = {
        ...largeItinerary,
        seat: seat.id,
        cabin: seat.cabin,
        attributes: seat.attributes,
        reference,
        passenger: 'Synthetic',
        confirmedAt: now + index + 1,
      };
      return [
        tx.create('reservationUsers/' + uid + '/tickets/' + reference, ticket),
        tx.create('reservationUsers/' + uid + '/flights/' + largeId, { reference }),
        tx.create('reservationBookings/' + reference, { uid, flight: largeId }),
        tx.create(seatCollection(largeId) + '/' + seat.id, {
          seat: seat.id,
          uid,
          reference,
          name: 'Synthetic',
        }),
      ];
    }),
  }));
  assert.deepEqual(
    (await call('/admin/cabin-occupancy/backfill', 'owner', { flight: largeId })).data,
    { ready: true, count: 50, parity: false },
  );
  assert.equal(
    (
      await admin({
        action: 'save',
        ...largeSchedule,
        id: largeId,
        aircraft: 'B738',
        confirmed: 50,
      })
    ).status,
    200,
  );
  assert.equal((await store.get(occupancyPath(largeId))).ready, false);
  const shadowWriter = withCabinOccupancy(store, true, publicationConfig(eventEnv));
  assert.equal((await store.get(publicCabinPath(largeId))).ready, false);
  for (let i = 0; i < 5; i++) await settleCabinChanges(shadowWriter, now, 12);
  const newBound = await store.get('reservationFlights/' + largeId);
  const largeProjection = await store.get(occupancyPath(largeId));
  assert.equal(largeProjection.ready, true);
  assert.equal(largeProjection.generation, newBound.seatGeneration);
  assert.deepEqual(
    largeProjection.occupied,
    (await store.listDocuments(seatCollection(largeId, newBound.seatGeneration)))
      .map(({ id }) => id)
      .sort(),
  );
  assert.equal(largeProjection.occupied.length, 50);
  const publishedLarge = await store.get(publicCabinPath(largeId));
  assert.equal(publishedLarge.ready, true);
  assert.deepEqual(publishedLarge.occupied, largeProjection.occupied);
  assert.equal(
    (await admin({ action: 'end', id: largeId, status: 'cancelled', confirmed: 50 })).status,
    200,
  );
  assert.equal((await store.get(occupancyPath(largeId))).ready, false);
  for (let i = 0; i < 5; i++) await settleCabinChanges(shadowWriter, now, 12);
  assert.equal((await store.get(occupancyPath(largeId))).ready, true);
  assert.deepEqual((await store.get(occupancyPath(largeId))).occupied, []);
  assert.equal(await store.get(publicCabinPath(largeId)), null);
  assert.equal((await store.get('reservationUsers/' + largeUid + '/wallet/current')).reservedSm, 0);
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
  // Real REST query order, explicit document-name cursor and privacy mask.
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (let i = 0; i < 12; i++)
      await setDoc(
        doc(db, manualRoot + '/walletEvents/history-fixture-' + String(i).padStart(2, '0')),
        {
          action: 'admin-adjustment',
          sm: i + 1,
          at: event.at - 1,
          reason: 'Private fixture',
        },
      );
  });
  const historyGet = async (who, cursor = '') =>
    api(
      new Request(
        'https://booking.example' +
          path +
          '?id=' +
          manualUid +
          '&history=1' +
          (cursor ? '&cursor=' + cursor : ''),
        {
          headers: { authorization: 'Bearer ' + who },
        },
      ),
      { SKYCLUB_V2_ACCRUAL: 'true', SKYCLUB_MANUAL_SM: 'true' },
    );
  assert.equal((await historyGet(manualUid)).status, 403);
  const firstPage = await (await historyGet('owner')).json();
  assert.equal(firstPage.history.entries.length, 10);
  assert.equal(firstPage.history.entries[0].delta, 50);
  assert(firstPage.history.nextCursor);
  const secondPage = (await (await historyGet('owner', firstPage.history.nextCursor)).json())
    .history;
  assert.equal(secondPage.entries.length, 3);
  assert.equal(secondPage.nextCursor, null);
  assert.equal(
    new Set([...firstPage.history.entries, ...secondPage.entries].map(({ delta }) => delta)).size,
    13,
  );
  assert.equal(JSON.stringify(firstPage.history.entries).includes('Private fixture'), false);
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
