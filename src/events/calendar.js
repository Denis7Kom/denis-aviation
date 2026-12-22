// Public events of the VATSIM network, prepared for the calendar (DA-FR-173).
export const EVENTS_URL = 'https://my.vatsim.net/api/v2/events/latest';

const text = (value, limit) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, limit) : '';

function eventLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'my.vatsim.net' ? url.href : null;
  } catch (_) {
    return null;
  }
}

// Current and coming events by start time. Controller examinations are not meant for guests.
export function upcomingEvents(payload, now) {
  if (!Array.isArray(payload?.data)) return null;
  return payload.data
    .filter((event) => event?.type !== 'Controller Examination')
    .map((event) => ({
      name: text(event?.name, 120),
      link: eventLink(event?.link),
      start: Date.parse(event?.start_time),
      end: Date.parse(event?.end_time),
      airports: (Array.isArray(event?.airports) ? event.airports : [])
        .map((airport) => airport?.icao)
        .filter((code) => typeof code === 'string' && /^[A-Z0-9]{4}$/.test(code)),
    }))
    .filter(({ name, link, start, end }) => name && link && start < end && end > now)
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

// Days in UTC. An event that has already started stands under today.
export function eventDays(events, now) {
  const dayOf = (time) => Math.floor(time / 86_400_000) * 86_400_000;
  const days = new Map();
  for (const event of events) {
    const day = dayOf(Math.max(event.start, now));
    days.set(day, [...(days.get(day) ?? []), event]);
  }
  return [...days].sort(([a], [b]) => a - b).map(([day, items]) => ({ day, items }));
}
