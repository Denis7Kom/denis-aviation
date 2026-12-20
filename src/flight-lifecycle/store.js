export const FIRESTORE_PROJECT = 'denis-komarov---aviation';
const database = 'projects/' + FIRESTORE_PROJECT + '/databases/(default)';
const documents = 'https://firestore.googleapis.com/v1/' + database + '/documents';

function decode(fields) {
  return Object.fromEntries(
    Object.entries(fields ?? {}).map(([key, value]) => {
      if (Object.hasOwn(value, 'integerValue')) return [key, Number(value.integerValue)];
      return [key, value.stringValue ?? value.booleanValue ?? value.timestampValue ?? null];
    }),
  );
}

function encode(data) {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      typeof value === 'string'
        ? { stringValue: value }
        : typeof value === 'boolean'
          ? { booleanValue: value }
          : { integerValue: String(value) },
    ]),
  );
}

async function document(path, { token, signal } = {}) {
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  const response = await fetch(documents + '/' + path, { signal, headers, cache: 'no-store' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Firestore HTTP ' + response.status);
  const body = await response.json();
  return { data: decode(body.fields), updateTime: body.updateTime };
}

export async function readPublicFlight(signal) {
  const current = await document('liveFlight/current', { signal });
  return current?.data ?? null;
}

export async function readPublicGates(id, signal) {
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) return null;
  const gates = await document('liveFlightGates/' + id, { signal });
  return gates?.data ?? null;
}

export async function authorizeCollector(token, signal) {
  await document('flightCollector/access', { token, signal });
}

export async function readCollectorState(token, signal) {
  const current = await document('liveFlight/current', { token, signal });
  if (!current) return { current: null, history: null };
  const history = await document('flightHistory/' + current.data.id, { token, signal });
  if (!history) throw new Error('Missing private flight record');
  return { current, history };
}

function update(path, data, updateTime) {
  return {
    update: { name: database + '/documents/' + path, fields: encode(data) },
    currentDocument: updateTime ? { updateTime } : { exists: false },
    updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
  };
}

export async function publishFlight(flight, state, token, signal) {
  const { collector, updatedAt, ...projection } = flight;
  const same = state.current?.data.id === flight.id;
  const writes = [
    update(
      'flightHistory/' + flight.id,
      { ...projection, collector },
      same ? state.history.updateTime : null,
    ),
    update('liveFlight/current', projection, state.current?.updateTime),
  ];
  const response = await fetch(documents + ':commit', {
    method: 'POST',
    signal,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes }),
  });
  if (!response.ok) throw new Error('Firestore commit HTTP ' + response.status);
  const {
    writeResults: [history, current],
  } = await response.json();
  return {
    current: { data: projection, updateTime: current.updateTime },
    history: { data: flight, updateTime: history.updateTime },
  };
}
