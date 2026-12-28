const HARDEST = 3000;

// The simulator keeps the speed of the last touchdown, also from the flight before. It belongs to
// this landing when it has changed since the aircraft was in the air (DA-FR-231). Feet per second
// in, whole feet per minute out; 0 while there is no landing.
export function landingWatch() {
  let inTheAir = null;
  return ({ onGround, touchdown }) => {
    if (!Number.isFinite(touchdown)) return 0;
    if (!onGround) inTheAir = touchdown;
    if (onGround !== true || inTheAir === null || touchdown === inTheAir) return 0;
    const rate = Math.round(Math.abs(touchdown) * 60);
    return rate <= HARDEST ? rate : 0;
  };
}
