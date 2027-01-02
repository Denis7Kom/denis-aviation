const assert = require('node:assert/strict');

// The documents of the booking service in memory, with the rules of Firestore: `create` needs a
// free path, `update` and `delete` need a document, one commit writes a path once, and a commit
// whose documents were changed by another one after the read runs again.
exports.memoryStore = (documents = {}) => {
  const rows = new Map(Object.entries(documents));
  const read = (path) => structuredClone(rows.get(path) ?? null);
  const list = (path) =>
    [...rows]
      .filter(([key]) => key.startsWith(path + '/') && !key.slice(path.length + 1).includes('/'))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, value]) => ({ id: key.slice(path.length + 1), ...structuredClone(value) }));
  const store = {
    rows,
    reads: 0,
    beforeCommit: null,
    async get(path) {
      store.reads++;
      return read(path);
    },
    getAll: async (paths) => paths.map(read),
    listDocuments: async (path) => list(path),
    findDocuments: async (path, field, values, { after = '', limit = 200 } = {}) =>
      list(path)
        .filter((row) => values.includes(row[field]) && row.id > after)
        .slice(0, limit),
    async transaction(run) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const seen = new Map();
        const look = (key, value) => {
          seen.set(key, JSON.stringify(value()));
          return value();
        };
        const { result, writes } = await run({
          get: async (...paths) => paths.map((path) => look(path, () => read(path))),
          list: async (path) => look(path + '/*', () => list(path)),
          recentWalletEvents: async (uid) => {
            const path = 'reservationUsers/' + uid + '/walletEvents';
            return look(path + '/*', () => list(path))
              .filter(({ at }) => Number.isSafeInteger(at))
              .sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
              .slice(0, 16);
          },
          walletMovementPage: async (uid, cursor) => {
            const path = 'reservationUsers/' + uid + '/walletEvents';
            return look(path + '/*', () => list(path))
              .filter(
                ({ at, id }) =>
                  Number.isSafeInteger(at) &&
                  (!cursor || at < cursor.at || (at === cursor.at && id < cursor.id)),
              )
              .sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
              .slice(0, 21)
              .map(({ id, at, action, sm, reservedSm }) => ({ id, at, action, sm, reservedSm }));
          },
          create: (path, data) => ({ path, data, exists: false }),
          update: (path, data) => ({ path, data, exists: true }),
          patch: (path, data) => ({ path, data: { ...read(path), ...data }, exists: true }),
          withServerTime: (write, field) => ({
            ...write,
            serverTimes: [...(write.serverTimes || []), field],
          }),
          delete: (path) => ({ path, exists: true }),
        });
        await store.beforeCommit?.(writes);
        const now = (key) => (key.endsWith('/*') ? list(key.slice(0, -2)) : read(key));
        if ([...seen].some(([key, value]) => JSON.stringify(now(key)) !== value)) continue;
        assert.equal(new Set(writes.map(({ path }) => path)).size, writes.length, 'one write each');
        for (const { path, exists } of writes) assert.equal(rows.has(path), exists, path);
        const commitTime = new Date().toISOString();
        for (const { path, data, serverTimes } of writes)
          if (data)
            rows.set(
              path,
              structuredClone({
                ...data,
                ...Object.fromEntries((serverTimes || []).map((field) => [field, commitTime])),
              }),
            );
          else rows.delete(path);
        return result;
      }
      throw new Error('ABORTED');
    },
  };
  return store;
};
