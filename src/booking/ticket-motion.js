import { TORN, tornAt } from './boarding-pass.js';

// Movement of the ticket (DA-FR-159, DA-FR-179) with GSAP, the library TaxiLux uses for its ticket.
// Without the library, with reduced motion or with the animation of the site off nothing moves and
// every function leaves the final state.
const TIMING = {
  drop: 0.6,
  fly: 1.1,
  bar: 0.35,
  letter: 260,
  stagger: 45,
  scan: 0.8,
  stamp: 0.28,
  look: 0.35,
  shake: 0.05,
  bend: 0.3,
  fall: 0.6,
  print: 1,
};
export const still = () =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ||
  document.documentElement.classList.contains('motion-off');

let library;
// Read once, when the seats of a flight are shown; a failure only means a ticket without movement.
export function loadMotion() {
  if (still()) return Promise.resolve();
  library ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = document.body.dataset.siteRoot + 'vendor/gsap/gsap.min.js';
    script.addEventListener('load', resolve);
    script.addEventListener('error', resolve);
    document.head.append(script);
  });
  return library;
}
const engine = () => (still() ? null : globalThis.gsap);

// Carries the aircraft along the dashed arc to the place where it stands in the drawing.
function fly(gsap, picture) {
  const arc = picture.querySelector('.pass-arc');
  const plane = picture.querySelector('.pass-fly');
  const rest = plane.getAttribute('transform');
  const length = arc.getTotalLength();
  const state = { at: 0 };
  return gsap.to(state, {
    at: 1,
    duration: TIMING.fly,
    ease: 'power2.inOut',
    onStart: () => plane.removeAttribute('opacity'),
    onUpdate: () => {
      const here = arc.getPointAtLength(length * state.at);
      const before = arc.getPointAtLength(Math.max(0, length * state.at - 2));
      const after = arc.getPointAtLength(Math.min(length, length * state.at + 2));
      const turn = (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
      plane.setAttribute('transform', `translate(${here.x} ${here.y}) rotate(${turn})`);
    },
    onComplete: () => plane.setAttribute('transform', rest),
  });
}

const growBars = (gsap, picture) =>
  gsap.from(picture.querySelectorAll('.pass-bar'), {
    scaleY: 0,
    transformOrigin: '50% 100%',
    duration: TIMING.bar,
    stagger: 0.018,
    ease: 'back.out(1.7)',
    clearProps: 'transform',
  });

const strike = (gsap, stamp) =>
  gsap.from(stamp, { scale: 1.9, opacity: 0, duration: TIMING.stamp, ease: 'power3.in' });

export function dropTicket(ticket) {
  const gsap = engine();
  if (!gsap) return;
  ticket.dataset.moving = '';
  gsap
    .timeline({ onComplete: () => delete ticket.dataset.moving })
    .from(ticket, {
      y: -90,
      rotation: -5,
      opacity: 0,
      duration: TIMING.drop,
      ease: 'back.out(1.4)',
      clearProps: 'transform,opacity',
    })
    .add(fly(gsap, ticket), 0.25)
    .add(growBars(gsap, ticket), 0.35);
}

// Writes a value letter by letter, like a flight board; the same value stays as it is.
export function turnLetters(field, value) {
  if (field.dataset.value === value) return;
  field.dataset.value = value;
  const spoken = document.createElement('span');
  spoken.className = 'sr-only';
  spoken.textContent = value;
  const letters = [...value].map((letter, index) => {
    const tile = document.createElement('i');
    tile.setAttribute('aria-hidden', 'true');
    tile.textContent = letter;
    if (!still())
      tile.animate(
        [
          { transform: 'rotateX(-90deg)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        {
          duration: TIMING.letter,
          delay: index * TIMING.stagger,
          easing: 'ease-out',
          fill: 'backwards',
        },
      );
    return tile;
  });
  field.replaceChildren(spoken, ...letters);
}

// A light runs over the bars until the answer of the service comes; returns how to stop it.
export function scanTicket(ticket) {
  const gsap = engine();
  if (!gsap) return () => {};
  const light = document.createElement('i');
  light.className = 'air-ticket-light';
  ticket.querySelector('[data-ticket-field="bars"]').append(light);
  const run = gsap.fromTo(
    light,
    { left: '0%' },
    { left: '100%', duration: TIMING.scan, ease: 'sine.inOut', repeat: -1, yoyo: true },
  );
  return () => {
    run.kill();
    light.remove();
  };
}

// Small bits of paper that fly from the line where the stub is torn off.
function crumbs(ticket, body) {
  const upright = body.offsetWidth < ticket.offsetWidth;
  return Array.from({ length: 16 }, (_, index) => {
    const bit = document.createElement('i');
    bit.className = 'air-ticket-crumb';
    const share = (index + 0.5) / 16;
    bit.style.left = (upright ? body.offsetWidth : share * ticket.offsetWidth) + 'px';
    bit.style.top = (upright ? share * ticket.offsetHeight : body.offsetHeight) + 'px';
    ticket.append(bit);
    return bit;
  });
}

// Stamps the ticket and tears its stub off; resolves when the stub is gone.
export async function tearTicket(ticket) {
  const gsap = engine();
  if (!gsap) return;
  const body = ticket.querySelector('.air-ticket-body');
  const stub = ticket.querySelector('.air-ticket-stub');
  const stamp = ticket.querySelector('.air-ticket-stamp');
  const upright = body.offsetWidth < ticket.offsetWidth;
  const bits = crumbs(ticket, body);
  // On a phone only the stub with the button is in sight, so the stamp lands there.
  if (!upright) stub.append(stamp);
  stamp.hidden = false;
  try {
    await gsap
      .timeline()
      .set(bits, { opacity: 0 })
      .add(strike(gsap, stamp))
      .to(ticket, { y: 5, duration: 0.06, repeat: 1, yoyo: true })
      .to(
        body,
        { x: -3, duration: TIMING.shake, repeat: 5, yoyo: true, ease: 'none' },
        `+=${TIMING.look}`,
      )
      // The paper gives way from one end of the dashed line to the other.
      .to(stub, {
        rotation: upright ? 7 : -4,
        x: upright ? 6 : 0,
        y: upright ? 0 : 6,
        duration: TIMING.bend,
        ease: 'power2.in',
      })
      .set(bits, { opacity: 1 }, '<')
      .to(
        bits,
        {
          x: () => gsap.utils.random(-46, 46),
          y: () => gsap.utils.random(20, 110),
          rotation: () => gsap.utils.random(-220, 220),
          opacity: 0,
          duration: 0.8,
          stagger: 0.02,
          ease: 'power1.out',
        },
        '<',
      )
      .to(
        stub,
        {
          x: upright ? 70 : 34,
          y: 210,
          rotation: upright ? 32 : -14,
          opacity: 0,
          duration: TIMING.fall,
          ease: 'power2.in',
        },
        `<${TIMING.bend}`,
      );
  } finally {
    stamp.hidden = true;
    ticket.append(stamp);
    bits.forEach((bit) => bit.remove());
    gsap.set([ticket, body, stub, stamp], { clearProps: 'transform,opacity' });
  }
}

// The issued pass: its stub comes out from behind the ticket, the bars grow, the aircraft flies and
// the stamp lands. Resolves when the pass stands still.
export async function printPass(card) {
  const gsap = engine();
  const picture = [...card.children].find((item) => item.getBoundingClientRect().width);
  if (!gsap || !picture) return;
  card.dataset.moving = '';
  const stub = picture.querySelector('.pass-stub');
  const tall = picture.classList.contains('pass-tall');
  const signed = picture.querySelectorAll('[data-stamp]');
  picture.querySelector('.pass-fly').setAttribute('opacity', 0);
  try {
    await gsap
      .timeline()
      .from(picture, { opacity: 0, y: 14, duration: 0.3, ease: 'power3.out' })
      .from(stub, {
        [tall ? 'y' : 'x']: tall ? -160 : -228,
        duration: TIMING.print,
        ease: 'power2.inOut',
      })
      .add(fly(gsap, picture), '<')
      .add(growBars(gsap, picture), '-=0.35')
      .add(strike(gsap, picture.querySelectorAll('.pass-stamp')), '-=0.2')
      .add([...signed].map((mark) => ink(gsap, mark)));
  } finally {
    gsap.set(picture.querySelectorAll(INK), { clearProps: 'all' });
    picture.querySelector('.pass-fly').removeAttribute('opacity');
    gsap.set([picture, stub], { clearProps: 'transform,opacity' });
    // The entrance of the style sheet must not follow this one.
    card.dataset.settled = '';
    delete card.dataset.moving;
  }
}

const CHANGE = {
  look: 0.25,
  strike: 0.22,
  write: 0.65,
  time: 0.2,
  wait: 3000,
  recoil: 0.55,
  tear: 0.75,
  fade: 0.45,
  print: 1.15,
  flap: 0.075,
};
const shownPicture = (card) =>
  [...card.children].find((item) => item.getBoundingClientRect().width > 0);

// The name is written from left to right as with a pen, then the time is put (DA-FR-326).
const INK = '.pass-name, .pass-time';
function ink(gsap, mark) {
  return gsap
    .timeline()
    .fromTo(
      mark.querySelector('.pass-name'),
      { clipPath: 'inset(-30% 100% -40% -5%)' },
      { clipPath: 'inset(-30% -8% -40% -5%)', duration: CHANGE.write, ease: 'sine.inOut' },
    )
    .fromTo(
      mark.querySelector('.pass-time'),
      { opacity: 0 },
      { opacity: 1, duration: CHANGE.time, ease: 'none' },
    );
}

// A rubber stamp comes down with its weight: the ink lands, the ticket jumps and settles.
function hit(gsap, card, mark, turn) {
  return gsap
    .timeline()
    .fromTo(
      mark,
      { scale: 2.6, rotation: turn, opacity: 0 },
      { scale: 0.94, rotation: 0, opacity: 1, duration: CHANGE.strike, ease: 'power4.in' },
    )
    .to(card, { y: 9, rotation: turn / 12, duration: 0.045, ease: 'power2.out' })
    .to(mark, { scale: 1, duration: 0.12, ease: 'power1.out' }, '<')
    .to(card, { y: 0, rotation: 0, duration: CHANGE.recoil, ease: 'elastic.out(1.1, .35)' });
}

// The stub gives way fibre by fibre, hangs on the last one and drops beside the ticket.
function tearOff(gsap, picture, bits) {
  const layout = picture.classList.contains('pass-tall') ? 'tall' : 'wide';
  const rest = TORN[layout];
  const stub = picture.querySelector('.pass-stub');
  const at = { x: 0, y: 0, turn: 0, pivot: rest.pivot };
  const draw = () => stub.setAttribute('transform', tornAt(at));
  const side = layout === 'wide' ? 1 : -1;
  draw();
  return gsap
    .timeline({ onUpdate: draw, onComplete: draw })
    .to(picture, { x: 2.5, duration: 0.04, repeat: 5, yoyo: true, ease: 'none' })
    .to(at, { turn: 2.2 * side, duration: CHANGE.tear * 0.22, ease: 'power3.out' })
    .set(bits, { opacity: 1 }, '<')
    .to(at, { turn: 3.1 * side, duration: CHANGE.tear * 0.18, ease: 'steps(3)' })
    .to(at, { turn: 6.5 * side, x: 10, y: 4, duration: CHANGE.tear * 0.25, ease: 'power2.in' })
    .to(at, { x: rest.x, y: rest.y, turn: rest.turn, duration: 0.5, ease: 'bounce.out' })
    .to(
      bits,
      {
        x: () => gsap.utils.random(-34, 54),
        y: () => gsap.utils.random(40, 150),
        rotation: () => gsap.utils.random(-260, 260),
        opacity: 0,
        duration: 0.95,
        stagger: 0.012,
        ease: 'power1.in',
      },
      0.24,
    );
}

function paperBits(pair, picture) {
  const frame = pair.getBoundingClientRect();
  const box = picture.getBoundingClientRect();
  const wide = !picture.classList.contains('pass-tall');
  return Array.from({ length: 22 }, (_, index) => {
    const share = (index + 0.5) / 22;
    const bit = document.createElement('i');
    bit.className = 'pass-bit';
    bit.style.left = box.left - frame.left + box.width * (wide ? 672 / 900 : share) + 'px';
    bit.style.top = box.top - frame.top + box.height * (wide ? share : 512 / 672) + 'px';
    pair.append(bit);
    return bit;
  });
}

// The value turns over from the former one like the leaves of a flight board.
function flap(gsap, field, from) {
  const last = field.textContent;
  const signs = 'ABCDEFGHJK0123456789';
  const noise = () => [...last].map(() => signs[Math.floor(Math.random() * signs.length)]).join('');
  const run = gsap.timeline();
  field.textContent = from;
  for (const value of [noise, noise, noise, () => last])
    run
      .to(field, {
        scaleY: 0,
        transformOrigin: '50% 50%',
        duration: CHANGE.flap,
        ease: 'power1.in',
      })
      .call(() => {
        field.textContent = value();
      })
      .to(field, { scaleY: 1, duration: CHANGE.flap, ease: 'power1.out' });
  // A skipped movement passes over the calls.
  return run.eventCallback('onComplete', () => {
    field.textContent = last;
  });
}

// DA-FR-196: the old ticket is cancelled, torn and fades; the new one is printed under it line by
// line, its seat turns over and it gets its own stamp. A press or a key leaves the end state.
export async function replacePass(pair) {
  const gsap = engine();
  const [old, fresh] = pair.querySelectorAll('.pass-card');
  const [before, after] = [old, fresh].map(shownPicture);
  if (!gsap || !before || !after) return;
  const cards = [old, fresh];
  for (const card of cards) card.dataset.moving = '';
  const bits = paperBits(pair, before);
  const paper = before.querySelectorAll('.pass-stub, .pass-body');
  const head = document.createElement('i');
  head.className = 'pass-printer';
  fresh.append(head);
  const swap = after.querySelector('.pass-swap .pass-stamp');
  const changed = [...after.querySelectorAll('[data-fact]')].flatMap((field) => {
    const { fact } = field.dataset;
    if (!['seat', 'cabin', 'aircraft'].includes(fact)) return [];
    const from = before.querySelector(`[data-fact="${fact}"]`)?.textContent ?? '';
    return from === field.textContent ? [] : [[field, from]];
  });
  const flaps = gsap.timeline();
  changed.forEach(([field, from], index) => flaps.add(flap(gsap, field, from), index * 0.07));
  const run = gsap
    .timeline({ paused: true })
    .set([...bits, head], { opacity: 0 })
    .add(hit(gsap, old, before.querySelector('.pass-void'), -14), CHANGE.look)
    .add(tearOff(gsap, before, bits), '-=0.3')
    .add(ink(gsap, before.querySelector('.pass-void')), CHANGE.look + CHANGE.strike + 0.1)
    .fromTo(
      paper,
      { opacity: 1, filter: 'grayscale(0)' },
      { opacity: 0.55, filter: 'grayscale(.75)', duration: CHANGE.fade, ease: 'power1.inOut' },
      '-=0.75',
    )
    .addLabel('print', '-=0.6')
    .fromTo(
      after,
      { clipPath: 'inset(0% 0% 100% 0%)', y: -34 },
      { clipPath: 'inset(0% 0% 0% 0%)', y: 0, duration: CHANGE.print, ease: 'steps(26)' },
      'print',
    )
    .fromTo(
      head,
      { top: '0%', opacity: 1 },
      { top: '100%', duration: CHANGE.print, ease: 'steps(26)' },
      'print',
    )
    .to(head, { opacity: 0, duration: 0.12 })
    .add(fly(gsap, after), 'print+=0.3')
    .add(growBars(gsap, after), 'print+=0.75')
    .add(flaps, '-=0.25');
  // A ticket first opened after the arrival has no room for this stamp (DA-FR-322).
  if (swap) run.add(hit(gsap, fresh, swap, 12), '-=0.1').add(ink(gsap, swap), '-=0.55');
  // The initial frame is drawn at once: the old ticket is still valid, the new one is not there.
  run.progress(0.0001).progress(0);
  const skip = () => run.progress(1);
  const key = ({ key: name }) => ['Escape', 'Enter', ' '].includes(name) && skip();
  pair.addEventListener('pointerdown', skip);
  document.addEventListener('keydown', key);
  const seen = new IntersectionObserver(
    (entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) run.play();
    },
    { threshold: 0.25 },
  );
  seen.observe(old);
  // On a phone the new ticket is below the screen while the old one is torn.
  run.call(
    () => {
      const box = fresh.getBoundingClientRect();
      if (run.progress() < 1 && box.top > innerHeight * 0.55)
        fresh.scrollIntoView({ block: 'center', behavior: 'smooth' });
    },
    null,
    'print',
  );
  try {
    await run.then();
  } finally {
    seen.disconnect();
    pair.removeEventListener('pointerdown', skip);
    document.removeEventListener('keydown', key);
    for (const item of [...bits, head]) item.remove();
    gsap.set([...cards, before, after, ...paper, ...pair.querySelectorAll(INK)], {
      clearProps: 'all',
    });
    before
      .querySelector('.pass-stub')
      .setAttribute(
        'transform',
        tornAt(TORN[before.classList.contains('pass-tall') ? 'tall' : 'wide']),
      );
    for (const card of cards) delete card.dataset.moving;
  }
}

// Resolves when enough of the card is in sight, or when the movement is no longer wanted.
function inSight(card, signal) {
  return new Promise((resolve) => {
    const seen = new IntersectionObserver(
      ([entry]) => {
        const { height } = entry.intersectionRect;
        if (entry.intersectionRatio < 0.5 && height < innerHeight / 2) return;
        seen.disconnect();
        resolve();
      },
      { threshold: [0.1, 0.2, 0.3, 0.4, 0.5] },
    );
    seen.observe(card);
    signal.addEventListener('abort', () => {
      seen.disconnect();
      resolve();
    });
  });
}

// DA-FR-326: the new signed stamps strike the ticket one after another, each is signed and dated. A
// press on the ticket or a new drawing of it (`signal`) leaves the end state.
export async function signPass(card, kinds, signal) {
  const marks = [...(shownPicture(card)?.querySelectorAll('[data-stamp]') ?? [])].filter((mark) =>
    kinds.includes(mark.dataset.stamp),
  );
  if (still() || !marks.length) return;
  card.dataset.moving = '';
  for (const mark of marks) mark.dataset.awaited = '';
  let run;
  const skip = () => run?.progress(1);
  try {
    // A slow network must not keep a stamp from the passenger.
    await Promise.race([loadMotion(), new Promise((resolve) => setTimeout(resolve, CHANGE.wait))]);
    const gsap = engine();
    if (!gsap || signal.aborted) return;
    await inSight(card, signal);
    if (signal.aborted) return;
    run = gsap.timeline({ paused: true }).to({}, { duration: CHANGE.look });
    for (const mark of marks)
      run
        .add(hit(gsap, card, mark, mark.dataset.stamp === 'cancelled' ? -14 : 12))
        .add(ink(gsap, mark), '-=0.45');
    run.progress(0.0001).progress(0);
    for (const mark of marks) delete mark.dataset.awaited;
    card.addEventListener('pointerdown', skip);
    signal.addEventListener('abort', skip);
    await run.play().then();
    gsap.set([card, ...marks, ...card.querySelectorAll(INK)], {
      clearProps: 'transform,opacity,clipPath',
    });
  } finally {
    card.removeEventListener('pointerdown', skip);
    for (const mark of marks) delete mark.dataset.awaited;
    card.dataset.settled = '';
    delete card.dataset.moving;
  }
}
