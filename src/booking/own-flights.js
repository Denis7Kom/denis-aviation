// The flights the signed-in passenger already holds a ticket for (DA-FR-406). Only flight
// identifiers stay on the device, so «Расписание» and the board of the home page can offer
// «Посмотреть мой билет» without the sign-in service. The service stays the judge: a second
// ticket for the same flight is refused there.
export const OWN_FLIGHTS_KEY = 'dk-aviation-own-flights-v1';

const identifier = /^[\w-]{1,80}$/;

export function rememberOwnFlights(tickets, storage = globalThis.localStorage) {
  try {
    const ids = [
      ...new Set(
        (Array.isArray(tickets) ? tickets : [])
          .filter((item) => item && item.status !== 'cancelled' && identifier.test(item.id))
          .map((item) => item.id),
      ),
    ];
    storage.setItem(OWN_FLIGHTS_KEY, JSON.stringify(ids));
  } catch {
    // A device without storage keeps the offer to buy; the service still refuses a second ticket.
  }
}

export function forgetOwnFlights(storage = globalThis.localStorage) {
  try {
    storage.removeItem(OWN_FLIGHTS_KEY);
  } catch {
    // Nothing was stored.
  }
}

export function ownFlights(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(OWN_FLIGHTS_KEY));
    return new Set(Array.isArray(saved) ? saved.filter((id) => identifier.test(id)) : []);
  } catch {
    return new Set();
  }
}
