const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('src/booking/main.js', 'utf8');
const controls = source.slice(
  source.indexOf('function chooseSeat('),
  source.indexOf('async function api('),
);
const compiled = fs.readFileSync('src/pages/booking-article.html', 'utf8');
assert.equal((compiled.match(/data-seat-continue/g) || []).length, 1);
assert.equal((compiled.match(/data-booking-next/g) || []).length, 1);
assert.equal((compiled.match(/data-booking-login/g) || []).length, 1);
assert.match(compiled, /role="status" aria-atomic="true"/);
assert.match(compiled, /aria-controls="booking-draft"/);
assert.match(
  source,
  /form\.hidden = !open \|\| !seat \|\| \(mobileLayout\.matches && !mobilePreviewed\)/,
);
assert.match(source, /if \(!seat \|\| selecting \|\| activeTicket\) mobilePreviewed = false/);
assert.doesNotMatch(source, /if \(!open\) mobilePreviewed = false/);

let scrolls = 0;
let motions = 0;
let focus = 0;
let quotes = 0;
let continueListener;
const target = {
  focus() {
    focus++;
  },
  scrollIntoView() {
    scrolls++;
  },
};
const context = vm.createContext({
  mobileLayout: { matches: true, addEventListener() {} },
  seatContinue: {
    addEventListener(_, listener) {
      continueListener = listener;
    },
  },
  seat: null,
  selectingFlight: () => false,
  currentOwn: () => false,
  busy: false,
  uncertain: false,
  mobilePreviewed: false,
  account: null,
  form: { ...target, hidden: true },
  login: target,
  next: target,
  inputs: { passenger: { ...target, value: '' } },
  findSeat: (_, id) => ({ id }),
  layout: () => ({}),
  statusText() {},
  readFare: () => quotes++,
  render() {
    context.form.hidden =
      !context.seat || (context.mobileLayout.matches && !context.mobilePreviewed);
  },
  dropTicket: () => motions++,
  still: () => true,
});
vm.runInContext(controls, context);
context.chooseSeat('1A');
context.chooseSeat('2A');
assert.equal(context.seat.id, '2A');
assert.equal(quotes, 2);
assert.equal(scrolls, 0, 'mobile changes do not force page movement');
assert.equal(motions, 0, 'no ticket animation before Continue');
assert.equal(context.form.hidden, true);
continueListener();
assert.equal(context.mobilePreviewed, true);
assert.equal(context.form.hidden, false);
assert.equal(scrolls, 1);
assert.equal(focus, 1);
assert.equal(motions, 1);
context.chooseSeat('3A');
assert.equal(scrolls, 1, 'changing after opening still does not scroll');
continueListener();
assert.equal(scrolls, 2);
assert.equal(motions, 1, 'opening the same draft does not replay the animation');
context.busy = true;
continueListener();
assert.equal(scrolls, 2, 'pending booking cannot navigate');
context.busy = false;
context.mobileLayout.matches = false;
context.seat = null;
context.chooseSeat('4A');
assert.equal(scrolls, 3, 'desktop retains its former reveal');
assert.equal(motions, 2);
console.log(
  'PASS: mobile seat comparison stays in place, explicit Continue and unchanged desktop reveal',
);
