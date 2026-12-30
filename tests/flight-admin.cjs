const assert = require('node:assert/strict');

(async () => {
  const { createFlightAdmin } = await import('../flight-admin.js');
  global.document = { documentElement: { lang: 'en' } };
  const admin = { uid: 'test-owner' };
  const serverTime = { serverTimestamp: true };
  const flightId = 'test-flight';
  const currentPath = 'liveFlight/current';
  const historyPath = `flightHistory/${flightId}`;
  const gatesPath = `liveFlightGates/${flightId}`;

  async function submit(overrides = {}, archiveExists = true, actualGate = 'B6', next = null) {
    const nodes = new Map();
    const subscriptions = new Map();
    const writes = [];
    const plannedWrites = [];
    const flight = {
      id: flightId,
      callsign: 'TEST01',
      departure: 'UUEE',
      arrival: 'LIRF',
      phase: 'taxiIn',
      status: 'active',
      arrivalStationary: true,
      telemetryTime: Date.now() - 1000,
      blockOnAt: 0,
      ...overrides,
    };
    const shell = {
      querySelector(id) {
        if (!nodes.has(id)) {
          nodes.set(id, {
            value: '',
            dataset: {},
            addEventListener(name, callback) {
              this[name] = callback;
            },
            reset() {},
          });
        }
        return nodes.get(id);
      },
    };
    const snapshot = (data) => ({ data: () => data, exists: () => data != null });
    const firestore = {
      doc: (_, ...parts) => parts.join('/'),
      onSnapshot(path, callback) {
        subscriptions.set(path, callback);
        return () => subscriptions.delete(path);
      },
      serverTimestamp: () => serverTime,
      async runTransaction(_, callback) {
        const staged = [];
        await callback({
          async get(path) {
            if (path === currentPath) return snapshot(flight);
            if (path === historyPath) return snapshot(archiveExists ? flight : null);
            if (path === gatesPath) return snapshot(null);
            throw new Error('Unexpected read');
          },
          update(path, data) {
            staged.push({ kind: 'update', path, data });
          },
          set(path, data) {
            staged.push({ kind: 'set', path, data });
          },
        });
        writes.push(...staged);
      },
    };
    const signIn = createFlightAdmin(
      shell,
      {},
      firestore,
      (user) => user === admin,
      async (input) => plannedWrites.push(input),
    );
    signIn(admin);
    subscriptions.get(currentPath)(snapshot(flight));
    if (next) signIn.setFlights([next]);
    subscriptions.get(next ? 'liveFlightGates/' + next.id : gatesPath)(snapshot(null));
    if (next) nodes.get('#flight-departure-gate').value = 'a12';
    nodes.get('#flight-actual-gate').value = actualGate;
    await nodes.get('#flight-gate-form').submit({ preventDefault() {} });
    return {
      writes,
      flight,
      plannedWrites,
      target: nodes.get('#flight-admin-target').textContent,
      actualDisabled: nodes.get('#flight-actual-gate').disabled,
      status: nodes.get('#flight-admin-status').textContent,
    };
  }

  const valid = await submit();
  assert.equal(valid.status, 'Gate assignments saved');
  const completion = {
    phase: 'parked',
    status: 'completed',
    blockOnAt: valid.flight.telemetryTime,
    updatedAt: serverTime,
  };
  assert.deepEqual(
    valid.writes.filter((write) => write.kind === 'update'),
    [currentPath, historyPath].map((path) => ({ kind: 'update', path, data: completion })),
  );
  const assignment = valid.writes.find((write) => write.path === gatesPath);
  assert.equal(assignment.data.actualArrivalGate, 'B6');
  const audit = valid.writes.find((write) => write.path.startsWith(`${gatesPath}/audit/`));
  assert.equal(audit.data.actor, admin.uid);
  assert.deepEqual(audit.data.next, assignment.data);

  for (const invalid of [
    await submit({ telemetryTime: Date.now() - 21_000 }),
    await submit({ telemetryTime: undefined }),
    await submit({}, false),
  ]) {
    assert.equal(invalid.status, 'Could not save gate assignments');
    assert.deepEqual(invalid.writes, []);
  }

  const noActual = await submit({}, true, '');
  assert.equal(noActual.status, 'Gate assignments saved');
  assert.equal(
    noActual.writes.some((write) => write.kind === 'update'),
    false,
  );
  const next = {
    id: 'next',
    status: 'published',
    departure: 'LIRF',
    arrival: 'EGLL',
    departsAt: Date.now() + 3600000,
  };
  const upcoming = await submit({ status: 'closed' }, true, '', next);
  assert.equal(upcoming.target, 'LIRF → EGLL');
  assert.equal(upcoming.actualDisabled, true);
  assert.equal(upcoming.status, 'Gate assignments saved');
  assert.deepEqual(upcoming.writes, []);
  assert.deepEqual(upcoming.plannedWrites, [
    {
      id: 'next',
      departure: 'LIRF',
      arrival: 'EGLL',
      departureGate: 'A12',
      plannedArrivalGate: '',
    },
  ]);
  console.log(
    'PASS: manual arrival handler timing, atomic records, gate audit and invalid evidence',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
