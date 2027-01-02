import { resolveCabinLayout } from '../src/data/cabin-layouts.js';
import { skyclubSeatPrice } from '../src/data/skyclub-economy.js';
import { discountOf, skyclubDiscountOf, settingsPath } from './admin.js';
import { arrivesAt } from './connections.js';
import { estimatedMinutes, quoteFare } from './fare.js';
import { assign, FLEET_PATH } from './fleet.js';
import {
  SCHEDULE_PATH,
  listed,
  overlaps,
  readFlight,
  retainedBlockMinutes,
  scheduleCandidate,
  ScheduleError,
} from './schedule.js';

// Read-only owner preview of a new or unpublished draft/scheduled flight. This is
// not an availability or passenger quote and never reads bookings, seats or wallets.
export async function previewFlight(
  store,
  input,
  now,
  { legacyCabins = false, redemption = false } = {},
) {
  const value = readFlight(input, now);
  const airframe =
    typeof input.airframe === 'string' ? input.airframe.trim().replace(/\s+/g, ' ') : '';
  const [schedule, settings, fleet] = await Promise.all([
    store.get(SCHEDULE_PATH),
    store.get(settingsPath),
    ...(airframe ? [store.get(FLEET_PATH)] : []),
  ]);
  const flights = listed(schedule);
  const previous = scheduleCandidate(flights, input, value, now);
  if (
    previous &&
    (previous.status === 'published' || previous.wasPublic || previous.filedAt || previous.flight)
  )
    throw new ScheduleError('previewUnavailable');
  const retained = retainedBlockMinutes(previous, value);
  const blockMinutes =
    Number.isInteger(retained) && retained >= 1 && retained <= 1440 ? retained : undefined;
  const { flight, away } = assign(
    fleet,
    flights,
    { ...value, id: previous?.id ?? '', ...(blockMinutes ? { blockMinutes } : {}) },
    airframe,
  );
  const layout = resolveCabinLayout(value.aircraft, legacyCabins ? { version: 5 } : undefined);
  if (!layout) throw new ScheduleError('aircraft');
  const legacyMinutes = estimatedMinutes(value.departure, value.arrival);
  const minutes = blockMinutes ?? legacyMinutes;
  const discountPercent = discountOf(settings);
  const skyclubDiscountPercent = skyclubDiscountOf(settings);
  const classes = layout.sections.map(({ cabin, rows }) => {
    const seat = { cabin, attributes: [] };
    const fare = quoteFare(value.departure, value.arrival, seat, legacyMinutes, discountPercent);
    const sm =
      redemption && Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440
        ? skyclubSeatPrice(seat, minutes, 0, skyclubDiscountPercent)
        : null;
    return {
      cabin,
      seats: rows.flatMap(({ blocks }) => blocks.flat()).length,
      fareCents: fare?.fareCents ?? null,
      totalCents: fare?.totalCents ?? null,
      ...(redemption ? { baseSm: sm?.baseSm ?? null, sm: sm?.sm ?? null } : {}),
    };
  });
  return {
    departsAt: value.departsAt,
    arrivesAt: arrivesAt(flight),
    minutes,
    durationSource: blockMinutes ? 'briefing' : 'estimate',
    legacyMinutes,
    discountPercent,
    classes,
    layoutVersion: layout.version,
    ...(redemption ? { skyclubMinutes: minutes, skyclubDiscountPercent } : {}),
    overlap: overlaps(flight, flights),
    away,
    hasAirframe: Boolean(airframe),
    past: value.departsAt <= now,
  };
}
