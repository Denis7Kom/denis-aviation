const assert = require('node:assert/strict');
const { memoryD1 } = require('./helpers/memory-d1.cjs');

(async () => {
  const { pacificDay, monitoringSeries, quotaMonitoring, monitoringDetails } =
    await import('../booking-service/monitoring.js');
  const { bookingApi } = await import('../booking-service/worker.js');
  const { FirestoreError, firestore } = await import('../booking-service/firestore.js');
  const { handleMonitoringHealth, brevoPlan } = await import('../telegram-notifier/monitoring.js');
  const { serviceState, feedStatus, quotaDiagnosticText } =
    await import('../src/admin/monitoring.js');
  const { ProviderError } = await import('../booking-service/diagnostics.js');
  const spring = Date.parse('2027-03-14T08:00:00Z');
  const autumn = Date.parse('2027-11-07T07:00:00Z');
  assert.equal(pacificDay(spring).dayStart, spring);
  assert.equal(pacificDay(spring).nextReset - spring, 23 * 3600000);
  assert.equal(pacificDay(autumn).nextReset - autumn, 25 * 3600000);
  assert.equal(pacificDay(spring - 1).nextReset, spring);
  const now = Date.parse('2027-01-02T10:04:00Z');
  const bounds = pacificDay(now);
  const end = Date.parse('2027-01-02T10:00:00Z');
  const points = Array.from({ length: 24 }, (_, i) => ({
    interval: {
      startTime: new Date(bounds.dayStart + i * 300000).toISOString(),
      endTime: new Date(bounds.dayStart + (i + 1) * 300000).toISOString(),
    },
    value: { int64Value: '100' },
  })).reverse();
  const series = { timeSeries: [{ points }] };
  const result = monitoringSeries(series, bounds, end, 50000);
  assert.equal(result.total, 2400);
  assert.equal(result.forecast, 28800);
  assert.equal(result.state, 'observed');
  assert.equal(
    monitoringSeries({ timeSeries: [{ points: points.slice(1) }] }, bounds, end, 50000).state,
    'partial',
  );
  assert.equal(
    monitoringSeries({ timeSeries: [{ points: points.slice(1) }] }, bounds, end, 50000).forecast,
    null,
  );
  assert.equal(monitoringSeries({ timeSeries: [] }, bounds, end, 50000).total, null);
  assert.equal(
    monitoringSeries({ ...series, nextPageToken: 'more' }, bounds, end, 50000).total,
    null,
  );
  assert.equal(
    monitoringSeries({ timeSeries: [{ points: [...points, points[0]] }] }, bounds, end, 50000)
      .total,
    null,
  );
  assert.equal(
    monitoringSeries(
      { timeSeries: [{ points: [{ ...points[0], value: { int64Value: null } }] }] },
      bounds,
      end,
      50000,
    ).total,
    null,
  );
  let producerReads = 0,
    tokens = 0;
  const provider = {
    token: async () => {
      tokens++;
      return 'fixture-only';
    },
    fetcher: async (url) => {
      producerReads++;
      const parsed = new URL(url);
      assert.equal(parsed.hostname, 'monitoring.googleapis.com');
      assert.match(parsed.searchParams.get('filter'), /database_id = "\(default\)"/);
      assert.match(parsed.searchParams.get('filter'), /document\/(read|write|delete)_ops_count/);
      assert.equal(parsed.searchParams.get('pageSize'), '300');
      return Response.json(series);
    },
  };
  const disabled = await quotaMonitoring({}, now, provider);
  assert.equal(disabled.metrics.reads.state, 'disabled');
  assert.deepEqual([producerReads, tokens], [0, 0]);
  const enabled = await quotaMonitoring(
    { FIREBASE_PROJECT: 'demo-test', MONITORING_QUOTA_METRICS: 'true' },
    now,
    provider,
  );
  assert.equal(enabled.metrics.deletes.total, 2400);
  assert.deepEqual([producerReads, tokens], [3, 1]);
  const denied = await quotaMonitoring(
    { FIREBASE_PROJECT: 'demo-test', MONITORING_QUOTA_METRICS: 'true' },
    now,
    { ...provider, fetcher: async () => new Response(null, { status: 403 }) },
  );
  assert.equal(denied.metrics.reads.total, null);

  const env = { FIREBASE_PROJECT: 'demo-test', MONITORING_QUOTA_METRICS: 'true' };
  const errorBody = (reason, domain = 'googleapis.com') => ({
    error: {
      code: 403,
      status: 'PERMISSION_DENIED',
      message: 'PRIVATE_MESSAGE',
      details: [
        {
          '@type': 'type.googleapis.com/google.rpc.ErrorInfo',
          reason,
          domain,
          metadata: { email: 'PRIVATE_EMAIL', project: 'PRIVATE_PROJECT', token: 'PRIVATE_TOKEN' },
        },
      ],
    },
  });
  const simulate = async (response) => {
    let calls = 0;
    const result = await quotaMonitoring(env, now, {
      token: async () => 'PRIVATE_TOKEN',
      fetcher: async () => {
        calls++;
        return response();
      },
    });
    assert.equal(calls, 3, 'no additional provider requests for diagnostics');
    const row = result.metrics.reads;
    assert.equal(JSON.stringify(row.diagnostic).includes('PRIVATE_'), false);
    return row;
  };
  for (const reason of [
    'IAM_PERMISSION_DENIED',
    'ACCESS_TOKEN_SCOPE_INSUFFICIENT',
    'SERVICE_DISABLED',
  ]) {
    const row = await simulate(() => Response.json(errorBody(reason), { status: 403 }));
    assert.equal(row.total, null);
    assert.deepEqual(row.diagnostic, {
      reason: 'http_error',
      status: 403,
      providerStatus: 'PERMISSION_DENIED',
      providerReason: reason,
    });
    for (const language of ['ru', 'en', 'it']) {
      const display = quotaDiagnosticText(row.diagnostic, language);
      assert.match(display.line, /HTTP 403/);
      assert.match(display.detail, new RegExp(reason));
    }
  }
  // Legacy canonical message fallback is distinct from a structured Google ErrorInfo.
  const legacy = (message, extra = {}) => ({
    error: { code: 403, status: 'PERMISSION_DENIED', message, ...extra },
  });
  const legacyMessages = [
    ['Billing check failed for project PRIVATE_PROJECT: PRIVATE_TOKEN', 'BILLING_CHECK_FAILED'],
    ['Billing account disabled. PRIVATE_EMAIL', 'BILLING_ACCOUNT_DISABLED'],
    [
      "Permission 'monitoring.timeSeries.list' denied on resource PRIVATE_PROJECT (or it may not exist).",
      'IAM_PERMISSION_DENIED',
    ],
    [
      'Request had insufficient authentication scopes. PRIVATE_TOKEN',
      'ACCESS_TOKEN_SCOPE_INSUFFICIENT',
    ],
    [
      'Cloud Monitoring API has not been used in project PRIVATE_PROJECT before or it is disabled. PRIVATE_URL',
      'SERVICE_DISABLED',
    ],
  ];
  for (const [message, reason] of legacyMessages) {
    const row = await simulate(() => Response.json(legacy(message), { status: 403 }));
    assert.equal(row.total, null);
    assert.deepEqual(row.diagnostic, {
      reason: 'http_error',
      status: 403,
      providerStatus: 'PERMISSION_DENIED',
      providerReason: null,
      messageReason: reason,
    });
    assert.ok(!JSON.stringify(row).includes('PRIVATE_'));
    for (const language of ['ru', 'en', 'it']) {
      const display = quotaDiagnosticText(row.diagnostic, language);
      assert.match(display.line, /HTTP 403/);
      assert.match(display.detail, new RegExp(reason));
      assert.ok(!display.detail.includes('PRIVATE_'));
    }
  }
  for (const message of [
    'PRIVATE_PREFIX Billing account disabled',
    'Billing account disabledness',
    'Billing account disabled is not the reason',
    'Billing check failed for projects PRIVATE_PROJECT',
    'Billing check failed for project ',
    "Permission 'monitoring.timeSeries.create' denied on resource PRIVATE_PROJECT",
    'Request had insufficient authentication scopes unexpectedly quoted',
    'Cloud Monitoring API has not been used in project PRIVATE_PROJECT',
    'Some other service has not been used in project PRIVATE_PROJECT before or it is disabled.',
    'Billing account disabled. ' + 'a'.repeat(2048),
    { message: 'Billing account disabled' },
    null,
  ]) {
    const row = await simulate(() => Response.json(legacy(message), { status: 403 }));
    assert.equal(row.diagnostic.messageReason, undefined);
    assert.match(quotaDiagnosticText(row.diagnostic, 'en').line, /Access denied/);
  }
  const conflicting = legacy(
    'Billing account disabled. PRIVATE_EMAIL',
    errorBody('IAM_PERMISSION_DENIED').error,
  );
  conflicting.error.message = 'Billing account disabled. PRIVATE_EMAIL';
  const structured = await simulate(() => Response.json(conflicting, { status: 403 }));
  assert.equal(structured.diagnostic.providerReason, 'IAM_PERMISSION_DENIED');
  assert.equal(structured.diagnostic.messageReason, undefined);
  for (const [status, extra] of [
    [401, {}],
    [500, {}],
    [403, { status: 'UNAUTHENTICATED' }],
    [403, { code: 400 }],
  ]) {
    const row = await simulate(() =>
      Response.json(legacy('Billing account disabled. PRIVATE_EMAIL', extra), { status }),
    );
    assert.equal(row.diagnostic.messageReason, undefined);
  }
  assert.equal(
    quotaDiagnosticText({
      reason: 'http_error',
      status: 403,
      providerStatus: 'PERMISSION_DENIED',
      messageReason: 'PRIVATE_TOKEN',
    }).line,
    'Доступ отклонён · HTTP 403',
  );
  assert.equal(
    quotaDiagnosticText({
      reason: 'http_error',
      status: 401,
      providerStatus: 'PERMISSION_DENIED',
      messageReason: 'BILLING_ACCOUNT_DISABLED',
    }).line,
    'Доступ отклонён · HTTP 401',
  );
  assert.equal(
    (await simulate(() => Response.json(errorBody('PRIVATE_REASON'), { status: 403 }))).diagnostic
      .providerReason,
    null,
  );
  assert.equal(
    (
      await simulate(() =>
        Response.json(errorBody('IAM_PERMISSION_DENIED', 'PRIVATE_DOMAIN'), { status: 403 }),
      )
    ).diagnostic.providerReason,
    null,
  );
  assert.deepEqual(
    (await simulate(() => new Response('PRIVATE_MESSAGE', { status: 503 }))).diagnostic,
    { reason: 'http_error', status: 503 },
  );
  assert.deepEqual(
    (await simulate(() => new Response('PRIVATE_MESSAGE', { status: 200 }))).diagnostic,
    { reason: 'invalid_json', status: 200 },
  );
  assert.deepEqual(
    (
      await simulate(() => {
        throw Error('PRIVATE_MESSAGE');
      })
    ).diagnostic,
    { reason: 'transport_error', status: null },
  );
  const tokenFailure = await quotaMonitoring(env, now, {
    token: async () => {
      throw new ProviderError('service-auth', 403);
    },
    fetcher: () => {
      throw Error('must not fetch');
    },
  });
  assert.deepEqual(tokenFailure.metrics.reads.diagnostic, { reason: 'token_error', status: 403 });
  assert.equal(
    (await quotaMonitoring({ ...env, FIREBASE_PROJECT: 'invalid project' }, now, provider)).metrics
      .reads.diagnostic.reason,
    'invalid_project',
  );
  assert.equal(
    (await quotaMonitoring(env, spring + 1000, provider)).metrics.reads.diagnostic.reason,
    'window_wait',
  );
  assert.equal((await simulate(() => Response.json({}))).diagnostic.reason, 'no_data');
  assert.equal(
    (await simulate(() => Response.json({ timeSeries: [null] }))).diagnostic.reason,
    'invalid_points',
  );
  assert.equal(
    (await simulate(() => Response.json({ ...series, nextPageToken: 'PRIVATE_TOKEN' }))).diagnostic
      .reason,
    'pagination',
  );
  assert.equal(
    (
      await simulate(() =>
        Response.json({ ...series, executionErrors: [{ message: 'PRIVATE_MESSAGE' }] }),
      )
    ).diagnostic.reason,
    'execution_errors',
  );
  const complete = await simulate(() =>
    Response.json({ timeSeries: [{ metricKind: 'DELTA', valueType: 'INT64', points }] }),
  );
  assert.equal(complete.total, 2400);
  assert.equal(complete.diagnostic.reason, 'observed');
  assert.equal(complete.diagnostic.shape.intervals.fiveMinute, 24);
  const partial = await simulate(() =>
    Response.json({
      timeSeries: [{ metricKind: 'DELTA', valueType: 'INT64', points: points.slice(1) }],
    }),
  );
  assert.equal(partial.state, 'partial');
  assert.equal(partial.diagnostic.reason, 'partial_buckets');
  assert.equal(partial.forecast, null);
  assert.equal(partial.diagnostic.shape.pointCount, 23);
  const malformed = await simulate(() =>
    Response.json({
      timeSeries: [
        {
          metricKind: 'GAUGE',
          valueType: 'DOUBLE',
          resource: { labels: { id: 'PRIVATE_LABEL' } },
          points: [
            {
              interval: { endTime: points[0].interval.endTime },
              value: { doubleValue: 123456789 },
            },
            {
              interval: {
                startTime: points[0].interval.endTime,
                endTime: points[0].interval.endTime,
              },
              value: { stringValue: 'PRIVATE_POINT' },
            },
          ],
        },
      ],
    }),
  );
  assert.equal(malformed.total, null);
  assert.equal(malformed.diagnostic.reason, 'invalid_points');
  assert.deepEqual(malformed.diagnostic.shape.metricKinds, ['GAUGE']);
  assert.deepEqual(malformed.diagnostic.shape.valueTypes, ['DOUBLE']);
  assert.equal(malformed.diagnostic.shape.pointCount, 2);
  assert.equal(malformed.diagnostic.shape.intervals.missingStart, 1);
  assert.equal(malformed.diagnostic.shape.intervals.instant, 1);
  assert.equal(malformed.diagnostic.shape.intervals.duplicateEnd, 1);
  assert.equal(JSON.stringify(malformed).includes('123456789'), false);
  const oversized = await simulate(() =>
    Response.json({
      timeSeries: [
        {
          metricKind: 'PRIVATE_KIND',
          valueType: 'PRIVATE_TYPE',
          points: Array.from({ length: 400 }, () => points[0]),
        },
      ],
    }),
  );
  assert.equal(oversized.diagnostic.shape.pointCount, 301);
  assert.equal(oversized.diagnostic.shape.sampledPoints, 300);
  assert.equal(oversized.diagnostic.shape.truncated, true);
  assert.deepEqual(oversized.diagnostic.shape.metricKinds, ['UNKNOWN']);
  const multiple = await simulate(() =>
    Response.json({ timeSeries: [{ points: [points[0]] }, { points: [points[1]] }] }),
  );
  assert.equal(multiple.diagnostic.reason, 'multiple_series');
  assert.equal(multiple.diagnostic.shape.seriesCount, 2);
  assert.equal(
    quotaDiagnosticText({ reason: 'PRIVATE_REASON', providerReason: 'PRIVATE_TOKEN' }).line,
    '',
  );
  assert.equal(quotaDiagnosticText({ reason: { toString: 'broken' } }).line, '');
  assert.match(quotaDiagnosticText(malformed.diagnostic, 'en').detail, /GAUGE · DOUBLE/);

  let connected = 0,
    reads = [],
    audit = 0,
    fail = false;
  const store = {
    get: async (path) => {
      reads.push(path);
      if (fail) throw new FirestoreError(429, 'RESOURCE_EXHAUSTED');
      return { flight: 'private-id', next: ['private-other'], attempts: 2, retryAt: now + 60_000 };
    },
    recentAdminAudit: async () => {
      audit++;
      return [
        { action: 'skyclub-adjust', at: now, uid: 'private-uid', reason: 'private-reason' },
        { action: 'private-input', at: now - 100 },
      ];
    },
  };
  const api = bookingApi({
    connect: async () => {
      connected++;
      return store;
    },
    authenticate: async (uid) => ({ uid, owner: uid === 'owner' }),
    now: () => now,
  });
  const call = (path, who = 'owner') =>
    api(
      new Request('https://booking.example' + path, {
        headers: who ? { authorization: 'Bearer ' + who } : {},
      }),
      {},
    );
  assert.equal((await call('/admin/monitoring/details', 'staff')).status, 403);
  assert.equal((await call('/admin/monitoring/quota', 'staff')).status, 403);
  assert.equal((await call('/admin/monitoring/details', '')).status, 401);
  assert.equal((await call('/version', '')).status, 200);
  assert.equal(connected, 0);
  assert.equal((await call('/admin/monitoring/quota')).status, 200);
  assert.equal(connected, 0);
  fail = true;
  const health = await call('/admin/health');
  assert.equal(health.status, 503);
  assert.equal(serviceState(health.status, await health.json()), 'capacity');
  assert.deepEqual(reads, ['liveFlight/current']);
  const bad = await monitoringDetails(store, now);
  assert.equal(bad.credits, null);
  assert.equal(bad.actions, null);
  assert.equal(audit, 0);
  fail = false;
  const detailed = await (await call('/admin/monitoring/details')).json();
  assert.equal(detailed.credits.queued, 2);
  assert.equal(detailed.credits.attempts, 2);
  assert.deepEqual(
    detailed.actions.map((a) => a.action),
    ['skyclub-adjust', 'other'],
  );
  assert.doesNotMatch(JSON.stringify(detailed), /private-/);
  assert.equal(audit, 1);

  // The actual REST method queries only a 10-row projected indexed audit, not a collection list.
  const real = firestore({ project: 'demo-test', token: 'fixture-only' });
  const original = global.fetch;
  global.fetch = async (url, options) => {
    assert.match(url, /:runQuery$/);
    const { structuredQuery } = JSON.parse(options.body);
    assert.deepEqual(structuredQuery.from, [{ collectionId: 'adminLog' }]);
    assert.deepEqual(structuredQuery.select.fields, [{ fieldPath: 'action' }, { fieldPath: 'at' }]);
    assert.deepEqual(structuredQuery.orderBy, [
      { field: { fieldPath: 'at' }, direction: 'DESCENDING' },
    ]);
    assert.equal(structuredQuery.limit, 10);
    return Response.json([
      {
        document: {
          fields: { action: { stringValue: 'top-hide' }, at: { integerValue: String(now) } },
        },
      },
    ]);
  };
  try {
    assert.deepEqual(await real.recentAdminAudit(), [{ action: 'top-hide', at: now }]);
  } finally {
    global.fetch = original;
  }

  const { db, sqlite } = await memoryD1();
  for (let i = 0; i < 103; i++)
    sqlite
      .prepare('INSERT INTO browser_delivery(token,request_id,kind,detail) VALUES (?,?,?,?)')
      .run('private-device', 'private-request', 'ticket', 'private-detail');
  sqlite
    .prepare('INSERT INTO telegram_delivery(uid,request_id,kind,detail) VALUES (?,?,?,?)')
    .run('private-user', 'private-request', 'ticket', 'private-detail');
  assert.deepEqual(
    brevoPlan({
      plan: [
        { type: 'free', creditsType: 'sendLimit', credits: 250 },
        { type: 'sms', creditsType: 'sendLimit', credits: 15 },
      ],
    }),
    { credits: 250, freeDailyReference: 300 },
  );
  for (const plan of [
    [],
    [{ type: 'free', creditsType: 'sendLimit', credits: '250' }],
    [
      { type: 'free', creditsType: 'sendLimit', credits: 5 },
      { type: 'paid', creditsType: 'sendLimit', credits: 9 },
    ],
  ])
    assert.deepEqual(brevoPlan({ plan }), { credits: null, freeDailyReference: null });
  sqlite.exec('CREATE TABLE IF NOT EXISTS sent_notices (id TEXT PRIMARY KEY, at INTEGER NOT NULL)');
  sqlite.prepare('INSERT INTO sent_notices VALUES (?, ?)').run('email-activity', now - 1000);
  sqlite.prepare('INSERT INTO sent_notices VALUES (?, ?)').run('email-failure:429', now);
  let providerCalls = 0;
  let identities = 0;
  const identity = async (url, options) => {
    if (url === 'https://api.brevo.com/v3/account') {
      providerCalls++;
      assert.equal(options.redirect, 'error');
      assert.equal(options.headers['api-key'], 'fixture-key');
      return Response.json({
        plan: [{ type: 'free', creditsType: 'sendLimit', credits: 250 }],
        email: 'private-email',
        relay: { secret: 'private-secret' },
      });
    }
    identities++;
    assert.match(url, /identitytoolkit.googleapis.com/);
    return Response.json({
      users: [{ localId: 'owner', email: 'deniska7best@gmail.com', emailVerified: true }],
    });
  };
  const token = (provider = 'google.com', sub = 'owner') =>
    'a'.repeat(60) +
    '.' +
    Buffer.from(JSON.stringify({ sub, firebase: { sign_in_provider: provider } })).toString(
      'base64url',
    ) +
    '.' +
    'b'.repeat(60);
  const notice = (tokenValue, origin = 'https://denis7kom.github.io', config = { DB: db }) =>
    handleMonitoringHealth(
      new Request('https://notifier.example/admin/monitoring/health', {
        headers: {
          Origin: origin,
          ...(tokenValue ? { Authorization: 'Bearer ' + tokenValue } : {}),
        },
      }),
      config,
      identity,
    );
  assert.equal((await notice(token(), 'https://wrong.invalid')).status, 403);
  assert.equal((await notice(null)).status, 401);
  assert.equal((await notice(token('password'))).status, 403);
  assert.equal((await notice(token('google.com', 'different'))).status, 403);
  const notifier = await (await notice(token())).json();
  assert.deepEqual(notifier.channels.pwa, {
    configured: false,
    pending: 100,
    more: true,
    stats: null,
  });
  assert.deepEqual(notifier.channels.telegram, {
    configured: false,
    pending: 1,
    more: false,
    stats: null,
  });
  assert.equal(notifier.channels.email.pending, 0);
  assert.equal(providerCalls, 0);
  assert.equal(notifier.scan, null);
  assert.equal(notifier.requestRetention, undefined);
  const retentionUnavailable = await (
    await notice(token(), undefined, {
      DB: db,
      REQUEST_RETENTION_NOTIFIER: 'true',
    })
  ).json();
  assert.deepEqual(retentionUnavailable.requestRetention, { reason: 'lock-unavailable' });
  assert.equal(
    (await notice(token('password'), undefined, { DB: db, REQUEST_RETENTION_NOTIFIER: 'true' }))
      .status,
    403,
  );

  const { deliveryBatch, recordScan } = await import('../telegram-notifier/notification-stats.js');
  const current = Date.now();
  const queuedStats = deliveryBatch(db, 'pwa', () => current);
  queuedStats.accepted({ meta: { changes: 1 } });
  queuedStats.failed(429);
  await queuedStats.flush();
  await recordScan(db, 'failed', current);
  const observed = await (await notice(token())).json();
  assert.deepEqual(observed.channels.pwa.stats, {
    acceptedToday: 1,
    failedToday: 1,
    observedSince: current,
    lastFailure: { code: '429', at: current },
  });
  assert.deepEqual(observed.scan, { status: 'failed', at: current });
  assert.equal(observed.channels.telegram.stats, null);
  assert.equal(observed.channels.pwa.pending, 100);
  assert.equal(providerCalls, 0);
  const withBrevo = await (
    await notice(token(), undefined, {
      DB: db,
      BREVO_API_KEY: 'fixture-key',
      MAIL_SENDER: 'fixture@example.invalid',
    })
  ).json();
  assert.equal(providerCalls, 1);
  assert.deepEqual(withBrevo.brevo, {
    credits: 250,
    freeDailyReference: 300,
    acceptedAt: now - 1000,
    failure: { code: '429', at: now },
  });
  assert.doesNotMatch(JSON.stringify(withBrevo), /private-|fixture-key/);
  assert.doesNotMatch(JSON.stringify(notifier), /private-/);
  assert.equal((await (await notice(token(), undefined, {})).json()).channels.pwa.pending, null);
  assert.equal(serviceState(404, {}), 'unknown');
  assert.equal(
    feedStatus(
      { general: { update_timestamp: new Date(now - 3000).toISOString() }, pilots: [] },
      now,
    ).state,
    'ready',
  );
  assert.equal(
    feedStatus(
      { general: { update_timestamp: new Date(now - 120000).toISOString() }, pilots: [] },
      now,
    ).state,
    'stale',
  );
  assert.equal(
    feedStatus({ general: { update_timestamp: 'bad' }, pilots: [] }, now).state,
    'unknown',
  );
  console.log(
    'PASS: owner-only independent monitoring, Pacific DST, optional bounded provider metrics, sanitized audit, bounded notifier queues, capacity and stale states',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
