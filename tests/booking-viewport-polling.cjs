const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('src/booking/main.js', 'utf8');
const availability = source.slice(
  source.indexOf('async function loadFlight('),
  source.indexOf('function displayMessage'),
);
const polling = source.slice(
  source.indexOf('const SEAT_REFRESH = 15_000;'),
  source.indexOf('function syncCabinEvents()', source.indexOf('const SEAT_REFRESH = 15_000;')),
);
const answer = (id, seats = [], minutes = 60) => ({
  itinerary: { id, aircraft: 'A320', family: 'a320', version: 6 },
  taken: seats,
  flights: [],
  skyclubMinutes: minutes,
});

function fixture(observe = true) {
  let now = 100_000;
  let timer;
  let observer;
  let visibility;
  let own = false;
  const requests = [];
  const messages = [];
  const observed = [];
  const mapNode = { hidden: false };
  const form = { hidden: true };
  const document = {
    hidden: false,
    addEventListener(name, callback) {
      assert.equal(name, 'visibilitychange');
      visibility = callback;
    },
  };
  class FakeObserver {
    constructor(callback) {
      observer = callback;
    }
    observe(target) {
      observed.push(target);
    }
    disconnect() {}
  }
  let renders = 0;
  let quotes = 0;
  const ctx = vm.createContext({
    availabilityGeneration: 0,
    availabilityReads: new Map(),
    lastAvailability: null,
    cabinEvents: null,
    eventStale: false,
    scheduledCandidate: false,
    syncCabinEvents() {},
    wanted: 'flight-a',
    requested: 'flight-a',
    itinerary: { id: 'flight-a' },
    docked: null,
    pickingFlight: false,
    ticket: null,
    seat: null,
    flights: [],
    taken: new Map(),
    blockMinutes: 0,
    skyclubMinutes: 60,
    skyclubAdminDiscount: 0,
    discount: 100,
    busy: false,
    uncertain: false,
    account: null,
    mapNode,
    form,
    document,
    IntersectionObserver: observe ? FakeObserver : undefined,
    setInterval(callback, delay) {
      assert.equal(delay, 15_000);
      timer = callback;
    },
    Date: class extends Date {
      static now() {
        return now;
      }
    },
    api(path, data, user) {
      assert.equal(data, undefined, 'polling never posts a reservation or quote');
      assert.equal(user, null, 'occupancy remains public');
      return new Promise((resolve, reject) => requests.push({ path, resolve, reject }));
    },
    resolveCabinLayout: (_, input) => ({ family: input.family, version: input.version }),
    currentOwn: () => own,
    render() {
      renders++;
    },
    readFare() {
      quotes++;
    },
    loadCabin() {},
    loadMotion() {},
    waitForPlan() {},
    displayMessage: (error) => error.message,
    statusText: (id) => messages.push(id),
  });
  vm.runInContext(availability + polling, ctx);
  const emit = (...entries) =>
    observer?.(entries.map(([target, isIntersecting]) => ({ target, isIntersecting })));
  return {
    ctx,
    requests,
    messages,
    observed,
    mapNode,
    form,
    document,
    emit,
    timer: () => timer(),
    visibility: () => visibility?.(),
    advance: (ms) => (now += ms),
    own: (value) => (own = value),
    renders: () => renders,
    quotes: () => quotes,
  };
}

const flush = () => new Promise(setImmediate);

async function main() {
  const f = fixture();
  const { ctx, requests, form, mapNode, document } = f;
  assert.deepEqual(f.observed, [mapNode, form], 'both the map and active draft are observed');
  f.emit([mapNode, false], [form, false]);
  await f.timer();
  assert.equal(requests.length, 0, 'offscreen polling stops');
  const opening = ctx.loadFlight();
  assert.equal(requests.length, 1, 'explicit opening is not blocked offscreen');
  requests[0].resolve(answer('flight-a'));
  await opening;
  assert.equal(ctx.lastAvailability.version, 0);
  f.emit([mapNode, true]);
  await flush();
  assert.equal(requests.length, 1, 'fresh return does not read again');

  f.emit([mapNode, false]);
  f.advance(15_000);
  await f.timer();
  assert.equal(requests.length, 1);
  f.emit([mapNode, true]);
  assert.equal(requests.length, 2, 'stale return refreshes immediately');
  await f.timer();
  f.emit([mapNode, false]);
  f.emit([mapNode, true]);
  assert.equal(requests.length, 2, 'timer and resume coalesce during a slow request');
  requests[1].resolve(answer('flight-a'));
  await flush();
  assert.equal(ctx.availabilityReads.size, 0);

  f.emit([mapNode, false]);
  f.advance(15_000);
  ctx.account = {};
  ctx.seat = { id: '2A' };
  form.hidden = false;
  f.emit([form, true]);
  assert.equal(requests.length, 3, 'visible active draft keeps polling even if map is offscreen');
  requests[2].resolve(answer('flight-a', [], 120));
  await flush();
  assert.equal(ctx.seat.id, '2A');
  assert.equal(f.quotes(), 1, 'changed price inputs refresh the current seat quote');
  f.advance(15_000);
  const draftPoll = f.timer();
  assert.equal(requests.length, 4, 'timer remains active for the draft');
  requests[3].resolve(answer('flight-a', ['2A'], 120));
  await draftPoll;
  assert.equal(ctx.seat, null, 'unavailable selection is cleared');
  assert.deepEqual(f.messages, ['taken']);
  assert.equal(f.quotes(), 1, 'no quote for a now unavailable seat');
  form.hidden = true;
  await f.timer();
  assert.equal(requests.length, 4, 'hidden/no-seat draft does not permit polling');

  f.emit([form, false], [mapNode, true]);
  document.hidden = true;
  f.advance(15_000);
  await f.timer();
  assert.equal(requests.length, 4);
  document.hidden = false;
  f.visibility();
  assert.equal(requests.length, 5, 'visible tab immediately refreshes stale availability');
  const lastSuccess = ctx.lastAvailability.at;
  requests[4].reject(Error('network'));
  await flush();
  assert.equal(ctx.lastAvailability.at, lastSuccess, 'failed reads cannot mark availability fresh');
  f.emit([mapNode, false]);
  f.emit([mapNode, true]);
  assert.equal(requests.length, 6, 'return after failure retries immediately');

  // A new explicit read is unaffected by the older poll; its in-flight marker survives old completion.
  ctx.availabilityGeneration++;
  ctx.requested = ctx.wanted = 'flight-b';
  ctx.itinerary = { id: 'flight-b' };
  const explicit = ctx.loadFlight();
  assert.equal(requests.length, 7, 'old generation does not block explicit opening');
  await f.timer();
  assert.equal(requests.length, 7, 'same-generation explicit read coalesces polling');
  const previousRenders = f.renders();
  requests[5].resolve(answer('flight-a', ['1A'], 300));
  await flush();
  assert.equal(ctx.itinerary.id, 'flight-b');
  assert.equal(f.renders(), previousRenders, 'old poll does not rerender or refresh a quote');
  assert.equal(f.quotes(), 1);
  await f.timer();
  assert.equal(requests.length, 7, 'old poll completion does not unlock newer read');
  requests[6].resolve(answer('flight-b', ['3A'], 120));
  await explicit;
  assert.equal(ctx.lastAvailability.version, 1);
  assert.equal(ctx.availabilityReads.size, 0);
  assert.equal(ctx.taken.has('3A'), true);
  assert.equal(ctx.taken.has('1A'), false);

  // The later generation also permits its own background read, without waiting for a slow old one.
  const newer = fixture();
  newer.emit([newer.mapNode, true]);
  assert.equal(newer.requests.length, 1);
  newer.ctx.availabilityGeneration++;
  newer.ctx.requested = newer.ctx.wanted = 'flight-b';
  newer.ctx.itinerary = { id: 'flight-b' };
  const laterPoll = newer.timer();
  assert.equal(newer.requests.length, 2, 'new generation does not wait for older polling');
  newer.requests[0].resolve(answer('flight-a', ['1A']));
  await flush();
  await newer.timer();
  assert.equal(newer.requests.length, 2, 'old poll cannot unlock the later polling job');
  newer.requests[1].resolve(answer('flight-b', ['3A']));
  await laterPoll;
  assert.equal(newer.ctx.taken.has('3A'), true);
  assert.equal(newer.ctx.taken.has('1A'), false);
  assert.equal(newer.ctx.lastAvailability.version, 1);

  // The original guards and the older-browser fallback remain intact.
  for (const guard of ['busy', 'uncertain']) {
    ctx[guard] = true;
    await f.timer();
    ctx[guard] = false;
  }
  f.own(true);
  await f.timer();
  f.own(false);
  mapNode.hidden = true;
  await f.timer();
  mapNode.hidden = false;
  const itinerary = ctx.itinerary;
  ctx.itinerary = null;
  await f.timer();
  ctx.itinerary = itinerary;
  assert.equal(requests.length, 7, 'all existing refresh guards still apply');
  const fallback = fixture(false);
  const originalTimer = fallback.timer();
  assert.equal(fallback.requests.length, 1, 'without IntersectionObserver the original timer runs');
  fallback.requests[0].resolve(answer('flight-a'));
  await originalTimer;
  console.log(
    'PASS: seat polling pauses offscreen, resumes fresh/stale safely, draft and generation guards',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
