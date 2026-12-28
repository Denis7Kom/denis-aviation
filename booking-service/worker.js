import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { phasePermitsBooking } from '../src/flight-lifecycle/phase.js';
import { quoteFare, supportsRoute } from './fare.js';
import { trackFlight } from './tracker.js';
import { readFeed, vatsimPlan } from './vatsim.js';
import { rankTop } from './ranking.js';
import { firestore } from './firestore.js';
import { googleAccessToken, lookupIdentity } from './google.js';
import {
  ScheduleError,
  endFlight,
  ownSchedule,
  publicSchedule,
  removeFlight,
  saveFlight,
  settleSchedule,
} from './schedule.js';
import { departureGate } from '../src/flight-lifecycle/gate.js';
import {
  discountOf,
  flightManual,
  manifest,
  passengers,
  saveFlightManual,
  saveSettings,
  setHidden,
  settingsPath,
} from './admin.js';
import {
  accountData,
  acceptPolicy,
  creditNextTickets,
  reconcileAccount,
  reviewJourney,
  setNickname,
} from './account.js';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const currentPath = 'liveFlight/current';
const contactDays = 30;
// Must match booking-service/wrangler.jsonc; every other schedule follows the flight.
export const PURGE_CRON = '23 3 * * *';

class BookingError extends Error {
  constructor(code, status = 409) {
    super(code);
    this.status = status;
  }
}

function currentItinerary(flight, now) {
  if (!phasePermitsBooking(flight, now) || !uuid.test(flight.id)) throw new BookingError('closed');
  const layout = resolveCabinLayout(flight.aircraft);
  if (!layout || !supportsRoute(flight.departure, flight.arrival))
    throw new BookingError('unsupported');
  return {
    id: flight.id,
    callsign: flight.callsign,
    aircraft: flight.aircraft,
    departure: flight.departure,
    arrival: flight.arrival,
    family: layout.family,
    version: layout.version,
  };
}

function checkLayout(itinerary, bound) {
  if (
    bound &&
    ['family', 'version', 'departure', 'arrival'].some((key) => bound[key] !== itinerary[key])
  )
    throw new BookingError('changed');
}

function selectedSeat(itinerary, input) {
  if (
    input.flight !== itinerary.id ||
    input.family !== itinerary.family ||
    input.version !== itinerary.version
  )
    throw new BookingError('changed');
  if (input.departure !== itinerary.departure || input.arrival !== itinerary.arrival)
    throw new BookingError('changed');
  const layout = resolveCabinLayout(itinerary.aircraft);
  const section = layout.sections.find(({ cabin }) => cabin === input.cabin);
  const seat = section?.rows
    .flatMap(({ blocks }) => blocks.flat())
    .find(({ id }) => id === input.seat);
  if (!seat) throw new BookingError('seat', 400);
  return seat;
}

function passenger(input) {
  const part = (text, max) => {
    if (typeof text !== 'string' || /[\p{Cc}\p{Cf}]/u.test(text) || text.length > max)
      throw new BookingError('details', 400);
    return text.trim().normalize('NFC');
  };
  const first = part(input.first ?? '', 60);
  const last = part(input.last ?? '', 60);
  const nickname = part(input.nickname ?? '', 60);
  if (nickname ? first || last : !first || !last) throw new BookingError('details', 400);
  const email = part(input.email ?? '', 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BookingError('details', 400);
  return { display: nickname || first + ' ' + last, email };
}

async function body(request) {
  if (!request.body || !request.headers.get('content-type')?.startsWith('application/json'))
    throw new BookingError('invalid', 400);
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let input = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        throw new BookingError('invalid', 413);
      }
      input += decoder.decode(value, { stream: true });
    }
    const result = JSON.parse(input + decoder.decode());
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error();
    return result;
  } catch (error) {
    if (error instanceof BookingError) throw error;
    throw new BookingError('invalid', 400);
  }
}

async function fingerprint(input, details) {
  const normalized = [
    input.operation,
    input.flight,
    input.family,
    input.version,
    input.departure,
    input.arrival,
    input.cabin,
    input.seat,
    details.display,
    details.email,
  ];
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(normalized)),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function reserve(store, uid, input, now, filedMinutes) {
  if (typeof input.operation !== 'string' || !uuid.test(input.operation))
    throw new BookingError('invalid', 400);
  const details = passenger(input);
  const hash = await fingerprint(input, details);
  const reference = crypto.randomUUID();
  const userPath = 'reservationUsers/' + uid;
  const operationPath = userPath + '/operations/' + input.operation;
  const accountLock = userPath + '/flights/' + input.flight;

  return store.transaction(async (tx) => {
    const [operation, flight, removal] = await tx.get(operationPath, currentPath, userPath);
    if (removal?.removing) throw new BookingError('removing');
    if (operation) {
      if (operation.hash !== hash) throw new BookingError('operation');
      const [ticket] = await tx.get(userPath + '/tickets/' + operation.reference);
      if (!ticket) throw new BookingError('notFound', 404);
      return { result: ticket, writes: [] };
    }

    const itinerary = currentItinerary(flight, now());
    const seat = selectedSeat(itinerary, input);
    const minutes = await filedMinutes(itinerary);
    const flightPath = 'reservationFlights/' + itinerary.id;
    const seatPath = flightPath + '/seats/' + seat.id;
    const [bound, account, taken, gates, settings] = await tx.get(
      flightPath,
      accountLock,
      seatPath,
      'liveFlightGates/' + itinerary.id,
      settingsPath,
    );
    // Printed on the ticket; the stand is unknown while nobody entered or observed it.
    const gate = departureGate(itinerary, gates, flight);
    checkLayout(itinerary, bound);
    if (account) throw new BookingError('alreadyBooked');
    if (taken) throw new BookingError('taken');
    if (!phasePermitsBooking(flight, now())) throw new BookingError('closed');

    const ticket = {
      reference,
      ...itinerary,
      seat: seat.id,
      cabin: seat.cabin,
      attributes: seat.attributes,
      passenger: details.display,
      ...(gate ? { gate } : {}),
      ...quoteFare(itinerary.departure, itinerary.arrival, seat, minutes, discountOf(settings)),
      confirmedAt: now(),
    };
    const writes = [
      tx.create(userPath + '/tickets/' + reference, ticket),
      tx.create(operationPath, { hash, reference }),
      tx.create(accountLock, { reference }),
      // The name is public on the scheme (DA-FR-178), the uid never leaves the service.
      tx.create(seatPath, { seat: seat.id, uid, name: details.display }),
      tx.create('reservationBookings/' + reference, { uid, flight: itinerary.id }),
    ];
    if (!bound) writes.push(tx.create(flightPath, itinerary));
    if (details.email)
      writes.push(
        tx.create('reservationContacts/' + reference, {
          email: details.email,
          expiresAt: ticket.confirmedAt + contactDays * 86400_000,
        }),
      );
    return { result: ticket, writes };
  });
}

async function connectFirestore(env) {
  if (!/^[a-z][a-z0-9-]{4,29}$/.test(env.FIREBASE_PROJECT ?? ''))
    throw new Error('Missing booking project');
  return firestore({ project: env.FIREBASE_PROJECT, token: await googleAccessToken(env) });
}

export function bookingApi({
  connect = connectFirestore,
  authenticate = lookupIdentity,
  now = Date.now,
  plan = vatsimPlan(),
} = {}) {
  let availability;
  let board;
  let manualCache = null;
  let scheduleCache = null;
  // Registration is closed unless the trusted service reads a valid filed plan.
  const filedMinutes = async (itinerary) => {
    const minutes = await plan(itinerary, now());
    if (!Number.isInteger(minutes)) throw new BookingError('noPlan');
    return minutes;
  };
  return async (request, env) => {
    const origin = request.headers.get('origin');
    const allowed = (env.BOOKING_ORIGINS ?? '').split(',').map((item) => item.trim());
    const headers = {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      vary: 'Origin',
    };
    const response = (data, status = 200) =>
      new Response(data === null ? null : JSON.stringify(data), { status, headers });
    if (origin && !allowed.includes(origin)) return response({ error: 'origin' }, 403);
    if (origin) headers['access-control-allow-origin'] = origin;
    if (request.method === 'OPTIONS') {
      headers['access-control-allow-methods'] = 'GET, POST, OPTIONS';
      headers['access-control-allow-headers'] = 'Authorization, Content-Type';
      return response(null, 204);
    }
    const { pathname } = new URL(request.url);
    try {
      if (request.method === 'GET' && pathname === '/availability') {
        if (availability && now() - availability.at < 3000) return response(availability.value);
        const store = await connect(env);
        const itinerary = currentItinerary(await store.get(currentPath), now());
        await filedMinutes(itinerary);
        const flightPath = 'reservationFlights/' + itinerary.id;
        const [bound, seats, settings, hidden] = await Promise.all([
          store.get(flightPath),
          store.listDocuments(flightPath + '/seats'),
          store.get(settingsPath),
          store.listDocuments('topHidden'),
        ]);
        checkLayout(itinerary, bound);
        const hiddenIds = new Set(hidden.map(({ id }) => id));
        const named = seats.filter(({ name, uid }) => name && !hiddenIds.has(uid));
        const value = {
          itinerary,
          taken: seats.map(({ id }) => id),
          passengers: Object.fromEntries(named.map(({ id, name }) => [id, name])),
          discountPercent: discountOf(settings),
        };
        availability = { value, at: now() };
        return response(value);
      }

      if (request.method === 'GET' && pathname === '/flight-manual') {
        if (manualCache && now() - manualCache.at < 15_000) return response(manualCache.value);
        const value = await flightManual(await connect(env), currentPath);
        manualCache = { value, at: now() };
        return response(value);
      }

      if (request.method === 'GET' && pathname === '/schedule') {
        if (scheduleCache && now() - scheduleCache.at < 30_000)
          return response(scheduleCache.value);
        const value = await publicSchedule(await connect(env), now());
        scheduleCache = { value, at: now() };
        return response(value);
      }

      if (request.method === 'GET' && pathname === '/leaderboard') {
        if (board && now() - board.at < 60_000) return response(board.value);
        const store = await connect(env);
        const [entries, hidden] = await Promise.all([
          store.listDocuments('publicPassengers'),
          store.listDocuments('topHidden'),
        ]);
        const hiddenIds = new Set(hidden.map((item) => item.id));
        const value = { passengers: rankTop(entries.filter((entry) => !hiddenIds.has(entry.id))) };
        board = { value, at: now() };
        return response(value);
      }

      const ticket = /^\/tickets\/([a-f0-9-]{36})$/.exec(pathname);
      const submission =
        request.method === 'POST' &&
        [
          '/quote',
          '/reservations',
          '/data-removal',
          '/account/profile',
          '/account/consent',
          '/account/reconcile',
          '/admin/review',
          '/admin/top/hide',
          '/admin/flight-data',
          '/admin/settings',
          '/admin/schedule',
        ].includes(pathname);
      if (
        !submission &&
        !(
          request.method === 'GET' &&
          (ticket ||
            pathname === '/account' ||
            pathname === '/admin/manifest' ||
            pathname === '/admin/settings' ||
            pathname === '/admin/schedule' ||
            pathname === '/admin/passengers')
        )
      )
        return response({ error: 'notFound' }, 404);
      const token = request.headers
        .get('authorization')
        ?.match(/^Bearer ([A-Za-z0-9_.-]{1,4096})$/)?.[1];
      const authenticated = token ? await authenticate(token, env) : null;
      const identity = typeof authenticated === 'string' ? { uid: authenticated } : authenticated;
      const uid = identity?.uid;
      if (!uid || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new BookingError('auth', 401);
      const store = await connect(env);
      if (pathname === '/account')
        return response({ ...(await accountData(store, uid)), owner: identity.owner === true });
      if (pathname === '/account/reconcile') return response(await reconcileAccount(store, uid));
      if (pathname === '/account/consent') {
        const input = await body(request);
        return response(await acceptPolicy(store, uid, input.version, now()));
      }
      if (pathname === '/account/profile') {
        const input = await body(request);
        return response(await setNickname(store, uid, input.nickname));
      }
      if (pathname === '/admin/manifest') {
        if (identity.owner !== true) throw new BookingError('auth', 403);
        return response(await manifest(store, currentPath));
      }
      if (pathname === '/admin/passengers') {
        if (identity.owner !== true) throw new BookingError('auth', 403);
        return response(await passengers(store));
      }
      if (pathname === '/admin/flight-data') {
        if (identity.owner !== true) throw new BookingError('auth', 403);
        const result = await saveFlightManual(store, uid, await body(request), now(), currentPath);
        if (!result) throw new BookingError('invalid', 400);
        manualCache = null;
        return response(result);
      }
      if (pathname === '/admin/settings') {
        if (identity.owner !== true) throw new BookingError('auth', 403);
        if (request.method === 'GET')
          return response({ discountPercent: discountOf(await store.get(settingsPath)) });
        const result = await saveSettings(store, uid, await body(request), now());
        if (!result) throw new BookingError('invalid', 400);
        availability = null;
        return response(result);
      }
      if (pathname === '/admin/schedule') {
        if (identity.owner !== true) throw new BookingError('auth', 403);
        if (request.method === 'GET') return response(await ownSchedule(store));
        const input = await body(request);
        const run = { save: saveFlight, end: endFlight, remove: removeFlight };
        if (!Object.hasOwn(run, input?.action)) throw new BookingError('invalid', 400);
        const result = await run[input.action](store, uid, input, now());
        scheduleCache = null;
        return response(result);
      }
      if (pathname === '/admin/top/hide') {
        if (identity.owner !== true) throw new BookingError('auth', 403);
        const result = await setHidden(store, uid, await body(request), now());
        if (!result) throw new BookingError('invalid', 400);
        board = null;
        return response(result);
      }
      if (pathname === '/admin/review') {
        if (identity.owner !== true) throw new BookingError('auth', 403);
        const input = await body(request);
        return response(await reviewJourney(store, uid, input, now()));
      }
      if (pathname === '/data-removal') {
        const input = await body(request);
        if (input.confirm !== true) throw new BookingError('invalid', 400);
        await store.removePassenger(uid);
        return response({ removed: true });
      }
      if (ticket) {
        const removal = await store.get('reservationUsers/' + uid);
        if (removal?.removing) throw new BookingError('notFound', 404);
        const ownerTicket = await store.get('reservationUsers/' + uid + '/tickets/' + ticket[1]);
        if (!ownerTicket) throw new BookingError('notFound', 404);
        return response(ownerTicket);
      }
      const input = await body(request);
      if (pathname === '/quote') {
        const itinerary = currentItinerary(await store.get(currentPath), now());
        const seat = selectedSeat(itinerary, input);
        const minutes = await filedMinutes(itinerary);
        const flightPath = 'reservationFlights/' + itinerary.id;
        const [bound, taken, settings] = await Promise.all([
          store.get(flightPath),
          store.get(flightPath + '/seats/' + seat.id),
          store.get(settingsPath),
        ]);
        checkLayout(itinerary, bound);
        if (taken) throw new BookingError('taken');
        return response(
          quoteFare(itinerary.departure, itinerary.arrival, seat, minutes, discountOf(settings)),
        );
      }
      const result = await reserve(store, uid, input, now, filedMinutes);
      availability = null;
      return response(result);
    } catch (error) {
      if (error instanceof ScheduleError) return response({ error: error.message }, 400);
      if (error instanceof BookingError) return response({ error: error.message }, error.status);
      if (['invalid', 'details', 'removing'].includes(error.message))
        return response({ error: error.message }, error.message === 'removing' ? 409 : 400);
      if (error.message === 'notFound') return response({ error: 'notFound' }, 404);
      return response({ error: 'unavailable' }, 503);
    }
  };
}

export default {
  fetch: bookingApi(),
  async scheduled(event, env) {
    const store = await connectFirestore(env);
    if (event.cron === PURGE_CRON) await store.purgeContacts(Date.now());
    else {
      const now = Date.now();
      const tracked = await trackFlight({ store, feed: readFeed, now });
      try {
        await settleSchedule({ store, now, observed: tracked !== 'skipped' });
      } finally {
        await creditNextTickets(store);
      }
    }
  },
};
