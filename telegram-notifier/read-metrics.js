// A cron-local, privacy-safe estimate of document reads from existing responses.
// No extra reads, response parsing, state writes, IDs, paths, or billing claims.
const active = new WeakMap();
const categories = new Set([
  'owner_requests',
  'request_recent',
  'request_page',
  'request_messages',
  'request_events',
  'booking_settings',
  'request_retention',
  'wallet_notices',
  'daily_reward_candidates',
  'daily_reward_check',
  'booking_changes',
  'flight_schedule',
  'live_flight',
  'live_gates',
  'flight_checklists',
  'bookings',
  'passenger_ticket',
  'other_document',
]);

const counters = () => ({
  attempts: 0,
  returnedDocuments: 0,
  emptyQueries: 0,
  missingDocuments: 0,
  failed: 0,
  minimumSuccessfulReadEstimate: 0,
});

function countersFor(fetcher, category) {
  const aggregate = active.get(fetcher);
  if (!aggregate || !categories.has(category)) return null;
  return (aggregate.byCategory[category] ??= counters());
}

async function measure(fetcher, category, query, read) {
  const counts = countersFor(fetcher, category);
  if (!counts) return read();
  counts.attempts++;
  try {
    const value = await read();
    if (query) {
      // Count all returned documents, including duplicates across requests and rows
      // later discarded by application filters. A successful empty query costs at least one.
      if (!Array.isArray(value)) counts.failed++;
      else {
        let documents = 0;
        for (const row of value) if (row?.document) documents++;
        counts.returnedDocuments += documents;
        if (!documents) counts.emptyQueries++;
        counts.minimumSuccessfulReadEstimate += Math.max(1, documents);
      }
    } else if (value === null) {
      // A 404 is recorded separately; this cannot establish the billable cost of a miss.
      counts.missingDocuments++;
    } else {
      counts.returnedDocuments++;
      counts.minimumSuccessfulReadEstimate++;
    }
    return value;
  } catch (error) {
    counts.failed++;
    throw error;
  }
}

export const measureQuery = (fetcher, category, read) => measure(fetcher, category, true, read);
export const measureDocument = (fetcher, category, read) => measure(fetcher, category, false, read);

// The two-document reminder batch counts found and missing records separately.
export async function measureBatch(fetcher, category, read) {
  const counts = countersFor(fetcher, category);
  if (!counts) return read();
  counts.attempts++;
  try {
    const rows = await read();
    if (!Array.isArray(rows)) counts.failed++;
    else {
      const found = rows.filter((row) => row?.found).length;
      counts.returnedDocuments += found;
      counts.missingDocuments += rows.filter((row) => row?.missing).length;
      counts.minimumSuccessfulReadEstimate += found;
    }
    return rows;
  } catch (error) {
    counts.failed++;
    throw error;
  }
}

export function documentCategory(path) {
  if (/^walletNotices\/\d{16}$/.test(path)) return 'wallet_notices';
  if (path === 'bookingSettings/current') return 'booking_settings';
  if (path === 'flightSchedule/current') return 'flight_schedule';
  if (path === 'liveFlight/current') return 'live_flight';
  if (path === 'flightChecklists/current') return 'flight_checklists';
  if (path.startsWith('liveFlightGates/')) return 'live_gates';
  if (/^reservationUsers\/[^/]+\/tickets\//.test(path)) return 'passenger_ticket';
  return 'other_document';
}

// Allow only fixed aggregate shadow fields; never forward error messages, identifiers,
// timestamps or the original diagnostics object. Unknown provider metadata stays unknown.
const shadowOutcomes = new Set([
  'epoch_invalid',
  'schema_failed',
  'state_init_failed',
  'lock_failed',
  'epoch_mismatch',
  'lease_contended',
  'cursor_invalid',
  'authorize_failed',
  'query_failed',
  'batch_failed',
  'lease_lost',
  'batch_unacknowledged',
  'malformed_prefix',
  'malformed_first',
  'empty',
  'committed',
]);
const batchOutcomes = new Set([
  'not_attempted',
  'failed_or_unacknowledged',
  'guard_rejected',
  'metadata_unavailable',
  'acknowledged',
]);
const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null);

export function recordShadowOutcome(fetcher, data) {
  try {
    const aggregate = active.get(fetcher);
    if (aggregate?.lane !== 'request_event_shadow') return;
    const query = aggregate.byCategory.request_events;
    aggregate.shadow = {
      outcome: shadowOutcomes.has(data.outcome) ? data.outcome : 'unknown',
      queryAttempted: Boolean(query?.attempts),
      queried: query?.attempts && !query.failed ? count(query.returnedDocuments) : null,
      validated: count(data.validated),
      committed: count(data.committed),
      inserted: count(data.inserted),
      replayed: count(data.replayed),
      receiptMetadataUnknown: count(data.receiptMetadataUnknown),
      cursorAdvanced: typeof data.cursorAdvanced === 'boolean' ? data.cursorAdvanced : null,
      batchOutcome: batchOutcomes.has(data.batchOutcome) ? data.batchOutcome : 'unknown',
      malformed: data.malformed === true,
      releaseFailed: data.releaseFailed === true,
    };
  } catch {
    // Metrics never interfere with the scan or its error/retry path.
  }
}

// Each scheduled lane receives its own forwarding fetcher, even when lanes run concurrently.
// The helpers use the collector only for this exact fetcher. Non-cron callers are unchanged.
export async function withReadMetrics(lane, run, fetcher = fetch, emit = console.info) {
  const measuredFetcher = (...args) => fetcher(...args);
  const byCategory = {};
  const aggregate = { lane, byCategory };
  active.set(measuredFetcher, aggregate);
  let status = 'completed';
  try {
    return await run(measuredFetcher);
  } catch (error) {
    status = 'failed';
    throw error;
  } finally {
    active.delete(measuredFetcher);
    const total = counters();
    for (const entry of Object.values(byCategory))
      for (const field of Object.keys(total)) total[field] += entry[field];
    // A logger failure must never alter delivery, errors, or retry behavior.
    try {
      emit(
        JSON.stringify({
          event: 'notifier_firestore_reads',
          lane: ['owner_requests', 'request_event_shadow', 'daily_reward_reminder'].includes(lane)
            ? lane
            : 'notification_scan',
          status,
          total,
          byCategory,
          ...(aggregate.shadow ? { shadow: aggregate.shadow } : {}),
        }),
      );
    } catch {
      // Diagnostics are best effort.
    }
  }
}
