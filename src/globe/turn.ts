// A globe turned by hand (DA-FR-275): it follows the pointer, rolls on after a push and stops softly.
export type Centre = { latitude: number; longitude: number };
type Options = {
  /** Pixels of the radius of the globe, so that the place under the finger stays under it. */
  radius: () => number;
  centre: Centre;
  draw: () => void;
  /** The hand has taken the globe: what turned it before must let go. */
  taken: () => void;
};

const POLE = 82;
const SLOWS = 420;
const DEGREE = 180 / Math.PI;

export function push(centre: Centre, across: number, down: number, radius: number): void {
  const squeeze = Math.max(0.35, Math.cos(centre.latitude / DEGREE));
  const longitude = centre.longitude - (across / radius / squeeze) * DEGREE;
  centre.longitude = ((((longitude + 180) % 360) + 360) % 360) - 180;
  centre.latitude = Math.max(-POLE, Math.min(POLE, centre.latitude + (down / radius) * DEGREE));
}

export function turnable(canvas: HTMLElement, options: Options) {
  const { centre, radius, draw, taken } = options;
  let hand: number | null = null;
  let [x, y, moved, frame, last] = [0, 0, 0, 0, 0];
  const speed = { across: 0, down: 0 };
  const waiting = { across: 0, down: 0 };

  function step(now: number): void {
    frame = 0;
    const passed = Math.min(50, now - last || 16);
    last = now;
    if (hand !== null) {
      push(centre, waiting.across, waiting.down, radius());
      const mix = 0.35;
      speed.across += (waiting.across / passed - speed.across) * mix;
      speed.down += (waiting.down / passed - speed.down) * mix;
      waiting.across = waiting.down = 0;
    } else {
      push(centre, speed.across * passed, speed.down * passed, radius());
      const slower = Math.exp(-passed / SLOWS);
      speed.across *= slower;
      speed.down *= slower;
    }
    draw();
    if (hand !== null || Math.hypot(speed.across, speed.down) > 0.012) next();
  }
  function next(): void {
    frame ||= requestAnimationFrame(step);
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button || !event.isPrimary) return;
    hand = event.pointerId;
    [x, y, moved] = [event.clientX, event.clientY, 0];
    speed.across = speed.down = 0;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== hand) return;
    const [across, down] = [event.clientX - x, event.clientY - y];
    moved += Math.hypot(across, down);
    if (moved < 5) return;
    if (!canvas.dataset.held) {
      canvas.dataset.held = '1';
      canvas.setPointerCapture(hand);
      last = performance.now();
      taken();
    }
    [x, y] = [event.clientX, event.clientY];
    waiting.across += across;
    waiting.down += down;
    next();
  });
  const release = (event: PointerEvent) => {
    if (event.pointerId !== hand) return;
    hand = null;
    delete canvas.dataset.held;
    if (!window.DKAviation.motion) speed.across = speed.down = 0;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('keydown', (event) => {
    const way = {
      ArrowLeft: [40, 0],
      ArrowRight: [-40, 0],
      ArrowUp: [0, 40],
      ArrowDown: [0, -40],
    }[event.key];
    if (!way || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    taken();
    push(centre, way[0]!, way[1]!, radius());
    draw();
  });
  return {
    /** The globe is being turned or still rolls: its frames are drawn here. */
    busy: () => frame !== 0,
    /** A press that has turned the globe is not a choice of a place. */
    dragged: () => moved >= 5,
    stop() {
      speed.across = speed.down = 0;
    },
  };
}
