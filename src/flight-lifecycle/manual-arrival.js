const MINUTE = 60_000;
export const MAX_MANUAL_FLIGHT_DURATION = 24 * 60 * MINUTE;

// An operator enters whole UTC minutes; the server can also use its exact current time.
export function manualArrivalWindow(off, now) {
  const latest = off + MAX_MANUAL_FLIGHT_DURATION;
  return {
    min: (Math.floor(off / MINUTE) + 1) * MINUTE,
    max: Math.floor(Math.min(now, latest) / MINUTE) * MINUTE,
    required: now > latest,
  };
}
