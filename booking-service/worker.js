import { walletHistoryEpoch } from './wallet-history.js';
import {
  publicationConfig,
  PUBLIC_STATE,
  publicCabinPath,
  validControl,
  cabinHandshake,
  publicationControl,
  forcePublicProjection,
  emptyPublicBackfill,
} from './cabin-publication.js';
import {
  occupancyPath,
  backfillOccupancy,
  occupancyDelta,
  occupancyEnabled,
  withCabinOccupancy,
} from './cabin-occupancy.js';
import { monitoringDetails, quotaMonitoring } from './monitoring.js';
import {
  claimTerminalRequests,
  deleteClaimedRequests,
  requestRetentionPreview,
} from './request-retention.js';
import { adjustWallet, adjustmentHistoryQuery, readAdjustmentWallet } from './wallet-adjustment.js';
import { claimDailySpin } from './daily-spin.js';
import {
  changeSeatHold,
  flownEvidence,
  priceToken,
  redemptionEnabled,
  redemptionQuote,
  reserveSkyMiles,
  settleSkyMiles,
} from './skyclub-booking.js';
import { readTemplates, saveTemplate } from './flight-templates.js';
import { previewFlight } from './schedule-preview.js';
import { cabinSeats, passengerCabin } from './passenger-cabin.js';
import { skyclubSeatPrice } from '../src/data/skyclub-economy.js';
import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { TELEMETRY_MAX_AGE, phasePermitsBooking } from '../src/flight-lifecycle/phase.js';
import { estimatedMinutes, quoteFare, supportsRoute } from './fare.js';
import { dailyHours } from './pilot-hours.js';
import {
  currentTicket,
  departureOf,
  openForBooking,
  scheduledItinerary,
  seatCollection,
  settleCabinChanges,
} from './prebooking.js';
import { CREDITS_PATH, trackFlight } from './tracker.js';
import { CABIN_DETAIL_POLICY } from '../src/data/policy-version.js';
import { filedRoute, readFeed, vatsimPlan } from './vatsim.js';
import {
  rankTop,
  rankingDirtyWrite,
  refreshPublicEntry,
  retryDirtyRankings,
  skyclubRanking,
} from './ranking.js';
import { readPilotHistory } from '../src/live-flight/pilot-history.js';
import { firestore, readTogether } from './firestore.js';
import {
  bookingBuild,
  capacityFailure,
  ProviderError,
  reportFailure,
  createReadMeter,
} from './diagnostics.js';
import { creditProgress } from './credit-progress.js';
import { googleAccessToken, lookupIdentity } from './google.js';
import {
  SCHEDULE_PATH,
  ScheduleError,
  cancelTicket,
  endFlight,
  listed,
  planOf,
  ownSchedule,
  publicSchedule,
  removeFlight,
  saveFlight,
  savePlannedGates,
  settleSchedule,
  ownFlights,
} from './schedule.js';
import { castVote, manageVote, ownChoice, ownerVote, publicVote } from './vote.js';
import { briefing, savePilot, takePlan } from './briefing.js';
import { findRoutes } from './route-finder.js';
import { lastPlan } from './simbrief.js';
import { searchAirports } from './where2fly.js';
import { FLEET_PATH, publicFleet, removeAircraft, saveAircraft, settleFleet } from './fleet.js';
import { STATE_PATH, readLog, saveLogged, settleLog } from './flight-log.js';
import { readEconomy, saveRates } from './economy.js';
import {
  fillChecklist,
  listChecklists,
  readChecklist,
  released,
  releasedFlight,
  CHECKLIST_PATH,
  sheetsOf,
} from './checklist.js';
import {
  STAFF_PATH,
  answerInvitation,
  decideRequest,
  forgetMember,
  manageStaff,
  memberOf,
  openRequests,
  permits,
  readStaff,
} from './staff.js';
import { RIGHTS } from '../src/data/rights.js';
import { readTrack, recordTrack, recorded } from './flight-track.js';
import { departureGate } from '../src/flight-lifecycle/gate.js';
import {
  discountOf,
  skyclubDiscountOf,
  ownerPurchaseNoticesOf,
  flightManual,
  manifest,
  manifestOverview,
  passengers,
  saveFlightManual,
  saveSettings,
  setHidden,
  settingsPath,
} from './admin.js';
import {
  accountData,
  acceptPolicy,
  creditCompletedFlight,
  creditNextTickets,
  reconcileAccount,
  reviewJourney,
  setNickname,
  setSkyClubRanking,
  ticketOwnership,
} from './account.js';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const currentPath = 'liveFlight/current';
const contactDays = 30;
// Must match booking-service/wrangler.jsonc; every other schedule follows the flight.
export const PURGE_CRON = '23 3 * * *';
// What the minute task looks at even when there is no flight (DA-NFR-011).
const MINUTE_PATHS = [currentPath, SCHEDULE_PATH, CREDITS_PATH, FLEET_PATH, STATE_PATH];

class BookingError extends Error {
  constructor(code, status = 409) {
    super(code);
    this.status = status;
  }
}

function flightId(value) {
  if (!uuid.test(value ?? '')) throw new BookingError('invalid', 400);
  return value;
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

// The live flight under its usual rules. As a flight of the schedule it keeps its planned time.
async function liveOffer(live, own, now, filedMinutes) {
  // A flight that is not public is never sold, whatever is filed (DA-FR-330).
  if (own && !['published', 'departed'].includes(own.status)) throw new BookingError('closed');
  const itinerary = currentItinerary(live, now);
  const minutes = await filedMinutes(itinerary);
  const planned = own
    ? { departsAt: departureOf(own, live), scheduled: true }
    : live.departsAt
      ? { departsAt: live.departsAt }
      : {};
  return { itinerary: { ...itinerary, ...planned }, minutes, open: phasePermitsBooking, of: live };
}

// A plan that waits, or an aircraft whose connection was lost at the stand: the schedule sells the
// flight on as before the plan (DA-FR-188, 392).
const standing = (live, now) =>
  live?.status === 'planned' ||
  (['active', 'uncertain'].includes(live?.status) &&
    !live.blockOffAt &&
    now - live.telemetryTime > TELEMETRY_MAX_AGE);

const scheduledOffer = (flight) => ({
  itinerary: scheduledItinerary(flight),
  minutes: estimatedMinutes(flight.departure, flight.arrival),
  estimated: true,
  ...(flight.blockMinutes ? { plannedMinutes: flight.blockMinutes } : {}),
  open: openForBooking,
  of: flight,
});

// The flight that sells tickets under this id: the live flight with a filed plan, otherwise a
// published flight before its departure (DA-FR-188, 189).
async function offer(id, live, flights, now, filedMinutes, ready = new Set()) {
  // The release closes the sale (DA-FR-335).
  if (ready.has(id || live?.id)) {
    if (id) throw new BookingError('closed');
    return offer(
      '',
      null,
      flights.filter((flight) => !ready.has(flight.id)),
      now,
      filedMinutes,
    );
  }
  const own = flights.find((flight) => flight.id === (id || live?.id));
  if (id && id !== live?.id) {
    if (!openForBooking(own, now)) throw new BookingError('closed');
    return scheduledOffer(own);
  }
  try {
    return await liveOffer(live, own, now, filedMinutes);
  } catch (error) {
    if (!(error instanceof BookingError)) throw error;
    // A withdrawn plan gives the flight back to the schedule; a moved aircraft or a filed type
    // without a cabin does not.
    const filed = error.message === 'unsupported' && (await filedMinutes(live).catch(() => 0));
    const waiting = standing(live, now) && !filed && openForBooking(own, now) ? own : null;
    const next = id
      ? waiting
      : flights
          .filter((flight) => openForBooking(flight, now) && !ready.has(flight.id))
          .filter((flight) => flight === waiting || flight.id !== live?.id)
          .sort((a, b) => a.departsAt - b.departsAt)[0];
    if (!next) throw error;
    return scheduledOffer(next);
  }
}

// The flights to choose from above the scheme.
function choice({ itinerary }, live, flights, now, ready) {
  const { id, departsAt = 0, departure, arrival, aircraft } = itinerary;
  const others = flights
    .filter((flight) => flight.id !== id && !ready.has(flight.id))
    .filter((flight) =>
      flight.id === live?.id
        ? flight.status === 'published' &&
          (phasePermitsBooking(live, now) || (standing(live, now) && openForBooking(flight, now)))
        : openForBooking(flight, now),
    )
    .map((flight) => ({
      id: flight.id,
      departsAt: flight.departsAt,
      departure: flight.departure,
      arrival: flight.arrival,
      aircraft: flight.aircraft,
    }));
  // A live flight outside the schedule stays in the list when another flight is open.
  const alone = live && live.id !== id && !flights.some((flight) => flight.id === live.id);
  if (alone && phasePermitsBooking(live, now))
    others.push({
      id: live.id,
      departsAt: live.departsAt ?? 0,
      departure: live.departure,
      arrival: live.arrival,
      aircraft: live.aircraft,
    });
  return [{ id, departsAt, departure, arrival, aircraft }, ...others].sort(
    (a, b) => a.departsAt - b.departsAt,
  );
}

const fare = ({ itinerary, minutes, estimated }, seat, settings) => ({
  ...quoteFare(itinerary.departure, itinerary.arrival, seat, minutes, discountOf(settings)),
  ...(estimated ? { estimated } : {}),
});

function checkLayout(itinerary, bound) {
  if (bound?.replacing) throw new BookingError('cabinChanging');
  if (
    bound &&
    ['family', 'version', 'departure', 'arrival'].some((key) => bound[key] !== itinerary[key])
  )
    throw new BookingError('changed');
}

function bindSale(sale, bound, legacyCabins) {
  const { itinerary } = sale;
  if (!bound?.replacing) {
    const identity = bound ?? (legacyCabins ? { version: 5 } : itinerary);
    const layout = resolveCabinLayout(itinerary.aircraft, identity);
    if (!bound && !layout) throw new BookingError('unsupported');
    if (layout) {
      itinerary.family = layout.family;
      itinerary.version = layout.version;
    }
  }
  checkLayout(itinerary, bound);
}

const ROLLOUT_SELECTION = 5;
const ROLLOUT_CANDIDATES = 20;
function rolloutCandidates(schedule, live, checklist, now) {
  const flights = listed(schedule);
  const alias = planOf(live, flights)?.id;
  const signed = new Set(
    sheetsOf(checklist)
      .filter(({ signed }) => signed && !signed.void)
      .map(({ id }) => id),
  );
  // Treat any signed checklist conservatively, without reading its passenger manifest.
  return flights
    .filter(
      (flight) =>
        typeof flight.id === 'string' &&
        uuid.test(flight.id) &&
        openForBooking(flight, now) &&
        flight.id !== live?.id &&
        flight.id !== alias &&
        !(live?.id && flight.flight === live.id) &&
        !signed.has(flight.id),
    )
    .sort((a, b) => a.departsAt - b.departsAt || a.id.localeCompare(b.id));
}
async function verifyRollout(tx, config, input, time) {
  const [control, schedule, live, checklist] = await tx.get(
    PUBLIC_STATE,
    SCHEDULE_PATH,
    currentPath,
    CHECKLIST_PATH,
  );
  if (!validControl(control, config) || control.revision !== input.expectedRevision)
    throw new BookingError('changed');
  const candidates = rolloutCandidates(schedule, live, checklist, time);
  if (!input.flights.length && candidates.length) throw new BookingError('invalid', 400);
  const failed = [];
  for (const id of input.flights) {
    const planned = candidates.find((flight) => flight.id === id);
    if (!planned) {
      failed.push(id);
      continue;
    }
    const [bound, publicCabin, privateCabin] = await tx.get(
      'reservationFlights/' + id,
      publicCabinPath(id),
      occupancyPath(id),
    );
    try {
      const sale = scheduledOffer(planned);
      bindSale(sale, bound, config.legacy);
      const seats = await tx.list(seatCollection(id, bound?.seatGeneration), {
        limit: 1001,
        fields: ['__name__'],
      });
      const proof = cabinHandshake(
        config,
        { ...control, ready: true },
        publicCabin,
        privateCabin,
        bound,
        sale.itinerary,
        seats,
        time,
      );
      if (!proof || proof.expiresAt !== planned.departsAt) failed.push(id);
    } catch (error) {
      if (!(error instanceof BookingError)) throw error;
      failed.push(id);
    }
  }
  if (failed.length)
    return { result: { ready: control.ready, verified: false, failed }, writes: [] };
  const verified = await publicationControl(tx, config, 'enable');
  return {
    ...verified,
    result: { ...verified.result, verified: true, checked: input.flights.length },
  };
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
  const layout = resolveCabinLayout(itinerary.aircraft, itinerary);
  const section = layout?.sections.find(({ cabin }) => cabin === input.cabin);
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
    ...(input.shareCabin === true ? [true] : []),
    ...(typeof input.skyclubQuote === 'string' ? [input.skyclubQuote] : []),
    ...(typeof input.cabinPolicy === 'string' ? [input.cabinPolicy] : []),
  ];
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(normalized)),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function reserve(store, uid, input, now, filedMinutes, redemption, legacyCabins) {
  if (typeof input.operation !== 'string' || !uuid.test(input.operation))
    throw new BookingError('invalid', 400);
  const details = passenger(input);
  const sharing =
    input.cabinPolicy === CABIN_DETAIL_POLICY
      ? { cabinPolicy: CABIN_DETAIL_POLICY }
      : input.cabinPolicy === '2.12'
        ? { cabinInitials: true }
        : input.shareCabin === true
          ? { shareCabin: true }
          : {};
  const hash = await fingerprint(input, details);
  const reference = crypto.randomUUID();
  const userPath = 'reservationUsers/' + uid;
  const operationPath = userPath + '/operations/' + input.operation;
  const accountLock = userPath + '/flights/' + input.flight;
  if (!uuid.test(input.flight)) throw new BookingError('changed');

  const result = await store.transaction(async (tx) => {
    const [operation, live, removal, schedule] = await tx.get(
      operationPath,
      currentPath,
      userPath,
      SCHEDULE_PATH,
    );
    if (removal?.removing) throw new BookingError('removing');
    if (operation) {
      if (operation.hash !== hash) throw new BookingError('operation');
      const [ticket] = await tx.get(userPath + '/tickets/' + operation.reference);
      if (!ticket) throw new BookingError('notFound', 404);
      return { result: { ticket, established: false }, writes: [] };
    }

    const flights = listed(schedule);
    const sale = await offer(input.flight, live, flights, now(), filedMinutes);
    const { itinerary } = sale;
    const planned = flights.find(({ id }) => id === itinerary.id);
    if (await releasedFlight(tx, planned)) throw new BookingError('closed');
    const flightPath = 'reservationFlights/' + itinerary.id;
    const [bound, account, gates, settings, profile] = await tx.get(
      flightPath,
      accountLock,
      'liveFlightGates/' + itinerary.id,
      settingsPath,
      userPath + '/profile/current',
    );
    bindSale(sale, bound, legacyCabins);
    const seat = selectedSeat(itinerary, input);
    const seatPath = seatCollection(itinerary.id, bound?.seatGeneration) + '/' + seat.id;
    const [taken] = await tx.get(seatPath);
    // Printed on the ticket; the stand is unknown while nobody entered or observed it.
    const gate = departureGate(itinerary, gates, live);
    if (account) throw new BookingError('alreadyBooked');
    if (taken) throw new BookingError('taken');
    if (!sale.open(sale.of, now())) throw new BookingError('closed');
    const saved =
      typeof profile?.nickname === 'string' ? profile.nickname.trim().normalize('NFC') : '';
    if (saved && saved !== details.display) throw new BookingError('profileName', 409);
    if (!saved && details.display.length > 60) throw new BookingError('details', 400);
    const name = saved || details.display;

    const ticket = {
      reference,
      ...itinerary,
      ...(bound?.seatGeneration ? { seatGeneration: bound.seatGeneration } : {}),
      seat: seat.id,
      cabin: seat.cabin,
      attributes: seat.attributes,
      passenger: name,
      ...sharing,
      ...(gate ? { gate } : {}),
      ...fare(sale, seat, settings),
      confirmedAt: now(),
    };
    if (!redemption && input.skyclubQuote !== undefined) throw new BookingError('closed');
    const mileage = redemption
      ? await reserveSkyMiles(
          tx,
          uid,
          ticket,
          seat,
          sale,
          input,
          now(),
          skyclubDiscountOf(settings),
        )
      : [];
    const writes = [
      ...mileage,
      ...(await occupancyDelta(tx, itinerary.id, bound ?? itinerary, [seat.id], [], !bound)),
      tx.create(userPath + '/tickets/' + reference, ticket),
      tx.create(operationPath, { hash, reference }),
      tx.create(accountLock, { reference }),
      // The name is public on the scheme (DA-FR-178), the uid never leaves the service.
      tx.create(seatPath, { seat: seat.id, uid, name, reference, ...sharing }),
      tx.create('reservationBookings/' + reference, { uid, flight: itinerary.id }),
    ];
    if (!saved) {
      const path = userPath + '/profile/current';
      const value = { ...profile, nickname: name };
      writes.push(profile ? tx.update(path, value) : tx.create(path, value));
      writes.push(rankingDirtyWrite(tx, uid, removal));
    }
    if (!bound) writes.push(tx.create(flightPath, itinerary));
    if (details.email)
      writes.push(
        tx.create('reservationContacts/' + reference, {
          email: details.email,
          expiresAt: ticket.confirmedAt + contactDays * 86400_000,
        }),
      );
    return { result: { ticket, established: !saved }, writes };
  });
  if (result.established) await refreshPublicEntry(store, uid).catch(() => {});
  return result.ticket;
}

async function changeSkyClubSeat(store, uid, input, now, redemption) {
  if (!uuid.test(input.reference ?? '')) throw new BookingError('invalid', 400);
  const preview = input.action === 'quote';
  const accept = input.action === 'accept';
  if (
    !preview &&
    (!['change', 'accept'].includes(input.action) || !uuid.test(input.operation ?? ''))
  )
    throw new BookingError('invalid', 400);
  const root = 'reservationUsers/' + uid;
  const path = root + '/tickets/' + input.reference;
  const operationPath = root + '/operations/seat-' + input.operation;
  const key = JSON.stringify([input.reference, input.action, input.seat, input.skyclubQuote]);
  return store.transaction(async (tx) => {
    const [ticket, account, live, schedule, operation] = await tx.get(
      path,
      root,
      currentPath,
      SCHEDULE_PATH,
      operationPath,
    );
    if (!ticket?.skyclubPrice || account?.removing) throw new BookingError('notFound', 404);
    if (operation) {
      if (operation.key !== key) throw new BookingError('operation');
      return { result: operation.ticket, writes: [] };
    }
    const flights = listed(schedule);
    const planned = flights.find(({ id }) => id === ticket.id);
    const flightPath = 'reservationFlights/' + ticket.id;
    const [bound, lock] = await tx.get(flightPath, root + '/flights/' + ticket.id);
    const flown =
      planned?.flight ||
      bound?.completedFlight ||
      (planOf(live, flights)?.id === ticket.id ? live.id : ticket.id);
    const [record] = await tx.get('flightHistory/' + flown);
    const current = live?.id === flown ? live : null;
    if (
      lock?.reference !== ticket.reference ||
      ticket.status === 'cancelled' ||
      ['completed', 'cancelled'].includes(planned?.status) ||
      [record?.status, current?.status].some((value) => ['uncertain', 'closed'].includes(value)) ||
      flownEvidence(current, record)
    )
      throw new BookingError('closed');
    checkLayout(ticket, bound);
    const { skyclubOffer, ...next } = ticket;
    if (accept) {
      if (!skyclubOffer) throw new BookingError('changed');
      return {
        result: next,
        writes: [tx.update(path, next), tx.create(operationPath, { key, ticket: next })],
      };
    }
    if (!redemption) throw new BookingError('closed');
    const layout = resolveCabinLayout(ticket.aircraft, ticket);
    const seat = layout?.sections
      .flatMap(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()))
      .find(({ id }) => id === input.seat);
    if (!seat || seat.id === ticket.seat) throw new BookingError('seat', 400);
    const seats = seatCollection(ticket.id, bound?.seatGeneration);
    const oldSeat = seats + '/' + ticket.seat;
    const newSeat = seats + '/' + seat.id;
    const [holder, taken] = await tx.get(oldSeat, newSeat);
    if (taken || holder?.uid !== uid || holder.reference !== ticket.reference)
      throw new BookingError('taken');
    const prior = ticket.skyclubPrice;
    const price = {
      ...skyclubSeatPrice(
        seat,
        prior.plannedMinutes,
        prior.discountPercent,
        prior.adminDiscountPercent ?? 0,
      ),
      durationSource: prior.durationSource,
    };
    const quote = priceToken(price, ticket.reference, seat.id, prior.sm, ticket.seat);
    if (preview)
      return {
        result: { sm: price.sm, differenceSm: price.sm - prior.sm, skyclubQuote: quote },
        writes: [],
      };
    if (quote !== input.skyclubQuote) throw new BookingError('quoteChanged');
    Object.assign(next, {
      seat: seat.id,
      cabin: seat.cabin,
      attributes: seat.attributes,
      skyclubPrice: price,
    });
    const payment = await changeSeatHold(tx, uid, next, now);
    return {
      result: next,
      writes: [
        ...payment,
        ...(await occupancyDelta(tx, ticket.id, bound, [seat.id], [ticket.seat])),
        tx.delete(oldSeat),
        tx.create(newSeat, { ...holder, seat: seat.id }),
        tx.update(path, next),
        tx.create(operationPath, { key, ticket: next }),
      ],
    };
  });
}

export async function connectFirestore(env, observeRead) {
  if (!/^[a-z][a-z0-9-]{4,29}$/.test(env.FIREBASE_PROJECT ?? ''))
    throw new ProviderError('configuration');
  if (!env.BOOKING_SERVICE_EMAIL || !env.BOOKING_SERVICE_PRIVATE_KEY)
    throw new ProviderError('configuration');
  const token = await googleAccessToken(env).catch((error) => {
    throw error instanceof ProviderError ? error : new ProviderError('service-auth');
  });
  return firestore({ project: env.FIREBASE_PROJECT, token, observeRead });
}

export function bookingApi({
  connect = connectFirestore,
  authenticate = lookupIdentity,
  now = Date.now,
  plan = vatsimPlan(),
  simbrief = lastPlan,
  where2fly = searchAirports,
  history = readPilotHistory,
} = {}) {
  const availability = new Map();
  let board;
  let rankingCandidates;
  let manualCache = null;
  let scheduleCache = null;
  let fleetCache = null;
  let logCache = null;
  let voteCache = null;
  let hoursCache = null;
  // Registration is closed unless the trusted service reads a valid filed plan.
  const filedMinutes = async (itinerary) => {
    const minutes = await plan(itinerary, now());
    if (!Number.isInteger(minutes)) throw new BookingError('noPlan');
    return minutes;
  };
  // Is the plan of this live flight still filed?
  const filed = async (live) => Number.isInteger(await plan(live, now()));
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
    const { pathname, searchParams } = new URL(request.url);
    const meter = createReadMeter('api', pathname, request.method);
    const shadow = occupancyEnabled(env);
    const publication = publicationConfig(env);
    const connectStore = async () =>
      withCabinOccupancy(await connect(env, meter.record), shadow, publication);
    const wanted = searchParams.get('flight') ?? '';
    const skyclub = env.SKYCLUB_V2_ACCRUAL === 'true';
    const redemption = redemptionEnabled(env);
    const legacyCabins = env.CABIN_LAYOUT_V6 === 'false';
    const skyclubUI = skyclub && env.SKYCLUB_V2_UI === 'true';
    const dailySpin = skyclubUI && env.SKYCLUB_DAILY_SPIN === 'true';
    const historyEpoch = skyclubUI ? walletHistoryEpoch(env) : '';
    const manualSm = skyclub && env.SKYCLUB_MANUAL_SM === 'true';
    try {
      if (request.method === 'GET' && pathname === '/version') return response(bookingBuild);
      if (request.method === 'GET' && pathname === '/availability') {
        if (wanted && !uuid.test(wanted)) throw new BookingError('invalid', 400);
        for (const [id, { at }] of availability) if (now() - at >= 3000) availability.delete(id);
        // Legacy callers still poll every 15 seconds. Only a versioned opt-in for
        // an explicit canonical flight may incur the extra readiness/parity reads.
        const negotiate = publication && wanted && searchParams.get('events') === '1';
        const cacheKey = negotiate ? 'events:1:' + publication.epoch + ':' + wanted : wanted;
        if (availability.has(cacheKey)) return response(availability.get(cacheKey).value);
        const store = await connectStore();
        const control = negotiate ? await store.get(PUBLIC_STATE).catch(() => null) : null;
        const scheduleRead = store.get(SCHEDULE_PATH);
        const [live, schedule, ready] = await Promise.all([
          store.get(currentPath),
          scheduleRead,
          released(store, scheduleRead),
        ]);
        const flights = listed(schedule);
        const sale = await offer(wanted, live, flights, now(), filedMinutes, ready);
        const { itinerary } = sale;
        const flightPath = 'reservationFlights/' + itinerary.id;
        const canNegotiate =
          negotiate &&
          sale.estimated &&
          live?.id !== itinerary.id &&
          planOf(live, flights)?.id !== itinerary.id &&
          validControl(control, publication) &&
          control.ready;
        const publicCabin = canNegotiate
          ? await store.get(publicCabinPath(itinerary.id)).catch(() => null)
          : null;
        const privateCabin = publicCabin
          ? await store.get(occupancyPath(itinerary.id)).catch(() => undefined)
          : null;
        // A seat without a display name or passenger ID cannot expose an identity.
        const [[bound, seats], settings] = await Promise.all([
          store
            .get(flightPath)
            .then(async (bound) => [
              bound,
              await store.listDocuments(seatCollection(itinerary.id, bound?.seatGeneration), [
                'uid',
                'name',
              ]),
            ]),
          store.get(settingsPath),
        ]);
        bindSale(sale, bound, legacyCabins);
        const hidden = seats.some(({ name, uid }) => name && uid)
          ? await store.listDocuments('topHidden')
          : [];
        const events = publicCabin
          ? cabinHandshake(
              publication,
              control,
              publicCabin,
              privateCabin,
              bound,
              itinerary,
              seats,
              now(),
            )
          : null;
        const value = {
          itinerary,
          ...(events ? { events } : {}),
          ...cabinSeats(seats, hidden, true),
          discountPercent: discountOf(settings),
          ...(redemption
            ? {
                skyclubMinutes: sale.plannedMinutes ?? sale.minutes,
                skyclubAdminDiscountPercent: skyclubDiscountOf(settings),
              }
            : {}),
          ...(sale.estimated ? { estimatedMinutes: sale.minutes } : {}),
          flights: choice(sale, live, flights, now(), ready),
        };
        availability.set(cacheKey, { value, at: now() });
        return response(value);
      }

      if (request.method === 'GET' && pathname === '/flight-manual') {
        if (manualCache && now() - manualCache.at < 15_000) return response(manualCache.value);
        const value = await flightManual(await connectStore(), currentPath);
        manualCache = { value, at: now() };
        return response(value);
      }

      if (request.method === 'GET' && pathname === '/schedule') {
        if (scheduleCache && now() - scheduleCache.at < 30_000)
          return response(scheduleCache.value);
        const store = await connectStore();
        const scheduleRead = store.get(SCHEDULE_PATH);
        const [ready] = await Promise.all([released(store, scheduleRead), scheduleRead]);
        const value = await publicSchedule(store, now(), { ready, filed, scheduleRead });
        // Passengers see the mark and nothing else of the checklist (DA-FR-288).
        for (const flight of value.flights)
          if (flight.status === 'published' && ready.has(flight.id)) flight.released = true;
        scheduleCache = { value, at: now() };
        return response(value);
      }

      if (request.method === 'GET' && pathname === '/fleet') {
        if (fleetCache && now() - fleetCache.at < 60_000) return response(fleetCache.value);
        const value = publicFleet(await (await connectStore()).get(FLEET_PATH));
        fleetCache = { value, at: now() };
        return response(value);
      }

      if (request.method === 'GET' && pathname === '/log') {
        if (logCache && now() - logCache.at < 60_000) return response(logCache.value);
        const value = await readLog(await connectStore());
        logCache = { value, at: now() };
        return response(value);
      }

      if (request.method === 'GET' && pathname === '/pilot-hours') {
        if (!hoursCache || now() >= hoursCache.askAt)
          hoursCache = await dailyHours(await connectStore(), now(), history);
        const { askAt, ...value } = hoursCache;
        // A browser keeps the answer for an hour and does not come back on every page.
        headers['cache-control'] = 'public, max-age=3600';
        return value.pilotMinutes ? response(value) : response(null, 204);
      }

      if (request.method === 'GET' && pathname === '/vote') {
        if (voteCache && now() - voteCache.at < 30_000) return response(voteCache.value);
        const value = await publicVote(await connectStore(), now());
        voteCache = { value, at: now() };
        return response(value);
      }

      if (request.method === 'GET' && pathname === '/leaderboard') {
        if (skyclubUI) {
          const store = await connectStore();
          return response(
            await skyclubRanking(
              store,
              searchParams,
              now(),
              async () => {
                if (!rankingCandidates || now() - rankingCandidates.at >= 60_000) {
                  const current = {
                    entries: store.listDocuments('publicPassengers'),
                    weeks: new Map(),
                    at: now(),
                  };
                  rankingCandidates = current;
                  current.entries.catch(() => {
                    if (rankingCandidates === current) rankingCandidates = null;
                  });
                }
                return rankingCandidates.entries;
              },
              async (key, load) => {
                const cache = rankingCandidates?.weeks;
                if (!cache) return load();
                if (!cache.has(key)) {
                  const pending = load().catch((error) => {
                    cache.delete(key);
                    throw error;
                  });
                  cache.set(key, pending);
                }
                return cache.get(key);
              },
            ),
          );
        }
        if (board && now() - board.at < 60_000) return response(board.value);
        const store = await connectStore();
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
          '/account/skyclub-ranking',
          '/account/daily-spin',
          '/account/consent',
          '/account/reconcile',
          '/account/ticket/cancel',
          '/account/ticket/seat',
          '/admin/review',
          '/admin/skyclub-wallet',
          '/admin/cabin-occupancy/backfill',
          '/admin/cabin-publication',
          '/admin/ticket/cancel',
          '/admin/fleet',
          '/admin/briefing',
          '/admin/log',
          '/admin/routes',
          '/admin/vote',
          '/admin/economy',
          '/admin/staff',
          '/admin/requests',
          '/admin/checklist',
          '/staff/invitation',
          '/vote',
          '/admin/top/hide',
          '/admin/flight-data',
          '/admin/settings',
          '/admin/schedule',
          '/admin/schedule-templates',
          '/admin/schedule-preview',
        ].includes(pathname);
      if (
        !submission &&
        !(
          request.method === 'GET' &&
          (ticket ||
            pathname === '/account' ||
            pathname === '/account/ownership' ||
            pathname === '/account/cabin' ||
            pathname === '/admin/health' ||
            pathname === '/admin/monitoring/details' ||
            pathname === '/admin/monitoring/quota' ||
            pathname === '/admin/request-retention/preview' ||
            pathname === '/admin/cabin-publication' ||
            pathname === '/admin/skyclub-wallet' ||
            pathname === '/admin/credit-status' ||
            pathname === '/admin/manifest' ||
            pathname === '/admin/settings' ||
            pathname === '/admin/schedule' ||
            pathname === '/admin/schedule-templates' ||
            pathname === '/admin/fleet' ||
            pathname === '/admin/briefing' ||
            pathname === '/admin/log' ||
            pathname === '/admin/vote' ||
            pathname === '/admin/economy' ||
            pathname === '/admin/staff' ||
            pathname === '/admin/access' ||
            pathname === '/admin/requests' ||
            pathname === '/admin/checklist' ||
            pathname === '/vote/mine' ||
            pathname === '/replay' ||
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
      const owner = identity.owner === true;
      if (pathname === '/admin/health') {
        if (!owner) throw new BookingError('denied', 403);
        try {
          // A single read; the document may legitimately not exist. Never return its contents.
          await (await connectStore()).get(currentPath);
          return response({ ...bookingBuild, datastore: 'ok' });
        } catch (error) {
          const diagnostic = reportFailure('health', error);
          return response({ ...bookingBuild, datastore: 'unavailable', diagnostic }, 503);
        }
      }
      if (pathname === '/admin/cabin-publication') {
        if (!owner) throw new BookingError('denied', 403);
        if (request.method === 'GET') {
          if (!publication)
            return response({
              configured: false,
              prepared: null,
              ready: null,
              flights: [],
              more: false,
            });
          const store = await connectStore();
          const [control, schedule, live, checklist] = await Promise.all([
            store.get(PUBLIC_STATE),
            store.get(SCHEDULE_PATH),
            store.get(currentPath),
            store.get(CHECKLIST_PATH),
          ]);
          const prepared = validControl(control, publication);
          const candidates = rolloutCandidates(schedule, live, checklist, now());
          return response({
            configured: true,
            prepared,
            ready: prepared && control.ready,
            revision: prepared ? control.revision : null,
            flights: candidates
              .slice(0, ROLLOUT_CANDIDATES)
              .map(({ id, departure, arrival, aircraft, departsAt }) => ({
                id,
                departure,
                arrival,
                aircraft,
                departsAt,
              })),
            more: candidates.length > ROLLOUT_CANDIDATES,
          });
        }
        if (!publication) throw new BookingError('closed');
        const input = await body(request);
        if (
          !['prepare', 'enable', 'revoke', 'backfill'].includes(input?.action) ||
          input.confirm !== true
        )
          throw new BookingError('invalid', 400);
        if (
          input.action === 'enable' &&
          (!Array.isArray(input.flights) ||
            input.flights.length > ROLLOUT_SELECTION ||
            !input.flights.every((id) => typeof id === 'string' && uuid.test(id)) ||
            new Set(input.flights).size !== input.flights.length ||
            typeof input.expectedRevision !== 'string' ||
            !uuid.test(input.expectedRevision))
        )
          throw new BookingError('invalid', 400);
        const store = await connectStore();
        if (input.action === 'enable') {
          const result = await store.transaction((tx) =>
            verifyRollout(tx, publication, input, now()),
          );
          if (result.verified) availability.clear();
          return response(result);
        }
        if (input.action !== 'backfill') {
          const result = await store.transaction((tx) =>
            publicationControl(tx, publication, input.action),
          );
          availability.clear();
          return response(result);
        }
        if (typeof input.flight !== 'string') throw new BookingError('invalid', 400);
        const id = flightId(input.flight);
        const result = await store.transaction(async (tx) => {
          const [control, bound, live, schedule] = await tx.get(
            PUBLIC_STATE,
            'reservationFlights/' + id,
            currentPath,
            SCHEDULE_PATH,
          );
          const planned = listed(schedule).find((f) => f.id === id);
          if (
            !validControl(control, publication) ||
            !openForBooking(planned, now()) ||
            bound?.replacing ||
            live?.id === id ||
            planOf(live, listed(schedule))?.id === id ||
            (live?.id && planned?.flight === live.id) ||
            (await releasedFlight(tx, planned))
          )
            return { result: { ready: false }, writes: [] };
          const seats = await tx.list(seatCollection(id, bound?.seatGeneration), {
            limit: 1001,
            fields: ['__name__'],
          });
          if (!bound) {
            if (seats.length) return { result: { ready: false }, writes: [] };
            return { result: { ready: emptyPublicBackfill(tx, planned), count: 0 }, writes: [] };
          }
          const build = await backfillOccupancy(tx, id, bound, seats);
          if (build.projection) forcePublicProjection(tx, id, build.projection, planned.departsAt);
          return build;
        });
        availability.clear();
        return response(result);
      }
      if (pathname === '/admin/cabin-occupancy/backfill') {
        if (!owner) throw new BookingError('denied', 403);
        if (!shadow) throw new BookingError('closed');
        const input = await body(request);
        if (typeof input?.flight !== 'string') throw new BookingError('invalid', 400);
        const id = flightId(input.flight);
        const store = await connectStore();
        const result = await store.transaction(async (tx) => {
          const [bound, live, schedule] = await tx.get(
            'reservationFlights/' + id,
            currentPath,
            SCHEDULE_PATH,
          );
          const flights = listed(schedule);
          const planned = flights.find((flight) => flight.id === id);
          if (!bound || bound.replacing || (await releasedFlight(tx, planned)))
            return { result: { ready: false }, writes: [] };
          const sale = await offer(id, live, flights, now(), filedMinutes);
          bindSale(sale, bound, legacyCabins);
          if (sale.itinerary.id !== id || !sale.open(sale.of, now()))
            throw new BookingError('closed');
          const seats = await tx.list(seatCollection(id, bound.seatGeneration), {
            limit: 1001,
            fields: ['__name__'],
          });
          return backfillOccupancy(tx, id, bound, seats);
        });
        return response(result);
      }
      if (pathname === '/admin/request-retention/preview') {
        if (!owner) throw new BookingError('denied', 403);
        if (env.REQUEST_RETENTION_PREVIEW !== 'true') return response({ configured: false });
        return response(await requestRetentionPreview(await connectStore(), now()));
      }
      if (pathname === '/admin/monitoring/quota') {
        if (!owner) throw new BookingError('denied', 403);
        return response(await quotaMonitoring(env, now()));
      }
      if (pathname === '/admin/monitoring/details') {
        if (!owner) throw new BookingError('denied', 403);
        return response(await monitoringDetails(await connectStore(), now()));
      }
      if (pathname === '/admin/credit-status') {
        if (!owner) throw new BookingError('auth', 403);
        const id = flightId(wanted);
        return response(await creditProgress(await connectStore(), id, now()));
      }
      if (pathname === '/account/ownership') {
        const flights = searchParams.getAll('flight');
        if (!flights.length || flights.length > 30) throw new BookingError('invalid', 400);
        const ids = [...new Set(flights.map(flightId))];
        return response(await ticketOwnership(await connectStore(), uid, ids));
      }
      if (pathname === '/account/daily-spin') {
        if (!dailySpin) throw new BookingError('closed');
        const input = await body(request);
        return response(
          await claimDailySpin(await connectStore(), uid, input, now(), undefined, historyEpoch),
        );
      }
      if (pathname === '/admin/skyclub-wallet') {
        if (!owner) throw new BookingError('auth', 403);
        if (!manualSm) throw new BookingError('closed');
        if (request.method === 'GET') {
          const history = adjustmentHistoryQuery(searchParams);
          return response(
            await readAdjustmentWallet(await connectStore(), searchParams.get('id'), history),
          );
        }
        return response(await adjustWallet(await connectStore(), uid, await body(request), now()));
      }
      const store = await connectStore();
      const refresh =
        pathname === '/account/reconcile' && searchParams.get('include') === 'account';
      if (pathname === '/account' || refresh) {
        const snapshot = {};
        const result = refresh
          ? await reconcileAccount(store, uid, now(), skyclub, snapshot, historyEpoch)
          : null;
        const [data, staff] = await Promise.all([
          accountData(store, uid, now(), skyclubUI, dailySpin, snapshot, historyEpoch),
          store.get(STAFF_PATH),
        ]);
        const coming = data.tickets.filter((item) => item.scheduled && item.status !== 'cancelled');
        const ready = coming.length ? await released(store) : new Map();
        // The passenger sees who has released the own flight (DA-FR-322).
        for (const item of coming) {
          const signed = ready.get(item.id);
          if (signed)
            Object.assign(item, {
              released: true,
              releasedAt: signed.at,
              releasedBy: signed.name,
            });
        }
        const account = { ...data, owner, staff: Boolean(memberOf(staff, uid)) };
        return response(refresh ? { ...result, account } : account);
      }
      if (pathname === '/account/cabin') {
        if (!uuid.test(wanted)) throw new BookingError('invalid', 400);
        const [live, schedule] = await Promise.all([
          store.get(currentPath),
          store.get(SCHEDULE_PATH),
        ]);
        const flights = listed(schedule);
        const when = now();
        const cabin = await passengerCabin(store, uid, wanted, live, flights, when, async (id) => {
          try {
            await offer(
              id,
              live,
              flights,
              when,
              filedMinutes,
              await released(store, Promise.resolve(schedule)),
            );
            return true;
          } catch (error) {
            if (error instanceof BookingError) return false;
            throw error;
          }
        });
        if (!cabin) throw new BookingError('notFound', 404);
        return response(cabin);
      }
      if (pathname === '/staff/invitation')
        return response(await answerInvitation(store, identity, await body(request), now()));
      // The one gate of «Админка» (DA-FR-282): the owner, or a member of the staff with the right.
      const member =
        !owner && pathname.startsWith('/admin/')
          ? memberOf(await store.get(STAFF_PATH), uid)
          : undefined;
      if (pathname === '/admin/access') {
        if (!owner && !member) throw new BookingError('auth', 403);
        return response(
          owner ? { owner, rights: RIGHTS } : { owner, name: member.name, rights: member.rights },
        );
      }
      if (pathname.startsWith('/admin/') && !owner && !permits(member, request.method, pathname))
        throw new BookingError('auth', 403);
      if (pathname === '/admin/staff') {
        if (request.method === 'GET') return response(await readStaff(store, now()));
        return response(await manageStaff(store, uid, await body(request), now()));
      }
      if (pathname === '/admin/requests') {
        if (request.method === 'GET') return response(await openRequests(store));
        return response(
          await decideRequest(
            store,
            uid,
            await body(request),
            now(),
            env.REQUEST_EVENT_SHADOW === 'true',
          ),
        );
      }
      if (pathname === '/admin/checklist') {
        if (request.method === 'GET')
          return response(
            wanted
              ? await readChecklist(store, flightId(wanted), now())
              : await listChecklists(store),
          );
        const input = await body(request);
        flightId(input.id);
        const by = owner
          ? { uid, name: 'Denis Komarov', rights: RIGHTS }
          : { uid, name: member.name, rights: member.rights };
        const result = await fillChecklist(store, by, input, now());
        if (input.action !== 'save') {
          scheduleCache = null;
          availability.clear();
        }
        return response(result);
      }
      if (pathname === '/account/ticket/seat') {
        const input = await body(request);
        const result = await changeSkyClubSeat(store, uid, input, now(), redemption);
        if (input.action !== 'quote') availability.clear();
        return response(result);
      }
      if (pathname === '/account/ticket/cancel') {
        const result = await cancelTicket(store, uid, await body(request), now(), true);
        availability.clear();
        return response(result);
      }
      if (pathname === '/account/reconcile')
        return response(await reconcileAccount(store, uid, now(), skyclub));
      if (pathname === '/account/consent') {
        const input = await body(request);
        return response(await acceptPolicy(store, uid, input.version, now()));
      }
      if (pathname === '/account/skyclub-ranking') {
        if (!skyclubUI) throw new BookingError('closed');
        const input = await body(request);
        const result = await setSkyClubRanking(store, uid, input.enabled, now());
        rankingCandidates = null;
        return response(result);
      }
      if (pathname === '/account/profile') {
        const input = await body(request);
        const result = await setNickname(store, uid, input.nickname, input.action === 'rename');
        board = null;
        rankingCandidates = null;
        return response(result);
      }
      if (pathname === '/admin/manifest') {
        if (searchParams.get('view') === 'upcoming') {
          const manifests = await manifestOverview(store, currentPath, now());
          return response({
            manifests: owner ? manifests : manifests.map((aboard) => ({ ...aboard, open: false })),
          });
        }
        const aboard = await manifest(store, currentPath, wanted);
        // Only the owner can cancel a ticket (DA-FR-283).
        return response(owner ? aboard : { ...aboard, open: false });
      }
      if (pathname === '/admin/passengers') {
        return response({ ...(await passengers(store)), ...(manualSm ? { manualSm: true } : {}) });
      }
      if (pathname === '/admin/flight-data') {
        const result = await saveFlightManual(store, uid, await body(request), now(), currentPath);
        if (!result) throw new BookingError('invalid', 400);
        manualCache = null;
        return response(result);
      }
      if (pathname === '/admin/settings') {
        if (request.method === 'GET') {
          const settings = await store.get(settingsPath);
          return response({
            discountPercent: discountOf(settings),
            skyclubDiscountPercent: skyclubDiscountOf(settings),
            ownerPurchaseNotices: ownerPurchaseNoticesOf(settings),
          });
        }
        const result = await saveSettings(store, uid, await body(request), now());
        if (!result) throw new BookingError('invalid', 400);
        availability.clear();
        return response(result);
      }
      if (pathname === '/admin/schedule-templates') {
        if (!owner) throw new BookingError('auth', 403);
        return response(
          request.method === 'GET'
            ? await readTemplates(store)
            : await saveTemplate(store, await body(request), now()),
        );
      }
      if (pathname === '/admin/schedule-preview') {
        if (!owner) throw new BookingError('auth', 403);
        return response(
          await previewFlight(store, await body(request), now(), { legacyCabins, redemption }),
        );
      }
      if (pathname === '/admin/schedule') {
        if (request.method === 'GET') return response(await ownSchedule(store, now()));
        const input = await body(request);
        if (input?.action === 'gates') {
          if (!owner) throw new BookingError('auth', 403);
          flightId(input.id);
          return response(await savePlannedGates(store, uid, input, now()));
        }
        const run = { save: saveFlight, end: endFlight, remove: removeFlight };
        if (!Object.hasOwn(run, input?.action)) throw new BookingError('invalid', 400);
        const result = await run[input.action](store, uid, input, now(), { filed });
        if (input.action === 'end' && input.status === 'completed') {
          const completed = result.flights.find(({ id }) => id === input.id);
          if (completed?.flight)
            await creditCompletedFlight(
              store,
              completed.flight,
              completed.id,
              now(),
              skyclub,
            ).catch(() => {});
        }
        scheduleCache = null;
        availability.clear();
        return response({ ...result, flights: await ownFlights(store, result.flights, now()) });
      }
      if (pathname === '/admin/fleet') {
        if (request.method === 'GET') return response(publicFleet(await store.get(FLEET_PATH)));
        const input = await body(request);
        const run = { save: saveAircraft, remove: removeAircraft };
        if (!Object.hasOwn(run, input?.action)) throw new BookingError('invalid', 400);
        const result = await run[input.action](store, uid, input, now());
        fleetCache = null;
        logCache = null;
        return response(result);
      }
      if (pathname === '/admin/log') {
        const result =
          request.method === 'GET'
            ? await readLog(store)
            : await saveLogged(store, uid, await body(request), now());
        if (request.method === 'POST') logCache = null;
        const replays = await recorded(store);
        const flights = result.flights.map((flight) =>
          replays.has(flight.id) ? { ...flight, replay: true } : flight,
        );
        return response({ flights });
      }
      if (pathname === '/replay') {
        const track = await readTrack(store, { uid, owner: identity.owner }, wanted);
        if (!track) throw new BookingError('notFound', 404);
        return response(track);
      }
      if (pathname === '/vote/mine') return response(await ownChoice(store, uid));
      if (pathname === '/vote') {
        const result = await castVote(store, uid, await body(request), now());
        voteCache = null;
        return response(result);
      }
      if (pathname === '/admin/economy') {
        if (request.method === 'GET') return response(await readEconomy(store));
        return response(await saveRates(store, uid, await body(request), now()));
      }
      if (pathname === '/admin/vote') {
        if (request.method === 'GET') return response(await ownerVote(store, now()));
        const result = await manageVote(store, uid, await body(request), now());
        voteCache = null;
        return response(result);
      }
      if (pathname === '/admin/routes') {
        const search = (asked) => where2fly(asked, env.WHERE2FLY_KEY);
        return response(await findRoutes(store, await body(request), search));
      }
      if (pathname === '/admin/briefing') {
        if (request.method === 'GET')
          return response(await briefing(store, flightId(wanted), now()));
        const input = await body(request);
        flightId(input?.id);
        if (input?.action === 'pilot') await savePilot(store, uid, input, now());
        else if (input?.action === 'plan') await takePlan(store, uid, input, now(), simbrief);
        else throw new BookingError('invalid', 400);
        scheduleCache = null;
        return response(await briefing(store, input.id, now()));
      }
      if (pathname === '/admin/ticket/cancel') {
        const result = await cancelTicket(store, uid, await body(request), now());
        availability.clear();
        return response(result);
      }
      if (pathname === '/admin/top/hide') {
        const result = await setHidden(store, uid, await body(request), now());
        if (result && skyclubUI) await refreshPublicEntry(store, result.id, now());
        if (!result) throw new BookingError('invalid', 400);
        board = null;
        rankingCandidates = null;
        return response(result);
      }
      if (pathname === '/admin/review') {
        const input = await body(request);
        const result = await reviewJourney(store, uid, input, now(), skyclub);
        board = null;
        rankingCandidates = null;
        return response(result);
      }
      if (pathname === '/data-removal') {
        const input = await body(request);
        if (input.confirm !== true) throw new BookingError('invalid', 400);
        await store.removePassenger(uid, {
          cabinOccupancy: shadow,
          cabinPublication: Boolean(publication),
        });
        board = null;
        rankingCandidates = null;
        await forgetMember(store, uid, now());
        return response({ removed: true });
      }
      if (ticket) {
        const removal = await store.get('reservationUsers/' + uid);
        if (removal?.removing) throw new BookingError('notFound', 404);
        const ownerTicket = await store.get('reservationUsers/' + uid + '/tickets/' + ticket[1]);
        if (!ownerTicket) throw new BookingError('notFound', 404);
        if (!ownerTicket.scheduled) return response(ownerTicket);
        const [live, schedule] = await Promise.all([
          store.get(currentPath),
          store.get(SCHEDULE_PATH),
        ]);
        return response(currentTicket(ownerTicket, live, listed(schedule)));
      }
      const input = await body(request);
      if (pathname === '/quote') {
        const [live, schedule] = await Promise.all([
          store.get(currentPath),
          store.get(SCHEDULE_PATH),
        ]);
        if (!uuid.test(input.flight)) throw new BookingError('changed');
        const sale = await offer(input.flight, live, listed(schedule), now(), filedMinutes);
        const { itinerary } = sale;
        const flightPath = 'reservationFlights/' + itinerary.id;
        const bound = await store.get(flightPath);
        bindSale(sale, bound, legacyCabins);
        const seat = selectedSeat(itinerary, input);
        const [taken, settings] = await Promise.all([
          store.get(seatCollection(itinerary.id, bound?.seatGeneration) + '/' + seat.id),
          store.get(settingsPath),
        ]);
        if (taken) throw new BookingError('taken');
        const legacy = fare(sale, seat, settings);
        if (!redemption) return response(legacy);
        const { price, availableSm } = await redemptionQuote(
          store,
          uid,
          seat,
          sale,
          skyclubDiscountOf(settings),
        );
        return response({
          ...legacy,
          skyclubPrice: price,
          availableSm,
          skyclubQuote: priceToken(price, itinerary.id, seat.id),
        });
      }
      const result = await reserve(store, uid, input, now, filedMinutes, redemption, legacyCabins);
      availability.clear();
      return response(result);
    } catch (error) {
      if (error instanceof ScheduleError)
        return response({ error: error.message, ...error.details }, 400);
      if (error instanceof BookingError) return response({ error: error.message }, error.status);
      if (
        [
          'quoteChanged',
          'closed',
          'insufficientSm',
          'cabinChanging',
          'adjustmentConflict',
        ].includes(error?.message)
      )
        return response({ error: error.message }, 409);
      if (error?.message === 'profileName') return response({ error: 'profileName' }, 409);
      if (['invalid', 'details', 'removing'].includes(error?.message))
        return response({ error: error.message }, error.message === 'removing' ? 409 : 400);
      if (error?.message === 'notFound') return response({ error: 'notFound' }, 404);
      const diagnostic = reportFailure('api', error);
      // Public callers see only a coarse capacity signal; no extra reads or provider internals.
      if (capacityFailure(diagnostic)) {
        headers['x-booking-failure'] = 'capacity';
        if (origin) headers['access-control-expose-headers'] = 'X-Booking-Failure';
      }
      return response({ error: 'unavailable' }, 503);
    } finally {
      meter.report();
    }
  };
}

// Keep the evidence-dependent order, but do not let an external feed or a failed credit suppress
// independent maintenance. Log allowlisted provider codes, never raw errors or passenger data.
export async function runBookingMinute(
  store,
  now,
  {
    read = readFeed,
    track = trackFlight,
    schedule = settleSchedule,
    credit = creditNextTickets,
    fleet = settleFleet,
    log = settleLog,
    record = recordTrack,
    rank = retryDirtyRankings,
    settleMiles,
    settleCabins,
    readMeter,
  } = {},
) {
  const failures = [];
  async function attempt(stage, run) {
    readMeter?.stage(stage);
    try {
      return { ok: true, value: await run() };
    } catch (error) {
      reportFailure(stage, error);
      failures.push(stage);
      return { ok: false };
    }
  }
  const feed = await attempt('feed', read);
  const source = feed.value;
  const tracked = feed.ok
    ? await attempt('track', () => track({ store, feed: () => source, now }))
    : { ok: false };
  const observed = tracked.ok && tracked.value !== 'skipped';
  // With no new evidence, reconcile persisted arrivals but do not expire an unobserved departure.
  if (settleCabins) await attempt('cabin', () => settleCabins(store, now));
  const planned = await attempt('schedule', () =>
    schedule({ store, now, observed, filed: observed ? filedRoute(source) : '' }),
  );
  // A failed planner reconciliation can leave the observed id unlinked to a valid planned ticket.
  // Do not advance the credit cursor or the log before that prerequisite succeeds.
  if (planned.ok) {
    if (settleMiles) await attempt('miles', () => settleMiles(store, now));
    await attempt('credit', () => credit(store, 3, now));
  } else store.remainingReads?.([FLEET_PATH, currentPath, SCHEDULE_PATH]);
  // Existing fleet arrivals can still be settled from the archive, without assigning a new aircraft
  // from uncertain observations or an uncommitted planner update.
  const settled = await attempt('fleet', () =>
    fleet({ store, source: observed && planned.ok ? source : null, now }),
  );
  if (planned.ok && settled.ok) {
    // The log may need the schedule and fleet on a new arrival; only recording needs liveFlight.
    if (!observed) store.remainingReads?.([CREDITS_PATH, STATE_PATH, SCHEDULE_PATH, FLEET_PATH]);
    await attempt('log', () => log({ store, now }));
  }
  if (observed) {
    // If a log or fleet transaction invalidated the cache, recording reads just the live flight.
    store.remainingReads?.([currentPath]);
    await attempt('record', () => record({ store, source, now }));
  }
  // One indexed retry query every five minutes; normal ranking updates still happen immediately.
  if (Math.floor(now / 60_000) % 5 === 0) await attempt('ranking', () => rank(store, now));
  if (failures.length) throw new Error('Booking minute failed: ' + failures.join(', '));
}

export default {
  fetch: bookingApi(),
  async scheduled(event, env) {
    const meter = createReadMeter(event.cron === PURGE_CRON ? 'purge' : 'minute');
    let connected;
    try {
      connected = await connectFirestore(env, meter.record);
    } catch (error) {
      reportFailure('connect', error);
      throw new Error('Booking scheduled failed: connect');
    }
    try {
      if (event.cron === PURGE_CRON) {
        meter.stage('purge');
        try {
          await connected.purgeContacts(Date.now());
        } catch (error) {
          reportFailure('purge', error);
          throw new Error('Booking scheduled failed: purge');
        }
        if (env.REQUEST_RETENTION_CLAIM === 'true') {
          meter.stage('request-retention-claim');
          try {
            await claimTerminalRequests(connected, Date.now(), true);
          } catch (error) {
            reportFailure('request-retention-claim', error);
            throw new Error('Booking scheduled failed: request-retention-claim');
          }
        }
        if (
          env.REQUEST_RETENTION_DELETE === 'true' &&
          env.REQUEST_RETENTION_FCM_QUIESCED === 'true'
        ) {
          meter.stage('request-retention-delete');
          try {
            await deleteClaimedRequests(connected, Date.now(), true, true);
          } catch (error) {
            reportFailure('request-retention-delete', error);
            throw new Error('Booking scheduled failed: request-retention-delete');
          }
        }
      } else {
        await runBookingMinute(
          readTogether(
            withCabinOccupancy(connected, occupancyEnabled(env), publicationConfig(env)),
            MINUTE_PATHS,
            {
              retainReadOnly: true,
            },
          ),
          Date.now(),
          {
            readMeter: meter,
            ...(env.SKYCLUB_V2_SETTLEMENT === 'true'
              ? { settleMiles: settleSkyMiles, settleCabins: settleCabinChanges }
              : {}),
            credit: (store, limit, now) =>
              creditNextTickets(store, limit, now, env.SKYCLUB_V2_ACCRUAL === 'true'),
          },
        );
      }
    } finally {
      meter.report();
    }
  },
};
