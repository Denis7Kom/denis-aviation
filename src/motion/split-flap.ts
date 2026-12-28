const DIGITS = '0123456789';
const STEP = 55;
const TURNS = 4;

// The time of a flight turns up like on a board of an airport (DA-FR-234): only digits turn, and
// only when the row comes into view for the first time or its time has changed.
export function flap(list: HTMLElement | null): void {
  if (!list) return;
  const shown = new Map<string, string>();
  const board = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        board.unobserve(target);
        const text = target.textContent ?? '';
        const key = target.getAttribute('datetime') ?? text;
        if (shown.get(key) === text) continue;
        shown.set(key, text);
        turn(target as HTMLElement, text);
      }
    },
    { threshold: 0.6 },
  );
  const watch = () => {
    for (const time of list.querySelectorAll('.event-time')) board.observe(time);
  };
  new MutationObserver(watch).observe(list, { childList: true });
  watch();
}

function turn(time: HTMLElement, text: string): void {
  if (!window.DKAviation.motion) return;
  const cells = [...text].map((sign) => {
    const cell = document.createElement('span');
    cell.textContent = sign;
    if (DIGITS.includes(sign)) cell.className = 'flap';
    return cell;
  });
  // The true time stays in the text for a screen reader while the cells turn.
  const whole = document.createElement('span');
  whole.className = 'sr-only';
  whole.textContent = text;
  const board = document.createElement('span');
  board.setAttribute('aria-hidden', 'true');
  board.append(...cells);
  time.replaceChildren(whole, board);
  let tick = 0;
  const flaps = cells.filter(({ className }) => className);
  const goals = flaps.map((cell) => Number(cell.textContent));
  const timer = setInterval(() => {
    tick += 1;
    let turning = false;
    flaps.forEach((cell, index) => {
      const left = TURNS + index - tick;
      if (left < 0) return;
      turning = true;
      cell.textContent = String(((goals[index] ?? 0) + 10 - (left % 10)) % 10);
      cell.animate([{ transform: 'rotateX(-70deg)' }, { transform: 'none' }], STEP);
    });
    if (turning && window.DKAviation.motion && time.isConnected) return;
    clearInterval(timer);
    time.textContent = text;
  }, STEP);
}
