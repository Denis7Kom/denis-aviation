const MINUTE = 60_000;
export const MAX_MANUAL_FLIGHT_DURATION = 24 * 60 * MINUTE;

// An operator enters whole UTC minutes; the server can also use its exact current time.
export function manualArrivalWindow(off, now, estimate) {
  const latest = off + MAX_MANUAL_FLIGHT_DURATION;
  const min = (Math.floor(off / MINUTE) + 1) * MINUTE;
  const max = Math.floor(Math.min(now, latest) / MINUTE) * MINUTE;
  const minute = Math.floor(estimate / MINUTE) * MINUTE;
  return {
    min,
    max,
    required: now > latest,
    suggested: minute >= min && minute <= max ? minute : null,
  };
}
