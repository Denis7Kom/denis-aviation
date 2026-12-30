import { arrivals } from '../motion/arrive.ts';
import { softWheel } from '../motion/wheel.ts';
import { drop } from './drop.ts';
import { lens } from './lens.ts';

const root = document.documentElement;
const nav = document.querySelector<HTMLElement>('#navigation')!;
const links = nav.querySelector<HTMLElement>('.nav-links')!;
const cabinet = nav.querySelector<HTMLElement>('.nav-cabinet')!;
const current = () => links.querySelector<HTMLElement>('a[aria-current="page"]');

// The drop: in the pill of the header, in the bottom menu of phones and tablets.
const phone = matchMedia('(max-width: 950px)');
drop(links, { items: 'a', chosen: () => (phone.matches ? null : current()), hover: true });
const bottom = drop(nav, {
  items: '.nav-links a, .nav-cabinet',
  chosen: () => (phone.matches ? nav.querySelector<HTMLElement>('[aria-current="page"]') : null),
  drag: true,
});
// The requests page belongs to «Рейсы» or to «Кабинет», by the link that led to it.
new MutationObserver(bottom).observe(cabinet, { attributeFilter: ['aria-current'] });
window.addEventListener('pageshow', bottom);

// The switch of the controller block: its tabs are chosen by a press and by the arrow keys (DA-FR-277).
for (const tabs of document.querySelectorAll<HTMLElement>('.procedure-tabs')) {
  const chosen = drop(tabs, {
    items: '[role="tab"]',
    chosen: () => tabs.querySelector<HTMLElement>('[aria-selected="true"]'),
  });
  new MutationObserver(chosen).observe(tabs, {
    subtree: true,
    attributeFilter: ['aria-selected'],
  });
}

// The switch of the model in the hangar: solid or wireframe (DA-FR-355).
for (const modes of document.querySelectorAll<HTMLElement>('.view-modes')) {
  const chosen = drop(modes, {
    items: 'button',
    chosen: () => modes.querySelector<HTMLElement>('[aria-pressed="true"]'),
  });
  new MutationObserver(chosen).observe(modes, {
    subtree: true,
    attributeFilter: ['aria-pressed'],
  });
}

softWheel();
arrivals();

// Bending at the edge. Only Chromium draws an SVG filter under an element; Firefox would leave the pane
// empty, so the engine is asked by name. Phones keep the blur alone: bending costs them battery.
type Brands = { userAgentData?: { brands: { brand: string }[] } };
const chromium = (navigator as Brands).userAgentData?.brands.some(
  ({ brand }) => brand === 'Chromium',
);
const wanted = matchMedia(
  '(min-width: 951px) and (hover: hover) and (pointer: fine) and (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) and (forced-colors: none)',
);
if (chromium && wanted.matches) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  document.body.append(svg);
  lens(links, svg);
  root.dataset.lens = '';
}

// The light on the pane follows the pointer.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let lit: HTMLElement | null = null;
  document.addEventListener(
    'pointermove',
    (event) => {
      const pane = (event.target as Element).closest?.<HTMLElement>('.nav-links');
      if (lit !== pane) lit?.removeAttribute('data-lit');
      lit = pane && window.DKAviation.motion ? pane : null;
      if (!lit) return;
      const box = lit.getBoundingClientRect();
      lit.style.setProperty('--lx', `${event.clientX - box.left}px`);
      lit.style.setProperty('--ly', `${event.clientY - box.top + lit.scrollTop}px`);
      lit.dataset.lit = '';
    },
    { passive: true },
  );
}
