import { connectAccount, request } from '../vote/account.js';
import { serviceAddress } from '../live-flight/sources.js';
import { ownTickets } from './recovery.js';

// DA-FR-406: ownership is scoped to the current authenticated session, never localStorage.
export function createOwnership(read, changed) {
  let user;
  let revision = 0;
  let ids = null;
  const publish = (next) => {
    ids = next;
    changed();
  };
  async function refresh() {
    if (!user) return;
    const current = user;
    const id = ++revision;
    try {
      const data = await read(current);
      if (id !== revision) return;
      if (!Array.isArray(data?.tickets)) throw new Error('Invalid account response');
      publish(
        new Set(
          ownTickets(data).flatMap(({ id, liveFlightId }) =>
            liveFlightId ? [id, liveFlightId] : [id],
          ),
        ),
      );
    } catch {
      if (id === revision) publish(null);
    }
  }
  return {
    async setUser(next) {
      ++revision;
      user = next;
      publish(next === null ? new Set() : null);
      await refresh();
    },
    refresh,
    offer(flights) {
      if (!ids) return 'check';
      const count = flights.filter((id) => ids.has(id)).length;
      return count === flights.length ? 'own' : count ? 'remaining' : 'buy';
    },
  };
}

const event = 'aviation:ticket-change';
function channel() {
  try {
    return new BroadcastChannel(event);
  } catch {
    return null;
  }
}

// No ticket or user identifiers are broadcast. Other tabs re-read their own account.
export function notifyTicketChange() {
  document.dispatchEvent(new Event(event));
  const bus = channel();
  bus?.postMessage('refresh');
  bus?.close();
}

export function listenTicketChanges(refresh) {
  document.addEventListener(event, refresh);
  const bus = channel();
  if (bus) bus.onmessage = refresh;
}

export function watchOwnFlights(changed) {
  const state = createOwnership(async (user) => {
    const base = await serviceAddress(AbortSignal.timeout(15000));
    if (!base) throw new Error('Unavailable');
    return request(base, '/account', user);
  }, changed);
  let started = false;
  return {
    offer: state.offer,
    refresh() {
      if (started) return state.refresh();
      started = true;
      listenTicketChanges(state.refresh);
      connectAccount(state.setUser).catch(() => state.setUser(undefined));
    },
  };
}
