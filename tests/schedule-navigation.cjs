const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

(async () => {
  const { bookingLocation, scheduleSelection } =
    await import('../src/booking/schedule-navigation.js');
  const a = 'a1161984-0108-4829-ad76-fa332ee6307d';
  const b = '8e88209d-05bd-49d9-a224-68904d28e6bb';
  const c = '3b77135d-4710-4cfd-be2e-651583d81ce0';
  const base = 'https://site.example/denis-aviation/flights/';
  const href = base + '?flight=' + a + '&onward=' + b + ',' + c + '#sim-reservations';
  const anchor = { href, target: '', hasAttribute: () => false };
  assert.deepEqual(bookingLocation(href).journey, [a, b, c]);
  assert.deepEqual(bookingLocation(base + '?flight=invalid').journey, []);
  assert.equal(bookingLocation(base).id, '');
  assert.equal(scheduleSelection({ button: 0 }, anchor, base).id, a);
  for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey', 'defaultPrevented']) {
    assert.equal(scheduleSelection({ button: 0, [modifier]: true }, anchor, base), null);
  }
  assert.equal(scheduleSelection({ button: 1 }, anchor, base), null);
  for (const invalid of [
    { ...anchor, target: '_blank' },
    { ...anchor, hasAttribute: () => true },
    { ...anchor, href: href.replace('site.example', 'elsewhere.example') },
    { ...anchor, href: href.replace('flights/', 'account/') },
    { ...anchor, href: href.replace('#sim-reservations', '#schedule') },
    { ...anchor, href: base + '#sim-reservations' },
  ])
    assert.equal(scheduleSelection({ button: 0 }, invalid, base), null);

  // Execute the actual availability/opening functions with controlled response order.
  const source = fs.readFileSync('src/booking/main.js', 'utf8');
  const availability = source.slice(
    source.indexOf('async function loadFlight('),
    source.indexOf('function displayMessage'),
  );
  const other = source.slice(
    source.indexOf('async function openOther('),
    source.indexOf('reserve?.addEventListener'),
  );
  let requests = [],
    messages = [];
  const ctx = vm.createContext({
    availabilityGeneration: 0,
    availabilityReads: new Map(),
    lastAvailability: null,
    cabinEvents: null,
    eventStale: false,
    scheduledCandidate: false,
    syncCabinEvents() {},
    wanted: '',
    requested: '',
    itinerary: null,
    docked: null,
    pickingFlight: true,
    ticket: null,
    seat: null,
    cabin: null,
    cabinRead: null,
    pending: null,
    fare: null,
    quoteFailed: false,
    flights: [],
    blockMinutes: 0,
    skyclubMinutes: 0,
    skyclubAdminDiscount: 0,
    discount: 100,
    taken: new Map(),
    api(path) {
      return new Promise((resolve, reject) => requests.push({ path, resolve, reject }));
    },
    resolveCabinLayout: (_, input) => ({ family: input.family, version: input.version }),
    currentOwn: () => false,
    writeBookingLocation() {},
    loadCabin() {},
    render() {},
    loadMotion() {},
    waitForPlan() {},
    displayMessage: (error) => error.message,
    statusText: (id) => messages.push(id),
  });
  vm.runInContext(availability + other, ctx);
  const answer = (id, seats = []) => ({
    itinerary: { id, aircraft: 'A320', family: 'a320', version: 6 },
    taken: seats,
    flights: [],
  });
  const first = ctx.openOther(a);
  const second = ctx.openOther(b);
  const third = ctx.openOther(a);
  assert.equal(requests.length, 3, 'new choices are not blocked by the earlier request');
  requests[0].resolve(answer(a, ['1A']));
  requests[1].reject(Error('closed'));
  await first;
  await second;
  assert.equal(
    ctx.itinerary,
    null,
    'neither an old same-ID response nor an old error may mutate current state',
  );
  assert.equal(requests.length, 3, 'stale error did not fetch alternatives');
  requests[2].resolve(answer(a, ['2A']));
  await third;
  assert.equal(ctx.itinerary.id, a);
  assert.equal(ctx.taken.has('1A'), false);
  assert.equal(ctx.taken.has('2A'), true);
  assert.deepEqual(messages, ['']);
  const close = ctx.openOther(a);
  requests[3].reject(Error('closed'));
  await new Promise(setImmediate);
  assert.equal(requests[4].path, '/availability', 'current closed selection reads alternatives');
  const latest = ctx.openOther(c);
  requests[5].resolve(answer(c));
  await latest;
  requests[4].resolve(answer(a));
  await close;
  assert.equal(ctx.itinerary.id, c);
  assert.equal(ctx.pickingFlight, false, 'a stale fallback cannot reopen the picker');

  // The actual schedule handler must preserve fallback, push history and reopen Back/Forward.
  const navigation = source.slice(
    source.indexOf('async function selectScheduleLocation'),
    source.indexOf('// One contextual link:'),
  );
  let click,
    popstate,
    prevented = 0,
    pushes = 0,
    scrolls = 0;
  const opened = [];
  const nav = vm.createContext({
    cabinEvents: null,
    eventStale: false,
    scheduledCandidate: false,
    endpoint: '',
    docked: null,
    busy: false,
    uncertain: false,
    journey: [],
    flights: [{}],
    requested: '',
    wanted: '',
    pickingFlight: true,
    availabilityGeneration: 0,
    seat: null,
    ticket: null,
    cabin: null,
    cabinRead: null,
    fare: null,
    quoteFailed: false,
    ticketsReady: true,
    itinerary: null,
    ownTicket: () => false,
    bookingLocation,
    scheduleSelection,
    location: { href: base },
    history: {
      pushState(_, __, path) {
        pushes++;
        nav.location.href = new URL(path, base).href;
      },
    },
    document: {
      querySelector: () => ({
        addEventListener(_, listener) {
          click = listener;
        },
      }),
    },
    addEventListener(_, listener) {
      popstate = listener;
    },
    root: {
      scrollIntoView() {
        scrolls++;
      },
    },
    still: () => true,
    statusText() {},
    render() {},
    loadCabin() {},
    openFlight() {},
    writeBookingLocation() {},
    selectingFlight: () => nav.pickingFlight,
    focusSelectedFlight() {},
    openOther(id) {
      opened.push(id);
      nav.requested = nav.wanted = id;
      nav.itinerary = { id };
      return Promise.resolve();
    },
  });
  vm.runInContext(navigation, nav);
  const event = {
    button: 0,
    target: { closest: () => anchor },
    preventDefault() {
      prevented++;
    },
  };
  click(event);
  assert.equal(prevented, 0, 'not started: browser retains its real link');
  nav.endpoint = 'https://booking.example';
  click({ ...event, ctrlKey: true });
  assert.equal(prevented, 0);
  click(event);
  assert.equal(prevented, 1);
  assert.equal(pushes, 1);
  assert.equal(scrolls, 1);
  assert.deepEqual(Array.from(nav.journey), [a, b, c]);
  assert.deepEqual(opened, [a]);
  nav.location.href = base;
  popstate();
  assert.equal(nav.pickingFlight, true);
  assert.equal(nav.requested, '');
  assert.equal(nav.journey.length, 0);
  nav.location.href = href;
  popstate();
  assert.equal(nav.pickingFlight, false);
  assert.equal(nav.requested, a);
  assert.deepEqual(Array.from(nav.journey), [a, b, c]);
  assert.equal(pushes, 1, 'Back and Forward do not create extra history entries');
  nav.busy = true;
  click(event);
  assert.equal(prevented, 2);
  assert.deepEqual(opened, [a], 'no navigation during a pending booking');
  assert.match(source, /history\.pushState\(/);
  assert.match(source, /addEventListener\?\.\('popstate'/);
  console.log(
    'PASS: native link fallback, multi-leg URLs, non-blocking flight changes and stale availability guards',
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
