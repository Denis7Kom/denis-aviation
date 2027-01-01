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
  return (aggregate[category] ??= counters());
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

export function documentCategory(path) {
  if (path === 'bookingSettings/current') return 'booking_settings';
  if (path === 'flightSchedule/current') return 'flight_schedule';
  if (path === 'liveFlight/current') return 'live_flight';
  if (path === 'flightChecklists/current') return 'flight_checklists';
  if (path.startsWith('liveFlightGates/')) return 'live_gates';
  if (/^reservationUsers\/[^/]+\/tickets\//.test(path)) return 'passenger_ticket';
  return 'other_document';
}

// Each scheduled lane receives its own forwarding fetcher, even when lanes run concurrently.
// The helpers use the collector only for this exact fetcher. Non-cron callers are unchanged.
export async function withReadMetrics(lane, run, fetcher = fetch, emit = console.info) {
  const measuredFetcher = (...args) => fetcher(...args);
  const byCategory = {};
  active.set(measuredFetcher, byCategory);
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
          lane: ['owner_requests', 'request_event_shadow'].includes(lane)
            ? lane
            : 'notification_scan',
          status,
          total,
          byCategory,
        }),
      );
    } catch {
      // Diagnostics are best effort.
    }
  }
}
