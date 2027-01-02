const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Execute the real browser quote and reservation guard without touching a live account.
const source = fs.readFileSync('src/booking/main.js', 'utf8');
const readFare = source.slice(
  source.indexOf('let quotes = 0;'),
  source.indexOf('function chooseSeat'),
);
const submit = source.slice(
  source.indexOf("form.addEventListener('submit'"),
  source.indexOf('function writeBookingLocation'),
);
(async () => {
  const timers = [];
  const requests = [];
  let handler;
  let renders = 0;
  let writes = 0;
  const context = vm.createContext({
    account: {},
    seat: { id: '1A' },
    itinerary: { id: 'a' },
    skyclubMinutes: 120,
    skyclubStatusDiscount: 0,
    skyclubAdminDiscount: 20,
    skyclubPrice: null,
    fare: null,
    quoteFailed: false,
    eventStale: false,
    cabinEvents: { blocked: () => false },
    setTimeout: (callback) => timers.push(callback),
    selectInput: () => ({ seat: context.seat.id }),
    api(path, data) {
      assert.equal(path, '/quote');
      return new Promise((resolve, reject) => requests.push({ data, resolve, reject }));
    },
    render: () => renders++,
    form: { addEventListener: (_, listener) => (handler = listener) },
    selectingFlight: () => false,
    busy: false,
    currentOwn: () => false,
    ticketsReady: true,
    uncertain: false,
    inputs: {
      passenger: {
        get value() {
          writes++;
          throw Error('unconfirmed quote reached reservation form');
        },
      },
    },
  });
  vm.runInContext(readFare + submit, context);
  const event = { preventDefault() {} };
  const first = context.readFare(true);
  context.seat = { id: '2A' };
  const second = context.readFare(true);
  timers.splice(0).forEach((fn) => fn());
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(requests.length, 1, 'rapid sequence requests only the final seat');
  assert.equal(requests[0].data.seat, '2A');
  await first;
  context.seat = { id: '3A' };
  const third = context.readFare();
  assert.equal(requests.length, 2);
  requests[0].resolve({ skyclubPrice: { sm: 10 }, skyclubQuote: 'stale' });
  await second;
  assert.equal(context.fare, null, 'a stale result cannot enable the reservation');
  await handler(event);
  assert.equal(writes, 0);
  requests[1].reject(Error('offline'));
  await third;
  assert.equal(context.quoteFailed, true);
  assert.equal(context.fare, null);
  await handler(event);
  assert.equal(requests.length, 3, 'existing primary action retries the quote');
  assert.equal(writes, 0, 'retry is not a reservation');
  requests[2].resolve({
    skyclubPrice: { sm: 25, discountPercent: 10, adminDiscountPercent: 20 },
    skyclubQuote: 'fresh',
    availableSm: 20,
  });
  await Promise.resolve();
  await Promise.resolve();
  await new Promise(setImmediate);
  assert.equal(context.quoteFailed, false);
  assert.equal(context.fare.skyclubQuote, 'fresh');
  assert.equal(context.skyclubStatusDiscount, 10);
  assert.equal(context.skyclubAdminDiscount, 20);
  await handler(event);
  assert.equal(writes, 0, 'insufficient SkyMiles cannot submit');
  context.eventStale = true;
  await context.readFare();
  await handler(event);
  assert.equal(requests.length, 3, 'invalidated event state cannot quote or submit');
  assert.equal(writes, 0);
  context.eventStale = false;
  context.account = null;
  await context.readFare();
  assert.equal(requests.length, 3, 'the guest estimate needs no authenticated request');
  assert.ok(renders >= 2);
  console.log(
    'PASS: rapid quote selection, stale response, failed quote retry, and authoritative reservation guard',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
