const assert = require('node:assert/strict');

// TCS-EVT-01: the calendar of VATSIM events.
(async () => {
  const { eventDays, upcomingEvents } = await import('../src/events/calendar.js');
  const now = Date.parse('2026-12-22T17:10:00Z');
  const event = (name, start_time, end_time, extra = {}) => ({
    type: 'Event',
    name,
    link: 'https://my.vatsim.net/events/' + name.trim().toLowerCase(),
    airports: [{ icao: 'LFBO' }],
    start_time,
    end_time,
    ...extra,
  });
  const data = [
    event('Later', '2026-12-23T17:00:00.000000Z', '2026-12-23T20:00:00.000000Z'),
    event(' Now ', '2026-12-22T16:00:00.000000Z', '2026-12-22T19:00:00.000000Z', {
      airports: [{ icao: 'ORBI' }, { icao: '<b>' }, null],
    }),
    event('Days', '2026-12-20T23:00:00.000000Z', '2026-12-24T15:00:00.000000Z'),
    event('Past', '2026-12-22T14:00:00.000000Z', '2026-12-22T17:00:00.000000Z'),
    event('Exam', '2026-12-22T18:00:00.000000Z', '2026-12-22T19:00:00.000000Z', {
      type: 'Controller Examination',
    }),
    event('Foreign', '2026-12-22T18:00:00.000000Z', '2026-12-22T19:00:00.000000Z', {
      link: 'https://example.com/',
    }),
    event('Script', '2026-12-22T18:00:00.000000Z', '2026-12-22T19:00:00.000000Z', {
      link: 'javascript:alert(1)',
    }),
    event('Broken', 'soon', '2026-12-22T19:00:00.000000Z'),
    null,
  ];
  const events = upcomingEvents({ data }, now);
  assert.deepEqual(
    events.map(({ name }) => name),
    ['Days', 'Now', 'Later'],
  );
  assert.deepEqual(events[1].airports, ['ORBI']);
  assert.deepEqual(
    eventDays(events, now).map(({ day, items }) => [
      new Date(day).toISOString().slice(0, 10),
      items.map(({ name }) => name),
    ]),
    [
      ['2026-12-22', ['Days', 'Now']],
      ['2026-12-23', ['Later']],
    ],
  );
  assert.deepEqual(upcomingEvents({ data: [] }, now), []);
  assert.equal(upcomingEvents({ error: 'x' }, now), null);
  assert.equal(upcomingEvents(null, now), null);
  console.log('PASS: calendar of VATSIM events');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
