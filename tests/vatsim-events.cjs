const assert = require('node:assert/strict');

// TCS-EVT-01: the calendar of VATSIM events.
(async () => {
  const { eventDays, eventTime, upcomingEvents } = await import('../src/events/calendar.js');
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
  // Calendar labels use UTC day boundaries, independent of the browser timezone.
  const range = (start, end) => ({ start: Date.parse(start), end: Date.parse(end) });
  const midnight = range('2026-12-31T23:00:00Z', '2027-01-01T01:00:00Z');
  const before = Date.parse('2026-12-31T22:00:00Z');
  const after = Date.parse('2027-01-01T00:30:00Z');
  for (const [locale, next, until] of [
    ['ru', '+1 день', 'до'],
    ['en', '+1 day', 'until'],
    ['it', '+1 giorno', 'fino al'],
  ]) {
    assert.equal(
      eventTime(range('2026-12-31T15:00:00Z', '2026-12-31T18:00:00Z'), before, locale),
      '15:00–18:00',
    );
    assert.equal(eventTime(midnight, before, locale), '23:00–01:00 (' + next + ')');
    assert.equal(
      eventTime(range('2026-12-31T23:00:00Z', '2027-01-01T00:00:00Z'), before, locale),
      '23:00–00:00 (' + next + ')',
    );
    assert.equal(
      eventTime(midnight, after, locale),
      (locale === 'it' ? 'fino alle' : until) + ' 01:00',
      'ongoing event grouped under today',
    );
    assert.equal(
      eventTime(range('2026-12-31T23:00:00+02:00', '2027-01-01T01:00:00+02:00'), before, locale),
      '21:00–23:00',
      'local midnight is not UTC midnight',
    );
    const long = range('2026-12-31T23:00:00Z', '2027-01-03T02:00:00Z');
    const end = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(long.end);
    assert.equal(eventTime(long, before, locale), '23:00–' + end + ', 02:00');
    const laterEnd = new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(long.end);
    assert.equal(eventTime(long, after, locale), until + ' ' + laterEnd + ', 02:00');
  }
  assert.equal(
    new Date(eventDays([midnight], before)[0].day).toISOString(),
    '2026-12-31T00:00:00.000Z',
  );
  assert.equal(
    new Date(eventDays([midnight], after)[0].day).toISOString(),
    '2027-01-01T00:00:00.000Z',
  );
  console.log('PASS: calendar of VATSIM events');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
