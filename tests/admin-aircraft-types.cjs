const assert = require('node:assert/strict');
const { memoryStore } = require('./helpers/memory-store.cjs');

// TCS-PLAN-01 / DA-FR-183: populate the real planner picker, then save each
// selected 767 type through the existing server planner, with no external writes.
(async () => {
  const { aircraftTypes, aircraftName } = await import('../src/data/aircraft-types.js');
  const { resolveCabinLayout } = await import('../src/data/cabin-layouts.js');
  const { saveFlight, SCHEDULE_PATH } = await import('../booking-service/schedule.js');
  class Select {
    options = [];
    append(...options) {
      this.options.push(...options);
    }
    addEventListener() {}
  }
  globalThis.Option = class {
    constructor(text, value) {
      this.text = text;
      this.value = value;
    }
  };
  const form = {
    elements: { aircraft: new Select(), airframe: new Select() },
    addEventListener() {},
  };
  const spare = { addEventListener() {} };
  globalThis.document = { querySelector: () => ({ querySelector: () => spare }) };
  const { createSchedule } = await import('../src/admin/schedule.js');
  const card = {
    querySelector: (selector) =>
      selector === '[data-schedule-form]'
        ? form
        : selector.startsWith('[data-planner-')
          ? null
          : spare,
  };
  createSchedule(card, () => assert.fail('picker must not perform a write'), {});
  const options = form.elements.aircraft.options;
  assert.equal(options.length, Object.keys(aircraftTypes).length);
  assert.equal(new Set(options.map(({ value }) => value)).size, options.length);
  const family = resolveCabinLayout('B762');
  assert.equal(family.version, 6);
  assert.equal(family.family, 'B767');
  const store = memoryStore();
  const now = Date.parse('2027-01-01T10:00:00Z');
  for (const [index, [code, name]] of [
    ['B762', 'Boeing 767-200'],
    ['B763', 'Boeing 767-300'],
    ['B764', 'Boeing 767-400'],
  ].entries()) {
    assert.equal(aircraftName(code), name);
    assert.deepEqual(
      options.find(({ value }) => value === code),
      new Option(name + ' · ' + code, code),
    );
    assert.equal(resolveCabinLayout(code), family);
    const date = '2027-01-0' + (index + 2);
    const { flights } = await saveFlight(
      store,
      'owner',
      {
        date,
        time: '12:00',
        departure: 'LIRN',
        arrival: 'EGLL',
        aircraft: code,
        status: 'published',
      },
      now,
    );
    assert.equal(flights.at(-1).aircraft, code);
  }
  assert.deepEqual(
    store.rows.get(SCHEDULE_PATH).flights.map(({ aircraft }) => aircraft),
    ['B762', 'B763', 'B764'],
  );
  console.log(
    'PASS: all three Boeing 767 types appear in the planner and save with the existing cabin',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
