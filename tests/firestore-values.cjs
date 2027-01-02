const assert = require('node:assert/strict');

// TCS-STAFF-04 and 05: what the service really sends to Firestore (DA-FR-283, 291).
(async () => {
  const { firestore } = await import('../booking-service/firestore.js');
  const { saveRates } = await import('../booking-service/economy.js');
  const { decideRequest, openRequests } = await import('../booking-service/staff.js');
  const sent = [];
  const queries = [];
  let documents = {};
  const base = 'projects/p/databases/(default)/documents/';
  const answer = (path, body) => {
    if (path.endsWith(':beginTransaction')) return { transaction: 't' };
    if (path.endsWith(':batchGet'))
      return body.documents.map((name) =>
        documents[name] ? { found: { name, fields: documents[name] } } : { missing: name },
      );
    if (path.endsWith(':runQuery')) {
      queries.push({ path, query: body.structuredQuery });
      return Object.entries(documents).map(([name, fields]) => ({ document: { name, fields } }));
    }
    if (path.endsWith(':commit')) sent.push(...body.writes);
    return {};
  };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, { body } = {}) =>
    Response.json(answer(new URL(url).pathname, body && JSON.parse(body)));
  try {
    const store = firestore({ project: 'p', token: 't' });
    const input = { load: '83', litres: '2,5', fuelPrice: '0.7', seatHour: '25', airport: '25' };
    await saveRates(store, 'owner', input, 1);
    const { fields } = sent[0].update.fields.rates.mapValue;
    assert.deepEqual(
      [fields.fuelPrice, fields.load],
      [{ doubleValue: 0.7 }, { integerValue: '83' }],
    );
    documents = { [base + 'virtualEconomy/current']: sent[0].update.fields };
    assert.equal((await store.getAll(['virtualEconomy/current']))[0].rates.fuelPrice, 0.7);

    // An aircraft of the fleet that is not in a flight has an empty value in its document.
    sent.length = 0;
    documents = {};
    const { saveAircraft } = await import('../booking-service/fleet.js');
    const aircraft = { registration: 'EI-DKO', aircraft: 'A321', location: 'LIRN', simulator: '' };
    await saveAircraft(store, 'owner', aircraft, 1);
    assert.deepEqual(sent[0].update.fields.open, { nullValue: null });
    documents = { [base + 'fleet/current']: sent[0].update.fields };
    assert.equal((await store.getAll(['fleet/current']))[0].open, null);

    sent.length = 0;
    const createdAt = { timestampValue: '2027-01-08T09:00:00Z' };
    documents = { [base + 'flightRequests/r1']: { status: { stringValue: 'new' }, createdAt } };
    await decideRequest(store, 'marco', { id: 'r1', status: 'review' }, 1);
    assert.deepEqual(sent[0], {
      update: { name: base + 'flightRequests/r1', fields: { status: { stringValue: 'review' } } },
      ...{ updateMask: { fieldPaths: ['status'] }, currentDocument: { exists: true } },
      updateTransforms: [{ fieldPath: 'statusChangedAt', setToServerValue: 'REQUEST_TIME' }],
    });
    assert.equal((await openRequests(store)).requests[0].createdAt, '2027-01-08T09:00:00Z');
    assert.equal(queries[0].query.limit, 200);

    documents = {
      [base + 'reservationUsers/u/tickets/receipt']: { id: { stringValue: 'flight' } },
    };
    const tickets = await store.findDocuments('reservationUsers/u/tickets', 'id', ['flight']);
    assert.deepEqual(tickets, [{ id: 'flight' }]);
    assert.deepEqual(queries.at(-1), {
      path: '/v1/' + base + 'reservationUsers/u:runQuery',
      query: {
        from: [{ collectionId: 'tickets' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'id' },
            op: 'IN',
            value: { arrayValue: { values: [{ stringValue: 'flight' }] } },
          },
        },
      },
    });
  } finally {
    globalThis.fetch = real;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
