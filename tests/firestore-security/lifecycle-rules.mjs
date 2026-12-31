import assert from 'node:assert/strict';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';

export async function assertLifecyclePolicies(admin, alice, guest) {
  let id = 'a0b12c34-6d78-4123-a4f6-fabc123defab';
  const collector = '99b12c34-6d78-4123-a4f6-fabc123defab';
  const current = (db) => doc(db, 'liveFlight', 'current');
  const history = (db) => doc(db, 'flightHistory', id);
  const gates = (db) => doc(db, 'liveFlightGates', id);
  const telemetryTime = Date.now();
  const base = {
    id,
    callsign: 'TEST72',
    logon: telemetryTime - 3000,
    departure: 'UUEE',
    arrival: 'LIRF',
    aircraft: 'B77W',
    phase: 'gate',
    status: 'active',
    boardingClosed: false,
    telemetryTime,
    autoDepartureGate: '',
    autoArrivalGate: '',
    arrivalStationary: false,
    blockOffAt: 0,
    blockOnAt: 0,
    timingReliable: true,
  };
  function publish(db, change = {}) {
    const data = { ...base, ...change, updatedAt: serverTimestamp() };
    const batch = writeBatch(db);
    batch.set(current(db), data);
    batch.set(history(db), { ...data, collector });
    return batch.commit();
  }
  await assertFails(getDoc(doc(alice, 'flightCollector', 'access')));
  assert.equal(
    (await assertSucceeds(getDoc(doc(admin, 'flightCollector', 'access')))).exists(),
    false,
  );
  await assertFails(publish(alice));
  await assertFails(setDoc(current(admin), { ...base, updatedAt: serverTimestamp() }));
  await assertSucceeds(publish(admin));
  const view = (await assertSucceeds(getDoc(current(guest)))).data();
  assert.equal(view.phase, 'gate');
  assert.equal(Object.hasOwn(view, 'collector'), false);
  await assertFails(getDoc(history(guest)));
  await assertFails(getDocs(collection(guest, 'liveFlight')));
  await assertFails(publish(admin, { phase: 'taxiOut' }));
  await assertSucceeds(publish(admin, { phase: 'taxiOut', boardingClosed: true }));
  await assertFails(publish(admin, { phase: 'gate' }));
  await assertFails(publish(admin, { phase: 'parked', status: 'completed', boardingClosed: true }));
  await assertSucceeds(
    publish(admin, { phase: 'taxiOut', status: 'uncertain', boardingClosed: true }),
  );

  const event = '77b12c34-6d78-4123-a4f6-fabc123defab';
  function assign(db, actor, change = {}) {
    const timestamp = serverTimestamp();
    const next = {
      departureAirport: 'UUEE',
      arrivalAirport: 'LIRF',
      departureGate: 'A15',
      plannedArrivalGate: 'B6',
      actualArrivalGate: '',
      revision: 1,
      event,
      updatedAt: timestamp,
      ...change,
    };
    const batch = writeBatch(db);
    batch.set(gates(db), next);
    batch.set(doc(db, 'liveFlightGates', id, 'audit', event), {
      actor,
      previous: null,
      next,
      updatedAt: timestamp,
    });
    return batch.commit();
  }
  await assertFails(assign(alice, 'alice'));
  await assertFails(assign(admin, 'admin', { actualArrivalGate: 'B6' }));
  await assertFails(assign(admin, 'other'));
  await assertSucceeds(assign(admin, 'admin'));
  assert.equal((await getDoc(gates(guest))).data().plannedArrivalGate, 'B6');
  await assertFails(getDoc(doc(guest, 'liveFlightGates', id, 'audit', event)));
  await assertFails(assign(admin, 'admin'));
  await assertFails(publish(admin, { phase: 'taxiOut', status: 'closed', boardingClosed: true }));
  const review = writeBatch(admin);
  const ended = { status: 'closed', boardingClosed: true, updatedAt: serverTimestamp() };
  review.update(current(admin), ended);
  review.update(history(admin), ended);
  review.set(doc(admin, 'flightHistory', id, 'review', 'closed'), {
    actor: 'admin',
    updatedAt: serverTimestamp(),
  });
  await assertSucceeds(review.commit());
  assert.equal((await getDoc(current(guest))).data().status, 'closed');

  id = 'a0b12c34-6d78-4123-a4f6-fabc123defac';
  base.id = id;
  base.logon++;
  base.telemetryTime = Date.now();
  await assertSucceeds(publish(admin));
  const takeoff = {
    phase: 'takeoff',
    boardingClosed: true,
    airborneObservedAt: base.telemetryTime,
  };
  await assertFails(publish(alice, takeoff));
  await assertFails(publish(admin, { ...takeoff, phase: 'taxiOut' }));
  await assertFails(publish(admin, { ...takeoff, airborneObservedAt: base.telemetryTime + 1 }));
  await assertSucceeds(publish(admin, takeoff));
  await assertFails(publish(admin, { phase: 'climb', boardingClosed: true }));
  const taxiIn = {
    phase: 'taxiIn',
    boardingClosed: true,
    arrivalStationary: true,
    airborneObservedAt: takeoff.airborneObservedAt,
  };
  for (const landingRate of [0, -184, 3001, '184', 18.4])
    await assertFails(publish(admin, { ...taxiIn, landingRate }));
  await assertFails(publish(admin, { landingRate: 184 }));
  await assertSucceeds(publish(admin, { ...taxiIn, landingRate: 184 }));
  const parked = {
    ...taxiIn,
    phase: 'parked',
    status: 'completed',
    blockOnAt: base.telemetryTime,
  };
  await assertFails(publish(admin, parked));
  await assertFails(assign(admin, 'admin', { actualArrivalGate: 'B6' }));
  const arrival = writeBatch(admin);
  const completed = { ...parked, updatedAt: serverTimestamp() };
  const confirmation = {
    departureAirport: 'UUEE',
    arrivalAirport: 'LIRF',
    departureGate: '',
    plannedArrivalGate: '',
    actualArrivalGate: 'B6',
    revision: 1,
    event,
    updatedAt: serverTimestamp(),
  };
  arrival.update(current(admin), completed);
  arrival.update(history(admin), completed);
  arrival.set(gates(admin), confirmation);
  arrival.set(doc(admin, 'liveFlightGates', id, 'audit', event), {
    actor: 'admin',
    previous: null,
    next: confirmation,
    updatedAt: serverTimestamp(),
  });
  await assertSucceeds(arrival.commit());
  assert.equal((await getDoc(current(guest))).data().status, 'completed');
  assert.equal((await getDoc(gates(guest))).data().actualArrivalGate, 'B6');

  console.log(
    'PASS: flight projection, restricted collector and history, immutable gate audit, uncertainty review',
  );
}
