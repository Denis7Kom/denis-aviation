const assert = require('node:assert/strict');
(async () => {
  const { firestore } = await import('../booking-service/firestore.js');
  const original = global.fetch;
  const calls = [];
  let ticketReads = 0;
  global.fetch = async (url, options) => {
    calls.push({ url, ...options, parsed: options.body ? JSON.parse(options.body) : null });
    if (url.includes('/tickets?') && ticketReads++ === 0)
      return Response.json({
        documents: [
          {
            name: 'projects/demo/databases/(default)/documents/reservationUsers/alice/tickets/ref',
          },
        ],
      });
    return Response.json({});
  };
  try {
    await firestore({ project: 'demo', token: 'test' }).removePassenger('alice');
    assert.equal(calls[0].method, 'PATCH');
    assert.equal(calls[0].parsed.fields.removing.booleanValue, true);
    const deleted = calls.flatMap((call) => call.parsed?.writes ?? []).map((write) => write.delete);
    assert(deleted.some((path) => path.endsWith('/tickets/ref')));
    assert(deleted.some((path) => path.endsWith('/reservationContacts/ref')));
    assert(deleted.at(-1).endsWith('/reservationUsers/alice'));
    assert(!deleted.some((path) => path.includes('/seats/')));
    console.log(
      'PASS: passenger removal marks account, deletes tickets and contacts, retains anonymous seat locks',
    );
  } finally {
    global.fetch = original;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
