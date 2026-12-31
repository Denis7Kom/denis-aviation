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

const DAY = 86_400_000;
const dayOf = (time) => Math.floor(time / DAY) * DAY;
const timeWords = {
  ru: { until: 'до', next: '+1 день' },
  en: { until: 'until', next: '+1 day' },
  it: { until: 'fino al', untilTime: 'fino alle', next: '+1 giorno' },
};

// The date column is the start day for future events and today for events already running.
// Express the end relative to that displayed UTC day, not the viewer's time zone.
export function eventTime({ start, end }, now, language) {
  const locale = Object.hasOwn(timeWords, language) ? language : 'ru';
  const words = timeWords[locale];
  const hour = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  });
  const startDay = dayOf(start);
  const endDay = dayOf(end);
  const shownDay = dayOf(Math.max(start, now));
  const datedEnd = () => {
    const yearChanged = new Date(end).getUTCFullYear() !== new Date(shownDay).getUTCFullYear();
    const date = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      ...(yearChanged ? { year: 'numeric' } : {}),
      timeZone: 'UTC',
    });
    return `${date.format(end)}, ${hour.format(end)}`;
  };
  const long = end - start >= DAY;
  if (startDay < shownDay || (long && start <= now))
    return endDay === shownDay
      ? `${words.untilTime ?? words.until} ${hour.format(end)}`
      : `${words.until} ${datedEnd()}`;
  if (startDay === endDay) return `${hour.format(start)}–${hour.format(end)}`;
  if (!long && endDay === startDay + DAY)
    return `${hour.format(start)}–${hour.format(end)} (${words.next})`;
  return `${hour.format(start)}–${datedEnd()}`;
}

// Days in UTC. An event that has already started stands under today.
export function eventDays(events, now) {
  const days = new Map();
  for (const event of events) {
    const day = dayOf(Math.max(event.start, now));
    days.set(day, [...(days.get(day) ?? []), event]);
  }
  return [...days].sort(([a], [b]) => a - b).map(([day, items]) => ({ day, items }));
}
