const assert = require('node:assert/strict');

async function main() {
  const { withReadMetrics, measureQuery, measureDocument, documentCategory, recordShadowOutcome } =
    await import('../telegram-notifier/read-metrics.js');
  const logs = [];
  let networkCalls = 0;
  const fetcher = async () => {
    networkCalls++;
    return Response.json([{ document: { name: 'private-document' } }]);
  };
  const emit = (line) => logs.push(JSON.parse(line));
  // These lanes run concurrently; the collector belongs to the forwarding fetcher, not global state.
  await Promise.all([
    withReadMetrics(
      'owner_requests',
      async (tracked) => {
        for (let count = 0; count < 2; count++)
          await measureQuery(tracked, 'owner_requests', async () => (await tracked()).json());
        await measureQuery(tracked, 'owner_requests', async () => [{ readTime: 'time' }]);
      },
      fetcher,
      emit,
    ),
    withReadMetrics(
      'notification_scan',
      async (tracked) => {
        const path = 'reservationUsers/private-user/tickets/private-ref';
        assert.equal(documentCategory(path), 'passenger_ticket');
        await measureDocument(tracked, documentCategory(path), async () => ({ private: true }));
        await measureDocument(tracked, 'passenger_ticket', async () => null);
        const failure = new Error('private-error');
        await assert.rejects(
          measureQuery(tracked, 'bookings', async () => {
            throw failure;
          }),
          (error) => error === failure,
        );
        await measureQuery(tracked, 'bookings', async () => []);
      },
      fetcher,
      emit,
    ),
  ]);
  assert.equal(networkCalls, 2, 'the tracker does not fetch independently');
  const owner = logs.find(({ lane }) => lane === 'owner_requests');
  const scan = logs.find(({ lane }) => lane === 'notification_scan');
  assert.deepEqual(owner.total, {
    attempts: 3,
    returnedDocuments: 2,
    emptyQueries: 1,
    missingDocuments: 0,
    failed: 0,
    minimumSuccessfulReadEstimate: 3,
  });
  assert.deepEqual(scan.total, {
    attempts: 4,
    returnedDocuments: 1,
    emptyQueries: 1,
    missingDocuments: 1,
    failed: 1,
    minimumSuccessfulReadEstimate: 2,
  });
  assert.deepEqual(Object.keys(owner.byCategory), ['owner_requests']);
  assert.deepEqual(Object.keys(scan.byCategory), ['passenger_ticket', 'bookings']);
  assert.doesNotMatch(JSON.stringify(logs), /private-|readTime|private/);
  const failure = new Error('original failure');
  await assert.rejects(
    withReadMetrics(
      'notification_scan',
      async () => {
        throw failure;
      },
      fetcher,
      emit,
    ),
    (error) => error === failure,
  );
  assert.equal(logs.at(-1).status, 'failed');
  assert.equal(logs.at(-1).total.attempts, 0);
  assert.equal(
    await withReadMetrics(
      'notification_scan',
      async () => true,
      fetcher,
      () => {
        throw failure;
      },
    ),
    true,
    'logging cannot break successful delivery',
  );
  // The recorder is lane-specific and permits only bounded types/static outcome names.
  const untrusted = {
    outcome: 'private-error',
    batchOutcome: 'private-batch',
    queried: 'private-query',
    validated: 'private-valid',
    committed: -1,
    inserted: 2,
    replayed: 0,
    receiptMetadataUnknown: 1,
    cursorAdvanced: 'private-cursor',
    malformed: true,
    releaseFailed: true,
    requestId: 'private-ID',
    timestamp: 'private-time',
    body: 'private-body',
  };
  await withReadMetrics(
    'notification_scan',
    async (tracked) => recordShadowOutcome(tracked, untrusted),
    fetcher,
    emit,
  );
  assert.equal(logs.at(-1).shadow, undefined);
  await withReadMetrics(
    'request_event_shadow',
    async (tracked) => {
      await measureQuery(tracked, 'request_events', async () => [
        { document: { name: 'private-name' } },
      ]);
      recordShadowOutcome(tracked, untrusted);
    },
    fetcher,
    emit,
  );
  assert.deepEqual(logs.at(-1).shadow, {
    outcome: 'unknown',
    queryAttempted: true,
    queried: 1,
    validated: null,
    committed: null,
    inserted: 2,
    replayed: 0,
    receiptMetadataUnknown: 1,
    cursorAdvanced: null,
    batchOutcome: 'unknown',
    malformed: true,
    releaseFailed: true,
  });
  assert.doesNotMatch(JSON.stringify(logs.at(-1)), /private-/);
  console.log('PASS: notifier read estimates, lane isolation, errors and privacy');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
