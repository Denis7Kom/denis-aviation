import assert from 'node:assert/strict';
import { doc, setDoc } from 'firebase/firestore';
// Actual Firestore REST query and the exact masked batchGet response shape used by
// the reminder. The emulator does not prove a deployed collection-group index is READY.
export async function assertDailyRewardQuery(environment, projectId, emulator) {
  const base = `projects/${projectId}/databases/(default)/documents`;
  const yesterday = '2040-04-04';
  const names = Array.from(
    { length: 22 },
    (_, i) => 'reservationUsers/rw' + String(i).padStart(2, '0') + '/wallet/current',
  );
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all(
      names.map((name) =>
        setDoc(doc(db, name), { lastDailySpin: { day: yesterday, sm: 35 }, private: 'synthetic' }),
      ),
    );
    await setDoc(doc(db, 'reservationUsers/rw00'), { removing: false, private: 'synthetic' });
    await setDoc(doc(db, 'reservationUsers/rw-today/wallet/current'), {
      lastDailySpin: { day: '2040-04-05' },
    });
  });
  const rest = async (action, body) => {
    const response = await fetch('http://' + emulator + '/v1/' + base + ':' + action, {
      method: 'POST',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  const query = {
    select: { fields: [{ fieldPath: 'lastDailySpin.day' }] },
    from: [{ collectionId: 'wallet', allDescendants: true }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'lastDailySpin.day' },
        op: 'EQUAL',
        value: { stringValue: yesterday },
      },
    },
    orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
    limit: 20,
  };
  const first = (await rest('runQuery', { structuredQuery: query })).flatMap((x) =>
    x.document ? [x.document] : [],
  );
  assert.equal(first.length, 20);
  assert.deepEqual(
    first.map((x) => x.name),
    names.slice(0, 20).map((n) => base + '/' + n),
  );
  assert.deepEqual(first[0].fields, {
    lastDailySpin: { mapValue: { fields: { day: { stringValue: yesterday } } } },
  });
  const second = (
    await rest('runQuery', {
      structuredQuery: {
        ...query,
        startAt: { values: [{ referenceValue: first.at(-1).name }], before: false },
      },
    })
  ).flatMap((x) => (x.document ? [x.document] : []));
  assert.deepEqual(
    second.map((x) => x.name),
    names.slice(20).map((n) => base + '/' + n),
  );
  const values = await rest('batchGet', {
    documents: [base + '/reservationUsers/rw00', first[0].name],
    mask: { fieldPaths: ['lastDailySpin.day', 'removing'] },
  });
  assert.equal(values.length, 2);
  assert.deepEqual(
    values.find((x) => x.found.name === first[0].name).found.fields,
    first[0].fields,
  );
  assert.deepEqual(
    values.find((x) => x.found.name === base + '/reservationUsers/rw00').found.fields,
    { removing: { booleanValue: false } },
  );
  console.log(
    'PASS: daily reward exact projected collection-group pagination and masked batchGet in Firestore emulator',
  );
}
