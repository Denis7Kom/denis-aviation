const assert = require('node:assert/strict');
const { memoryStore } = require('./memory-store.cjs');

// The real booking service with its minute task over documents in memory: one pilot, one feed, and
// a time that is moved by the test.
exports.bookingWorld = async () => {
  const { bookingApi } = await import('../../booking-service/worker.js');
  const { SCHEDULE_PATH, settleSchedule } = await import('../../booking-service/schedule.js');
  const { settleFleet } = await import('../../booking-service/fleet.js');
  const { settleLog } = await import('../../booking-service/flight-log.js');
  const { recordTrack } = await import('../../booking-service/flight-track.js');
  const { trackFlight } = await import('../../booking-service/tracker.js');
  const { filedRoute, vatsimPlan } = await import('../../booking-service/vatsim.js');
  const { creditNextTickets } = await import('../../booking-service/account.js');
  const { resolveCabinLayout } = await import('../../src/data/cabin-layouts.js');
  const { OWNER_CID } = await import('../../src/live-flight/state.js');
  const { airports } = require('../../booking-service/airport-coordinates.json');

  const MINUTE = 60_000;
  const at = (value) => Date.parse(value + ':00Z');
  const seatsOf = (type, identity) =>
    resolveCabinLayout(type, identity).sections.flatMap(({ rows }) =>
      rows.flatMap(({ blocks }) => blocks.flat()),
    );

  function world() {
    const store = memoryStore();
    const { rows } = store;
    const w = {
      store,
      rows,
      now: at('2027-01-08T10:00'),
      feed: { pilots: [], prefiles: [] },
      env: {},
    };
    const stamp = (value) => new Date(value).toISOString();
    const source = () => ({ general: { update_timestamp: stamp(w.now) }, ...w.feed });
    const api = bookingApi({
      connect: async () => store,
      authenticate: async (token) => ({
        uid: token,
        owner: token === 'owner',
        google: token !== 'mail',
      }),
      now: () => w.now,
      simbrief: async (pilot) => w.simbrief(pilot),
      where2fly: async (asked, key) => w.where2fly(asked, key),
      plan: (flight, now) => vatsimPlan({ readFeedData: async () => source() })(flight, now),
    });
    w.call = async (path, token, payload) => {
      const response = await api(
        new Request('https://booking.example' + path, {
          method: payload ? 'POST' : 'GET',
          headers: {
            ...(token ? { authorization: 'Bearer ' + token } : {}),
            ...(payload ? { 'content-type': 'application/json' } : {}),
          },
          body: payload ? JSON.stringify(payload) : undefined,
        }),
        w.env,
      );
      return { status: response.status, data: await response.json() };
    };
    w.admin = (action, input) => w.call('/admin/schedule', 'owner', { action, ...input });
    w.publish = async (input = {}) => {
      const flight = {
        date: '2027-01-10',
        time: '14:00',
        departure: 'LIRN',
        arrival: 'EGLL',
        aircraft: 'A321',
        callsign: 'SECRET1',
        note: 'private',
        status: 'published',
        ...input,
      };
      const known = (rows.get(SCHEDULE_PATH)?.flights ?? []).map(({ id }) => id);
      const { status, data } = await w.admin('save', flight);
      assert.equal(status, 200, JSON.stringify(data));
      return { ...flight, id: flight.id ?? data.flights.find(({ id }) => !known.includes(id)).id };
    };
    // The page: the scheme first, then the seat of this scheme.
    w.input = async (id, seat, first, extra = {}) => {
      w.now += 3000;
      const { status, data } = await w.call('/availability?flight=' + id);
      if (status !== 200)
        return { flight: id, operation: crypto.randomUUID(), refused: data.error };
      const { family, version, departure, arrival, aircraft } = data.itinerary;
      const { cabin } = seatsOf(aircraft, data.itinerary).find((item) => item.id === seat) ?? {};
      return {
        operation: crypto.randomUUID(),
        flight: id,
        family,
        version,
        departure,
        arrival,
        cabin,
        seat,
        first,
        last: 'Test',
        ...extra,
      };
    };
    w.buy = async (uid, id, seat, extra) =>
      w.call('/reservations', uid, await w.input(id, seat, uid, extra));
    w.tickets = async (uid) => (await w.call('/account', uid)).data.tickets;
    w.valid = async (uid) => (await w.tickets(uid)).filter(({ status }) => status !== 'cancelled');
    w.scheduled = (id) => rows.get(SCHEDULE_PATH).flights.find((flight) => flight.id === id);
    w.live = () => rows.get('liveFlight/current');
    const plan = (route) => ({
      departure: 'LIRN',
      arrival: 'EGLL',
      aircraft_short: 'A321',
      deptime: '1420',
      enroute_time: '0245',
      ...route,
    });
    w.file = (route) => {
      w.feed = {
        pilots: [],
        prefiles: [{ cid: OWNER_CID, callsign: 'DKO321', flight_plan: plan(route) }],
      };
    };
    w.fly = (airport, groundspeed, altitude, route) => {
      const [latitude, longitude] = airports[airport] ?? airport;
      w.logon ??= w.now - MINUTE;
      const pilot = {
        cid: OWNER_CID,
        callsign: 'DKO321',
        latitude,
        longitude,
        groundspeed,
        altitude,
        heading: 300,
        logon_time: stamp(w.logon),
        last_updated: stamp(w.now),
        flight_plan: plan(route),
      };
      w.feed = { pilots: [pilot], prefiles: [] };
    };
    w.offline = () => {
      w.feed = { pilots: [], prefiles: [] };
    };
    // The minute task of the service.
    w.minute = async (minutes = 1) => {
      for (let i = 0; i < minutes; i++) {
        w.now += MINUTE;
        for (const { last_updated: _, ...pilot } of w.feed.pilots)
          w.feed = { pilots: [{ ...pilot, last_updated: stamp(w.now) }], prefiles: [] };
        const tracked = await trackFlight({ store, now: w.now, feed: async () => source() });
        const observed = tracked !== 'skipped';
        await settleSchedule({ store, now: w.now, observed, filed: filedRoute(source()) });
        await creditNextTickets(store, 3, w.now);
        await settleFleet({ store, source: source(), now: w.now });
        await settleLog({ store, now: w.now });
        await recordTrack({ store, source: source(), now: w.now });
      }
    };
    w.complete = async (route = {}, to = 'EGLL', from = 'LIRN') => {
      const middle = airports[from].map((value, i) => (value + airports[to][i]) / 2);
      w.fly(from, 0, 200, route);
      await w.minute();
      w.fly(from, 15, 200, route);
      await w.minute();
      w.fly(middle, 430, 34_000, route);
      await w.minute(3);
      w.fly(
        airports[to].map((value) => value + 0.1),
        200,
        3000,
        { ...route, arrival: to },
      );
      await w.minute(2);
      w.fly(to, 0, 80, { ...route, arrival: to });
      await w.minute(8);
    };
    return w;
  }
  return world;
};
