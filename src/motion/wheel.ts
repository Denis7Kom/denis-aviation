import Lenis from 'lenis';

// A soft wheel for a mouse on every page (DA-FR-235): a finger and a touchpad keep the movement of the system.
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
let lenis: Lenis | undefined;

// These windows and scenes use the wheel themselves.
const OWN = 'dialog, .maplibregl-map, .xterm, #aircraft';

// A wheel gives whole big steps; a touchpad gives many small ones and is smooth already.
function fromTouchpad(event: WheelEvent): boolean {
  return event.deltaMode === 0 && (Math.abs(event.deltaY) < 50 || event.deltaX !== 0);
}
function follow(): void {
  const wanted = mouse.matches && window.DKAviation.motion;
  if (wanted && !lenis)
    lenis = new Lenis({
      autoRaf: true,
      lerp: 0.14,
      allowNestedScroll: true,
      prevent: (node) => Boolean(node.closest(OWN)),
      virtualScroll: ({ event }) =>
        !document.querySelector('dialog[open]') && !fromTouchpad(event as WheelEvent),
    });
  else if (!wanted) {
    lenis?.destroy();
    lenis = undefined;
  }
}

export function softWheel(): void {
  document.addEventListener('aviation:motion', follow);
  mouse.addEventListener('change', follow);
  follow();
}
