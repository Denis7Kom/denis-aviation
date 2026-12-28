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
  picture.querySelector('.pass-fly').setAttribute('opacity', 0);
  try {
    await gsap
      .timeline()
      .from(picture, { opacity: 0, y: 14, duration: 0.3, ease: 'power3.out' })
      .from(stub, {
        [tall ? 'y' : 'x']: tall ? -160 : -228,
        duration: TIMING.print,
        ease: 'steps(14)',
      })
      .add(fly(gsap, picture), '<')
      .add(growBars(gsap, picture), '-=0.35')
      .add(strike(gsap, picture.querySelectorAll('.pass-stamp')), '-=0.2');
  } finally {
    picture.querySelector('.pass-fly').removeAttribute('opacity');
    gsap.set([picture, stub], { clearProps: 'transform,opacity' });
    // The entrance of the style sheet must not follow this one.
    card.dataset.settled = '';
    delete card.dataset.moving;
  }
}
