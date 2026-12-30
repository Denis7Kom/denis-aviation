const assert = require('node:assert/strict');
const { bookingWorld } = require('./helpers/booking-world.cjs');

// TCS-STAMP-01 to 05: the signed stamps of a ticket (DA-FR-320 to 322, 326, 405).
(async () => {
  const world = await bookingWorld();
  const { passFacts, passSvg } = await import('../src/booking/boarding-pass.js');
  const { POINTS } = await import('../src/data/checklist.js');
  const { ROLES } = await import('../src/data/rights.js');
  const values = (svg) => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(([, text]) => text);
  const label = (svg) => /aria-label="([^"]*)"/.exec(svg)[1];
  const draw = (ticket, language = 'ru', layout = 'wide', more = {}) =>
    passSvg(passFacts(ticket, language, more), { layout });
  const shows = (ticket, ...wanted) => {
    for (const layout of ['wide', 'tall']) {
      const svg = draw(ticket, 'ru', layout);
      for (const text of wanted) {
        assert.ok(values(svg).includes(text), `${layout}: ${text}`);
        assert.ok(label(svg).includes(text), `${layout}, aloud: ${text}`);
      }
      assert.ok(!/undefined|NaN|Invalid/.test(svg));
    }
  };
  const lacks = (ticket, text) => assert.ok(!draw(ticket).includes(text), text);

  const evening = Date.parse('2027-01-09T16:20:00Z');
  const sold = async (input) => {
    const w = world();
    const flight = await w.publish(input);
    assert.equal((await w.buy('anna', flight.id, '10A')).status, 200);
    assert.equal((await w.buy('marco', flight.id, '2A')).status, 200);
    w.now = evening;
    return { w, flight, ticket: async (uid = 'anna') => (await w.valid(uid))[0] };
  };

  // TCS-STAMP-01.
  {
    const { w, flight } = await sold();
    await w.admin('end', { id: flight.id, status: 'cancelled', confirmed: 2 });
    const [ticket] = await w.tickets('anna');
    shows(ticket, 'ОТМЕНЁН', 'РЕЙС ОТМЕНЁН АВИАКОМПАНИЕЙ', 'Denis Aviation');
    assert.match(draw(ticket), />9 янв\.? 16:20 UTC</);
    const seen = (cancelReason, language) => values(draw({ ...ticket, cancelReason }, language));
    assert.ok(seen('admin', 'ru').includes('ОТМЕНЁН АДМИНИСТРАЦИЕЙ'));
    assert.ok(seen('seats', 'en').includes('NO SEAT LEFT'));
    assert.ok(seen('aircraft', 'it').includes('CAMBIO DI AEROMOBILE'));
    const { cancelledAt: _, ...old } = ticket;
    shows(old, 'ОТМЕНЁН', 'Denis Aviation');
    lacks({ ...ticket, released: true }, 'ВЫЛЕТ РАЗРЕШЁН');
  }

  // TCS-STAMP-02.
  {
    const { w, flight, ticket } = await sold();
    const add = async (registration, aircraft = 'A321') => {
      const save = { action: 'save', registration, aircraft, location: 'LIRN', simulator: '' };
      const { data } = await w.call('/admin/fleet', 'owner', save);
      return data.aircraft.find((item) => item.registration === registration).id;
    };
    const [dko, dka] = [await add('EI-DKO'), await add('EI-DKA')];
    const before = await ticket();
    await w.publish({ ...flight, airframe: dko });
    assert.equal((await ticket()).airframeChange, undefined, 'the first aircraft is no change');
    await w.publish({ ...flight, airframe: dka });
    const after = await ticket();
    assert.deepEqual([after.reference, after.seat], [before.reference, before.seat]);
    assert.deepEqual((await ticket('marco')).airframeChange, after.airframeChange);
    shows(after, 'ЗАМЕНА БОРТА', 'EI-DKO → EI-DKA', 'Denis Aviation');
    w.now += 60_000;
    await w.publish({ ...flight, airframe: dka });
    assert.deepEqual((await ticket()).airframeChange, after.airframeChange, 'nothing has changed');
    // Together with a new time.
    await w.publish({ ...flight, time: '15:00', airframe: dko, confirmed: 2 });
    const later = await ticket();
    assert.equal(new Date(later.departsAt).getUTCHours(), 15);
    shows(later, 'EI-DKA → EI-DKO');
    await w.publish({ ...flight, time: '15:00', aircraft: 'A320', confirmed: 2 });
    const next = await ticket();
    assert.notEqual(next.reference, before.reference);
    shows(next, 'ЗАМЕНА БОРТА', 'A321 → A320');
    lacks(next, 'EI-DKO');
    const old = (await w.tickets('anna')).find(({ reference }) => reference === before.reference);
    shows(old, 'ОТМЕНЁН', 'ЗАМЕНА БОРТА');
  }

  // TCS-STAMP-03.
  const checked = async () => {
    const x = await sold();
    const { w, flight } = x;
    const invite = { action: 'invite', name: 'Marco Rossi', rights: ROLES.supervisor };
    const { token } = (await w.call('/admin/staff', 'owner', invite)).data;
    await w.call('/staff/invitation', 'chief', { token, accept: true });
    w.now = Date.parse('2027-01-10T13:10:00Z');
    x.sign = async (action) => {
      const { sheet } = (await w.call('/admin/checklist?flight=' + flight.id, 'chief')).data;
      const { status } = await w.call('/admin/checklist', 'chief', {
        ...{ id: flight.id, action, updatedAt: sheet.updatedAt },
        ...{ done: POINTS, aboard: 2, fuel: 8600, remark: 'Плана ещё нет' },
      });
      assert.equal(status, 200);
    };
    await x.sign('release');
    return x;
  };
  {
    const { w, flight, ticket } = await checked();
    const signed = await ticket();
    shows(signed, 'ВЫЛЕТ РАЗРЕШЁН', 'Marco Rossi');
    assert.match(draw(signed), />10 янв\.? 13:10 UTC</);
    assert.ok(!JSON.stringify((await w.call('/schedule')).data).includes('Marco'));
    // The aircraft has left: the stamp stays.
    w.now = Date.parse('2027-01-10T14:05:00Z');
    w.fly('LIRN', 0, 200);
    await w.minute();
    w.fly('LIRN', 15, 200);
    await w.minute(2);
    assert.equal(w.scheduled(flight.id).status, 'departed');
    shows(await ticket(), 'ВЫЛЕТ РАЗРЕШЁН', 'Marco Rossi');
    // The last two stamps, in their order.
    const all = { ...signed, airframeChange: { from: 'EI-DKO', to: 'EI-DKA', at: evening } };
    const texts = values(draw(all));
    assert.ok(texts.indexOf('ЗАМЕНА БОРТА') < texts.indexOf('ВЫЛЕТ РАЗРЕШЁН'));
    assert.ok(!texts.includes('ПОДТВЕРЖДЁН'));
    const flown = values(draw(all, 'ru', 'tall', { finish: { at: evening, hours: true } }));
    assert.ok(flown.includes('ЗАВЕРШЁН') && !flown.includes('ЗАМЕНА БОРТА'));
    w.store.removePassenger = async () => {};
    await w.call('/data-removal', 'chief', { confirm: true });
    shows(await ticket(), 'ВЫЛЕТ РАЗРЕШЁН', 'Denis Aviation');
  }
  {
    const { sign, ticket } = await checked();
    await sign('withdraw');
    lacks(await ticket(), 'ВЫЛЕТ РАЗРЕШЁН');
  }
  {
    const { w, flight, ticket } = await checked();
    await w.publish({ ...flight, time: '15:00', confirmed: 2 });
    lacks(await ticket(), 'ВЫЛЕТ РАЗРЕШЁН');
  }
  // TCS-STAMP-04: each new stamp moves once on a device; a second release is a new stamp.
  {
    const saved = new Map();
    globalThis.localStorage = {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, value),
    };
    const { seenStamps } = await import('../src/booking/ticket-view.js');
    const { ticket } = await checked();
    const signed = await ticket();
    let take = seenStamps();
    assert.deepEqual(take({ ...signed, released: undefined }), [], 'no signed stamp');
    assert.deepEqual(take(signed), ['released']);
    assert.deepEqual(take(signed), []);
    take = seenStamps();
    assert.deepEqual(take(signed), [], 'once per device');
    const airframeChange = { from: 'EI-DKO', to: 'EI-DKA', at: evening };
    const again = { ...signed, airframeChange, releasedAt: signed.releasedAt + 60_000 };
    assert.deepEqual(take(again), ['replaced', 'released']);
    assert.deepEqual(take({ ...again, status: 'cancelled', released: undefined }), ['cancelled']);
    globalThis.localStorage.setItem = () => {
      throw new Error('blocked');
    };
    saved.clear();
    take = seenStamps();
    assert.deepEqual(take(signed), ['released']);
    assert.deepEqual(take(signed), [], 'without the storage once per page');
    // The movement finds the stamp, the name and the time in the drawing.
    for (const [kind, value] of [
      ['released', signed],
      ['replaced', again],
      ['cancelled', { ...signed, status: 'cancelled', cancelledAt: evening }],
    ])
      for (const layout of ['wide', 'tall']) {
        const mark = draw(value, 'ru', layout).split(`data-stamp="${kind}"`)[1];
        assert.match(mark, /class="pass-name">[^<]+<.*class="pass-time">[^<]+UTC</);
      }
  }
  // TCS-STAMP-05: the flight is finished.
  {
    const { seenStamps, ticketFinish } = await import('../src/booking/ticket-view.js');
    const { ticket } = await checked();
    const signed = await ticket();
    const at = Date.parse('2027-01-10T16:41:00Z');
    const during = ['flying', 'unseen'].map((state) => ({ ...signed, course: { state, at } }));
    for (const value of [signed, ...during]) assert.equal(ticketFinish(value, []), null);
    const landed = { ...signed, course: { state: 'landed', at } };
    const journey = { reference: signed.reference, flight: 'x', status: 'credited', blockOnAt: at };
    const ends = (value, journeys, language) =>
      values(draw(value, language, 'wide', { finish: ticketFinish(value, journeys) }));
    for (const [value, journeys] of [
      [landed, []],
      [signed, [journey]],
    ]) {
      const texts = ends(value, journeys);
      for (const text of ['ЗАВЕРШЁН', 'LIRN → EGLL', 'Denis Aviation'])
        assert.ok(texts.includes(text), text);
      assert.ok(texts.some((text) => /^10 янв\.? 16:41 UTC$/.test(text)));
      assert.ok(texts.indexOf('ВЫЛЕТ РАЗРЕШЁН') < texts.indexOf('ЗАВЕРШЁН'));
    }
    assert.ok(ends(landed, [], 'en').includes('COMPLETED'));
    assert.ok(ends(landed, [], 'it').includes('COMPLETATO'));
    // Without a confirmed arrival, or after the hours were taken back: no hours.
    const lost = ends({ ...signed, course: { state: 'uncredited', at } }, []);
    assert.ok(lost.includes('БЕЗ ЧАСОВ') && !lost.some((text) => text.includes('16:41')));
    assert.ok(ends(signed, [{ ...journey, status: 'reversed' }]).includes('БЕЗ ЧАСОВ'));
    assert.equal(ticketFinish({ ...landed, status: 'cancelled' }, [journey]), null);
    // One movement, although the hours come after the arrival.
    const take = seenStamps('finish');
    assert.deepEqual(take(signed, null), ['released']);
    assert.deepEqual(take(landed, ticketFinish(landed, [])), ['finished']);
    assert.deepEqual(take(signed, ticketFinish(signed, [journey])), []);
  }
  // A long name and markup stay inside the stamp.
  const { ticket } = await checked();
  const long = draw({ ...(await ticket()), releasedBy: '<b>' + 'Ж'.repeat(57) });
  assert.ok(!long.includes('<b>') && values(long).some((text) => /^&lt;b&gt;Ж+…$/.test(text)));
  console.log('PASS: signed stamps of cancellation, another aircraft and release');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
