import { eligibleFlight } from './loyalty.js';
import { readIndexedTickets } from './prebooking.js';
import { listed, SCHEDULE_PATH } from './schedule.js';
import { CREDITS_PATH } from './tracker.js';

// Owner-only, read-only snapshot for one completed planner entry. Match the same flight
// association as reconciliation, but never perform reconciliation or examine unrelated bookings.
export async function creditProgress(store, id, now) {
  const planned = listed(await store.get(SCHEDULE_PATH)).find((flight) => flight.id === id);
  if (!planned) throw new Error('notFound');
  if (planned.status !== 'completed') throw new Error('invalid');
  const flown = planned.flight || planned.id;
  const [history, queue] = await Promise.all([
    store.get('flightHistory/' + flown),
    store.get(CREDITS_PATH),
  ]);
  const ids = new Set([id, flown]);
  const accounts = new Map();
  let tickets = 0;
  for await (const { booking, ticket } of readIndexedTickets(store, ids)) {
    if (ticket.id !== booking.flight) continue;
    tickets++;
    // One account has at most one credit for one flown flight, even if a legacy duplicate remains.
    accounts.set(
      booking.uid,
      Boolean(
        accounts.get(booking.uid) ||
        eligibleFlight(ticket, history, ticket.scheduled ? flown : ticket.id),
      ),
    );
  }
  const people = [...accounts];
  const counts = { credited: 0, pending: 0, reversed: 0, ineligible: 0, review: 0 };
  for (let start = 0; start < people.length; start += 100) {
    const batch = people.slice(start, start + 100);
    const paths = batch.map(([uid]) => 'reservationUsers/' + uid + '/journeys/' + flown);
    const journeys = await (store.getAll
      ? store.getAll(paths)
      : Promise.all(paths.map((path) => store.get(path))));
    for (const [index, journey] of journeys.entries()) {
      // The persisted owner's decision wins, even when the evidence later changes.
      if (journey?.status === 'credited') counts.credited++;
      else if (journey?.status === 'reversed') counts.reversed++;
      else if (journey) counts.review++;
      else if (batch[index][1]) counts.pending++;
      else counts.ineligible++;
    }
  }
  const active = queue?.flight === flown;
  const queued = (queue?.next ?? []).includes(flown);
  const retryAt =
    active && Number.isSafeInteger(queue.retryAt) && queue.retryAt > now ? queue.retryAt : 0;
  const state = active
    ? retryAt
      ? 'retry'
      : 'processing'
    : queued
      ? 'queued'
      : counts.pending
        ? 'untracked'
        : 'settled';
  return {
    tickets,
    accounts: people.length,
    duplicateTickets: tickets - people.length,
    ...counts,
    state,
    attempts: active ? (queue.attempts ?? 0) : 0,
    retryAt,
    // At most three references are attempted per minute. This is a lower bound, not an ETA.
    minimumBatches: (active || queued) && counts.pending ? Math.ceil(counts.pending / 3) : 0,
    recorded: history?.status === 'completed' && history.id === flown,
    checkedAt: now,
  };
}
