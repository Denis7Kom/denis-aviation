import { connectAccount, request } from '../vote/account.js';
import { serviceAddress } from '../live-flight/sources.js';
import { ownTickets } from './recovery.js';

// DA-FR-406: ownership is scoped to the current authenticated session, never localStorage.
export function createOwnership(read, changed, targets) {
  let user;
  let revision = 0;
  let ids = null;
  let checked = new Set();
  const publish = (next, flights = []) => {
    ids = next;
    checked = new Set(flights);
    changed();
  };
  async function refresh() {
    if (!user) return;
    const current = user;
    const id = ++revision;
    const flights = [...new Set(targets())];
    if (!flights.length) {
      if (checked.size) publish(null);
      return;
    }
    try {
      const owned = await read(current, flights);
      if (id !== revision) return;
      publish(new Set(owned), flights);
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
      if (user === null) return 'buy';
      if (!ids || flights.some((id) => !checked.has(id))) return 'check';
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

export function watchOwnFlights(changed, targets) {
  const state = createOwnership(
    async (user, flights) => {
      const base = await serviceAddress(AbortSignal.timeout(15000));
      if (!base) throw new Error('Unavailable');
      try {
        const reads = [];
        for (let start = 0; start < flights.length; start += 30) {
          const query = new URLSearchParams();
          for (const id of flights.slice(start, start + 30)) query.append('flight', id);
          reads.push(request(base, '/account/ownership?' + query, user));
        }
        return (await Promise.all(reads)).flatMap(({ flightIds }) => {
          if (!Array.isArray(flightIds)) throw new Error('Invalid ownership response');
          return flightIds;
        });
      } catch (error) {
        // The website and Worker are released independently. Older Workers still serve /account.
        if (error.message !== 'notFound') throw error;
        const data = await request(base, '/account', user);
        if (!Array.isArray(data?.tickets)) throw new Error('Invalid account response');
        return ownTickets(data).flatMap(({ id, liveFlightId }) =>
          liveFlightId ? [id, liveFlightId] : [id],
        );
      }
    },
    changed,
    targets,
  );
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
