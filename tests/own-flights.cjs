const assert = require('node:assert/strict');

// TCS-OWNED-02 (DA-FR-406): the flights with an own ticket are remembered on the device only.
(async () => {
  const { rememberOwnFlights, forgetOwnFlights, ownFlights, OWN_FLIGHTS_KEY } =
    await import('../src/booking/own-flights.js');
  const memory = () => {
    const data = new Map();
    return {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, String(value)),
      removeItem: (key) => data.delete(key),
      data,
    };
  };

  const storage = memory();
  assert.deepEqual([...ownFlights(storage)], []);

  rememberOwnFlights(
    [
      { id: 'f1', seat: '12A', reference: 'secret-1' },
      { id: 'f1', seat: '12B' },
      { id: 'f2', status: 'cancelled' },
      { id: '<script>' },
      null,
    ],
    storage,
  );
  assert.deepEqual([...ownFlights(storage)], ['f1']);
  assert.equal(storage.getItem(OWN_FLIGHTS_KEY), '["f1"]', 'only the identifier is stored');

  // The next account replaces the list; sign-out empties it.
  rememberOwnFlights([{ id: 'f3' }], storage);
  assert.deepEqual([...ownFlights(storage)], ['f3']);
  forgetOwnFlights(storage);
  assert.deepEqual([...ownFlights(storage)], []);

  // A damaged value, a foreign value and a device without storage give an empty list, no error.
  storage.setItem(OWN_FLIGHTS_KEY, '{broken');
  assert.deepEqual([...ownFlights(storage)], []);
  storage.setItem(OWN_FLIGHTS_KEY, '{"a":1}');
  assert.deepEqual([...ownFlights(storage)], []);
  const broken = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('denied');
    },
    removeItem() {
      throw new Error('denied');
    },
  };
  assert.deepEqual([...ownFlights(broken)], []);
  rememberOwnFlights([{ id: 'f1' }], broken);
  forgetOwnFlights(broken);

  console.log('own-flights tests passed');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
