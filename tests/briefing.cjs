const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');
const { simbriefPlan } = require('./helpers/simbrief-plan.cjs');

// TCS-BRF-01 to 03: preparation of a flight with the plan of SimBrief (DA-FR-205 to 208).
(async () => {
  const world = await bookingWorld();
  const { PUBLIC_STATE } = await import('../booking-service/cabin-publication.js');
  const { readPlan, lastPlan, SimbriefError } = await import('../booking-service/simbrief.js');
  const at = (value) => Date.parse(value + ':00Z');
  const DEPARTURE = at('2027-01-10T14:00');
  const read = (w, id, user = 'owner') => w.call('/admin/briefing?flight=' + id, user);
  const send = (w, action, input, user = 'owner') =>
    w.call('/admin/briefing', user, { action, ...input });
  const answer = (w, options = {}) => {
    w.simbrief = async () =>
      readPlan(simbriefPlan({ now: w.now, departsAt: DEPARTURE, ...options }));
  };
  const ready = ({ data }) =>
    Object.fromEntries(data.checks.map(({ code, state }) => [code, state]));
  const prepared = async (input) => {
    const w = world();
    Object.assign(w.env, {
      CABIN_OCCUPANCY_SHADOW: 'true',
      CABIN_OCCUPANCY_PUBLIC: 'true',
      CABIN_OCCUPANCY_EPOCH: crypto.randomUUID(),
    });
    const control = (action, extra = {}) =>
      w.call('/admin/cabin-publication', 'owner', { action, confirm: true, ...extra });
    await control('prepare');
    const { revision } = (await w.call('/admin/cabin-publication', 'owner')).data;
    assert.equal(
      (await control('enable', { expectedRevision: revision, flights: [] })).data.ready,
      true,
    );
    const { id } = await w.publish(input);
    assert.equal((await send(w, 'pilot', { id, pilot: '123456' })).status, 200);
    return { w, id };
  };

  // TCS-BRF-01: the pilot, and who may ask.
  {
    const w = world();
    const { id } = await w.publish();
    for (const [user, status] of [
      ['anna', 403],
      ['', 401],
    ]) {
      assert.equal((await read(w, id, user)).status, status);
      for (const action of ['pilot', 'plan'])
        assert.equal((await send(w, action, { id, pilot: '1234' }, user)).status, status);
    }
    assert.equal((await send(w, 'plan', { id })).data.error, 'pilotMissing');
    for (const pilot of ['', 'x', '<b>', 'a'.repeat(41), 7])
      assert.equal((await send(w, 'pilot', { id, pilot })).data.error, 'pilot');
    assert.equal((await read(w, id)).data.pilot, '');
    for (const pilot of ['123456', 'Denis_7']) {
      const { data } = await send(w, 'pilot', { id, pilot: ` ${pilot} ` });
      assert.equal(data.pilot, pilot);
    }
    assert.equal((await read(w, 'pilot')).status, 400);
    assert.equal((await read(w, crypto.randomUUID())).data.error, 'notFound');
  }

  // TCS-BRF-02: the plan and its failures.
  {
    const { w, id } = await prepared();
    answer(w);
    const beforePlan = await w.store.get(PUBLIC_STATE);
    const { data, status } = await send(w, 'plan', { id });
    assert.notEqual((await w.store.get(PUBLIC_STATE)).revision, beforePlan.revision);
    assert.equal(status, 200);
    const { takenAt, generatedAt, ...plan } = data.plan;
    assert.deepEqual([takenAt, generatedAt], [w.now, Math.floor(w.now / 1000) * 1000]);
    assert.deepEqual(plan, {
      units: 'kgs',
      departure: 'LIRN',
      arrival: 'EGLL',
      alternate: 'EGKK',
      aircraft: 'A321',
      registration: 'EI-DKO',
      route: 'TEKLA5A TEKLA M728 ELB UM728 BIG',
      altitude: 36_000,
      costIndex: 20,
      distance: 948,
      departsAt: DEPARTURE,
      blockMinutes: 170,
      passengers: 150,
      fuel: { ramp: 9120, burn: 6240 },
      weights: { zfw: [66_100, 73_800], tow: [74_900, 93_500], ldw: [68_700, 77_800] },
      pdf: 'https://www.simbrief.com/ofp/flightplans/LIRNEGLL_PDF_1799402700.pdf',
    });
    answer(w, { route: ['EGLL', 'KJFK'] });
    const other = await send(w, 'plan', { id });
    assert.deepEqual(other.data, { error: 'otherRoute', departure: 'EGLL', arrival: 'KJFK' });
    for (const code of ['user', 'down', 'unreadable']) {
      w.simbrief = async () => {
        throw new SimbriefError(code);
      };
      assert.equal((await send(w, 'plan', { id })).data.error, 'simbrief-' + code);
    }
    assert.deepEqual((await read(w, id)).data.plan, data.plan, 'the former plan stays');

    const shown = async () => {
      w.now += 61_000;
      return (await w.call('/schedule')).data.flights[0];
    };
    const flight = await shown();
    assert.equal(flight.arrivesAt, DEPARTURE + 170 * 60_000);
    assert.ok(!Object.hasOwn(flight, 'blockMinutes') && !JSON.stringify(flight).includes('TEKLA'));
    const edit = { ...{ id, date: '2027-01-10', time: '15:00', departure: 'LIRN' }, note: '' };
    const same = { ...edit, arrival: 'EGLL', aircraft: 'A321', status: 'published', callsign: '' };
    await w.admin('save', same);
    assert.equal((await shown()).arrivesAt, at('2027-01-10T17:50'));
    await w.admin('save', { ...same, aircraft: 'A320' });
    assert.equal((await shown()).arrivesAt, undefined);
    await w.admin('save', same);
    assert.equal((await shown()).arrivesAt, undefined, 'the time does not come back by itself');
    assert.ok(w.rows.has('flightBriefings/' + id));
    assert.equal((await w.admin('remove', { id })).data.error, 'published');
    await w.admin('save', { ...same, status: 'draft' });
    assert.equal((await w.admin('remove', { id })).status, 200);
    assert.ok(!w.rows.has('flightBriefings/' + id));
    assert.ok(w.rows.has('flightBriefings/pilot'));
  }
  {
    // The text of SimBrief: no alternate, pounds, a broken end, a foreign document.
    const base = { now: DEPARTURE - 3600_000, departsAt: DEPARTURE };
    const plan = readPlan(
      simbriefPlan({
        ...base,
        alternate: { icao_code: {} },
        params: { units: 'lbs' },
        files: { directory: 'https://evil.example/' },
      }),
    );
    assert.deepEqual([plan.alternate, plan.units, plan.pdf], ['', 'lbs', '']);
    for (const text of ['', '<html>', simbriefPlan(base).slice(0, 700)])
      assert.throws(() => readPlan(text));
  }
  {
    // The request to SimBrief itself.
    const real = globalThis.fetch;
    const asked = [];
    const reply = (status, text) => {
      globalThis.fetch = async (url) => {
        asked.push(new URL(url));
        return new Response(text, { status });
      };
    };
    try {
      reply(200, simbriefPlan({ now: DEPARTURE, departsAt: DEPARTURE }));
      assert.equal((await lastPlan('123456')).arrival, 'EGLL');
      await lastPlan('Denis 7');
      assert.deepEqual(
        asked.map(({ searchParams }) => [...searchParams]),
        [
          [
            ['userid', '123456'],
            ['json', '1'],
          ],
          [
            ['username', 'Denis 7'],
            ['json', '1'],
          ],
        ],
      );
      for (const [status, text, code] of [
        [400, '{"fetch":{"status":"Error: Unknown UserID"}}', 'user'],
        [502, '', 'down'],
        [200, '<html>', 'unreadable'],
      ]) {
        reply(status, text);
        await assert.rejects(lastPlan('1234'), { message: code });
      }
      globalThis.fetch = async () => {
        throw new TypeError('network');
      };
      await assert.rejects(lastPlan('1234'), { message: 'down' });
    } finally {
      globalThis.fetch = real;
    }
  }

  // TCS-BRF-03: the list.
  {
    const w = world();
    const plane = { registration: 'EI-DKO', aircraft: 'A321', location: 'LIRN' };
    await w.call('/admin/fleet', 'owner', { action: 'save', ...plane });
    const { id } = await w.publish({ airframe: 'EIDKO-A321' });
    await send(w, 'pilot', { id, pilot: '123456' });
    const all = [
      'time',
      'type',
      'passengers',
      'registration',
      'place',
      'weights',
      'fresh',
      'filed',
    ];
    const states = (state, but = {}) => ({
      ...Object.fromEntries(all.map((code) => [code, state])),
      ...but,
    });
    const empty = states('unknown', { place: 'ready', filed: 'notReady' });
    assert.deepEqual(ready(await read(w, id)), empty);
    const fare = async () => (await w.call('/availability?flight=' + id)).data.estimatedMinutes;
    const before = await fare();
    assert.ok(before > 0 && before !== 170);
    await w.buy('anna', id, '2A');
    await w.buy('marco', id, '12A');
    w.now = at('2027-01-10T11:00');
    answer(w);
    assert.deepEqual(ready(await send(w, 'plan', { id })), states('ready', { filed: 'notReady' }));
    assert.equal(await fare(), before);
    w.file();
    await w.minute();
    assert.deepEqual(ready(await read(w, id)), states('ready'));

    await w.call('/admin/fleet', 'owner', {
      ...{ action: 'save', id: 'EIDKO-A321', ...plane, location: 'EHAM' },
    });
    const late = { sched_out: String((DEPARTURE + 16 * 60_000) / 1000) };
    answer(w, {
      times: late,
      aircraft: { icaocode: 'A21N', reg: 'EI-XXX' },
      weights: { pax_count: '1', est_ldw: '77801' },
      params: { time_generated: String((w.now - 25 * 3600_000) / 1000) },
    });
    const bad = await send(w, 'plan', { id });
    assert.deepEqual(ready(bad), states('notReady', { filed: 'ready' }));
    const values = Object.fromEntries(bad.data.checks.map((item) => [item.code, item]));
    assert.deepEqual([values.passengers.plan, values.passengers.flight], [1, 2]);
    assert.deepEqual([values.place.plan, values.place.flight], ['EHAM', 'LIRN']);
  }
  {
    // A flight that has begun is not prepared any more.
    const { w, id } = await prepared();
    answer(w);
    await w.admin('end', { id, status: 'cancelled' });
    assert.equal((await send(w, 'plan', { id })).data.error, 'closed');
  }
  console.log('PASS: SimBrief plan, its failures, the list of readiness and the arrival time');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
