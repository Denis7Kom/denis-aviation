import Lenis from 'lenis';
import { setTitle } from './letters.ts';
import { magnetic, spotlight } from './pointer.ts';

// Movement of the home page (DA-FR-234, 235, 237). Without this file the page is complete.
const title = document.querySelector<HTMLElement>('#hero-title');
if (title) {
  setTitle(title);
  if (window.DKAviation.motion) title.classList.add('title-comes');
  document.addEventListener('aviation:language', () => {
    title.classList.remove('title-comes');
    setTitle(title);
  });
}
spotlight(document.querySelectorAll<HTMLElement>('.explore-tile'));
magnetic(document, '.hero .button.primary, [data-live-reserve]');

// A soft wheel for a mouse only: a finger and a touchpad keep the movement of the system.
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
let lenis: Lenis | undefined;
function wheel(): void {
  const wanted = mouse.matches && window.DKAviation.motion;
  if (wanted && !lenis)
    lenis = new Lenis({
      autoRaf: true,
      lerp: 0.14,
      allowNestedScroll: true,
      // A window over the page scrolls by itself.
      prevent: (node) => Boolean(node.closest('dialog')),
      virtualScroll: ({ event }) =>
        !document.querySelector('dialog[open]') && !fromTouchpad(event as WheelEvent),
    });
  else if (!wanted) {
    lenis?.destroy();
    lenis = undefined;
  }
}
// A wheel gives whole big steps; a touchpad gives many small ones and is smooth already.
function fromTouchpad(event: WheelEvent): boolean {
  return event.deltaMode === 0 && (Math.abs(event.deltaY) < 50 || event.deltaX !== 0);
}
document.addEventListener('aviation:motion', wheel);
mouse.addEventListener('change', wheel);
wheel();

// The flight that is pressed goes over into the flight log (DA-FR-236).
for (const link of document.querySelectorAll<HTMLElement>('.explore-list a'))
  link.addEventListener('click', () => {
    link.querySelector('b')?.style.setProperty('view-transition-name', 'flight-route');
  });
