const assert = require('node:assert/strict');

(async () => {
  const { code128, passFacts, passSvg, pdfWithPicture } =
    await import('../src/booking/boarding-pass.js');
  const { departureGate } = await import('../src/flight-lifecycle/gate.js');
  const ticket = {
    id: 'c0b12c34-6d78-4123-a4f6-fabc123defab',
    reference: '2a9f04cd-2222-4222-8222-222222222222',
    callsign: 'BAW21B',
    aircraft: 'B77W',
    departure: 'EGLL',
    arrival: 'KLAX',
    seat: '12A',
    cabin: 'business',
    passenger: 'Marco Rossi',
    filedMinutes: 635,
    totalCents: 0,
    confirmedAt: Date.parse('2026-12-21T18:05:00Z'),
  };
  const values = (svg) => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(([, text]) => text);

  // TCS-PASS-01: all stored values are on both layouts in every language.
  for (const [language, cabin, time, stamp, name] of [
    ['ru', 'Бизнес', '10 ч 35 мин', 'ПОДТВЕРЖДЁН', 'Посадочный талон'],
    ['en', 'Business', '10 h 35 min', 'CONFIRMED', 'Boarding pass'],
    ['it', 'Business', '10 h 35 min', 'CONFERMATO', 'Carta d’imbarco'],
  ])
    for (const layout of ['wide', 'tall']) {
      const shown = values(passSvg(passFacts(ticket, language, { gate: 'B42' }), { layout }));
      for (const value of ['EGLL', 'KLAX', 'Marco Rossi', '12A', 'B42', 'B77W', cabin, time, stamp])
        assert.ok(shown.includes(value), `${language} ${layout}: ${value}`);
      // TCS-PASS-06: the stub has the language of the site, not always Italian.
      assert.ok(shown.includes(name), `${language} ${layout}: ${name}`);
      assert.equal(shown.includes('Carta d’imbarco'), language === 'it');
      if (language !== 'ru') assert.ok(!shown.some((value) => /[а-яё]/i.test(value)));
      assert.ok(shown.some((value) => value.includes('2026')));
      assert.ok(shown.some((value) => value.endsWith('2A9F04CD')));
      assert.ok(!shown.some((value) => ['ЗАВЕРШЁН', 'COMPLETED', 'COMPLETATO'].includes(value)));
    }
  // The two cities have identical typography in the preview, both issued layouts and the PDF source.
  const attributes = (svg, value) => {
    const found = [...svg.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)].find(
      ([, , text]) => text === value,
    );
    assert.ok(found, 'city not rendered: ' + value);
    return Object.fromEntries(
      [...found[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, val]) => [key, val]),
    );
  };
  for (const language of ['ru', 'en', 'it']) {
    const facts = passFacts({ ...ticket, departure: 'EGLL', arrival: 'UUEE' }, language);
    for (const options of [
      { layout: 'wide' },
      { layout: 'tall' },
      { layout: 'wide', scale: 3, outline: true },
    ]) {
      const svg = passSvg(facts, options);
      const cities = [facts.from, facts.to].map((value) => attributes(svg, value.toUpperCase()));
      for (const key of [
        'font-family',
        'font-size',
        'font-weight',
        'font-style',
        'letter-spacing',
        'fill',
      ])
        assert.equal(cities[0][key], cities[1][key], language + ': ' + key);
      assert.match(cities[0]['font-family'], /monospace/);
      assert.equal(cities[0]['font-style'], undefined);
      assert.equal(cities[1]['text-anchor'], 'end');
    }
  }
  assert.ok(values(passSvg(passFacts(ticket, 'ru'))).includes('—'), 'unknown gate is a dash');
  const finish = { at: Date.parse('2027-01-10T16:41:00Z'), hours: true };
  assert.ok(values(passSvg(passFacts(ticket, 'ru', { finish }))).includes('ЗАВЕРШЁН'));

  // TCS-PASS-03: beige paper, the stub under the ticket, one shape for every bar.
  for (const layout of ['wide', 'tall']) {
    const svg = passSvg(passFacts(ticket, 'ru'), { layout });
    assert.ok(svg.includes('fill="#F5EEE3"') && !/#0E0B0C|#E5203A/i.test(svg), 'beige paper');
    assert.ok(svg.indexOf('class="pass-stub"') < svg.indexOf('class="pass-body"'));
    assert.equal(svg.split('class="pass-bar"').length - 1, code128('2A9F04CD').bars.length);
  }

  // TCS-PRE-07: the marks of a cancelled ticket and of the one issued instead, before a callsign.
  const planned = { ...ticket, callsign: '', departsAt: Date.parse('2027-01-10T14:00:00Z') };
  for (const [language, cancelled, replaced] of [
    ['ru', 'ОТМЕНЁН', 'ЗАМЕНА БОРТА'],
    ['en', 'CANCELLED', 'NEW AIRCRAFT'],
    ['it', 'ANNULLATO', 'CAMBIO AEREO'],
  ])
    for (const layout of ['wide', 'tall']) {
      const draw = (more) => passSvg(passFacts({ ...planned, ...more }, language), { layout });
      const old = draw({ status: 'cancelled' });
      assert.ok(values(old).includes(cancelled) && old.includes('pass-cancelled'));
      const next = draw({ replaces: 'old' });
      assert.ok(values(next).includes(replaced) && !values(next).includes(cancelled));
      assert.ok(values(next).some((value) => value.includes('14:00 UTC')));
      assert.ok(!/undefined|NaN/.test(old + next));
    }

  // Long names shrink and then end with an ellipsis; markup stays text.
  const long = values(passSvg(passFacts({ ...ticket, passenger: 'Ж'.repeat(121) }, 'ru')));
  const name = long.find((value) => value.startsWith('ЖЖ'));
  assert.ok(name.endsWith('…') && name.length * 10 * 0.602 <= 204, 'the name stays in its column');
  const hostile = passSvg(passFacts({ ...ticket, passenger: '"><script>x' }, 'en'));
  assert.ok(!hostile.includes('<script') && hostile.includes('&quot;&gt;&lt;script&gt;x'));

  // Code 128: every symbol is 11 modules, the stop symbol is 13; the check digit is verified.
  const { bars, length } = code128('2A9F04CD');
  assert.equal(length, (1 + 8 + 1) * 11 + 13);
  assert.deepEqual(
    bars.slice(0, 3).map(([, width]) => width),
    [2, 1, 1],
    'starts with the start symbol of set B',
  );

  // TCS-PASS-02: one A4 page, and every cross-reference points at its object.
  const picture = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);
  const blob = pdfWithPicture(picture, 2700, 1044);
  assert.equal(blob.type, 'application/pdf');
  const pdf = Buffer.from(await blob.arrayBuffer()).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-1.4') && pdf.endsWith('%%EOF\n'));
  assert.match(pdf, /\/MediaBox\[0 0 595\.28 841\.89\]/);
  const offsets = [...pdf.matchAll(/^(\d{10}) 00000 n /gm)].map(([, offset]) => Number(offset));
  assert.equal(offsets.length, 5);
  offsets.forEach((offset, index) =>
    assert.ok(pdf.slice(offset).startsWith(`${index + 1} 0 obj`), 'object ' + (index + 1)),
  );
  assert.ok(pdf.slice(Number(/startxref\n(\d+)/.exec(pdf)[1])).startsWith('xref'));

  // The gate entered by the owner wins; a gate of another flight is never used.
  const live = { id: ticket.id, autoDepartureGate: 'C10' };
  assert.equal(
    departureGate(ticket, { departureAirport: 'EGLL', departureGate: 'B42' }, live),
    'B42',
  );
  assert.equal(
    departureGate(ticket, { departureAirport: 'UUDD', departureGate: '7' }, live),
    'C10',
  );
  assert.equal(departureGate(ticket, null, { ...live, id: 'other' }), '');
  console.log('PASS: boarding pass and ticket file.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
