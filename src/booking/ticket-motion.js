// Movement of the paper ticket (DA-FR-159): it drops in, its letters turn over, and after the
// reservation it gets a stamp and loses its stub, as the ticket of TaxiLux does.
const TIMING = {
  drop: 520,
  letter: 260,
  stagger: 45,
  stamp: 300,
  look: 420,
  shake: 200,
  tear: 640,
};
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function dropTicket(ticket) {
  if (still()) return;
  ticket.animate(
    [
      { transform: 'translateY(-72px) rotate(-4deg)', opacity: 0 },
      { transform: 'translateY(6px) rotate(0.8deg)', opacity: 1, offset: 0.7 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: TIMING.drop, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  );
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

// Resolves when the stub is gone.
export async function tearTicket(ticket) {
  const body = ticket.querySelector('.air-ticket-body');
  const stub = ticket.querySelector('.air-ticket-stub');
  const stamp = ticket.querySelector('.air-ticket-stamp');
  if (still()) return;
  stamp.hidden = false;
  const play = (element, frames, options) => element.animate(frames, options).finished;
  try {
    await play(
      stamp,
      [
        { transform: 'rotate(-18deg) scale(1.9)', opacity: 0 },
        { transform: 'rotate(-8deg) scale(1)', opacity: 1 },
      ],
      { duration: TIMING.stamp, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)', fill: 'both' },
    );
    await new Promise((resolve) => setTimeout(resolve, TIMING.look));
    await play(
      body,
      [0, -3, 2, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: TIMING.shake },
    );
    await play(
      stub,
      [
        { transform: 'none', opacity: 1 },
        { transform: 'translate(10px, 4px) rotate(4deg)', opacity: 1, offset: 0.25 },
        { transform: 'translate(56px, 120px) rotate(24deg)', opacity: 0 },
      ],
      { duration: TIMING.tear, easing: 'cubic-bezier(0.45, 0, 0.9, 0.55)', fill: 'forwards' },
    );
  } finally {
    stamp.hidden = true;
    for (const part of [stub, stamp]) part.getAnimations().forEach((run) => run.cancel());
  }
}
