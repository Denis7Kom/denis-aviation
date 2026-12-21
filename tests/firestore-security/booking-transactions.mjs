import assert from 'node:assert/strict';
import { bookingApi } from '../../booking-service/worker.js';
import { firestore } from '../../booking-service/firestore.js';
import { doc, setDoc } from 'firebase/firestore';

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
    authenticate: async (token) => token,
    now: () => now,
    plan: async () => 120,
  });
  const input = {
    operation: '910b6ce9-ae5d-4c8b-97a9-dfbca428d027',
    flight: flight.id,
    family: 'B777-300',
    version: 1,
    departure: 'UUEE',
    arrival: 'LIRF',
    cabin: 'comfort',
    seat: '11A',
    nickname: 'Fixture passenger',
    email: 'fixture@example.invalid',
  };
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
  assert.equal((await call('/account/profile', uid, { nickname: 'Aviator' })).status, 200);
  const ranking = await call('/leaderboard');
  assert.deepEqual(ranking.data.passengers, [
    { nickname: 'Aviator', tier: 'Bronze', durationMs: 3600000 },
  ]);
  assert.equal((await call('/data-removal', uid, { confirm: true })).status, 200);
  assert.equal((await call('/tickets/' + receipt.reference, uid)).status, 404);
  const store = firestore({ project, token: 'owner', endpoint: 'http://' + host });
  assert.equal(await store.get('reservationContacts/' + receipt.reference), null);
  assert.equal(await store.get('reservationBookings/' + receipt.reference), null);
  assert.deepEqual(await store.listDocuments('reservationUsers/' + uid + '/ledger'), []);
  assert.equal(await store.get('publicPassengers/' + uid), null);
  assert.deepEqual(await store.get('reservationFlights/' + flight.id + '/seats/11A'), {
    seat: '11A',
  });
  console.log('PASS: real Firestore transaction race, retry, private ticket and data removal');
}
