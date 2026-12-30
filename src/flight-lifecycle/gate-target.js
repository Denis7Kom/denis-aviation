import { awaitsDeparture, TELEMETRY_MAX_AGE } from './phase.js';

// Do not let the previous live record hide the next flight of the timetable.
export function gateTarget(live, flights, now) {
  const linked = live && flights.find(({ id, flight }) => id === live.id || flight === live.id);
  const terminal = ['completed', 'cancelled'].includes(linked?.status);
  if (!terminal && live?.status === 'active' && now - live.telemetryTime <= 10 * 60_000)
    return { flight: live, scheduled: false };
  if (!terminal && awaitsDeparture(live, now) && !live.boardingClosed)
    return { flight: live, scheduled: false };
  const next = flights
    .filter(
      ({ id, status, departsAt }) =>
        ['scheduled', 'published'].includes(status) &&
        departsAt >= now &&
        !(id === live?.id && ['completed', 'closed'].includes(live.status)),
    )
    .toSorted((a, b) => a.departsAt - b.departsAt)[0];
  if (next) return { flight: next, scheduled: true };
  // Preserve the existing close/review operation, and allow a fresh arrival gate correction.
  if (!terminal && ['active', 'uncertain'].includes(live?.status))
    return { flight: live, scheduled: false };
  if (live?.status === 'completed' && now - live.telemetryTime <= TELEMETRY_MAX_AGE)
    return { flight: live, scheduled: false };
  return { flight: null, scheduled: false };
}
