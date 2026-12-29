import { arrivals } from '../motion/arrive.ts';
import { softWheel } from '../motion/wheel.ts';
import { drop } from './drop.ts';
import { lens } from './lens.ts';

const root = document.documentElement;
const nav = document.querySelector<HTMLElement>('#navigation')!;
const links = nav.querySelector<HTMLElement>('.nav-links')!;
const cabinet = nav.querySelector<HTMLDetailsElement>('.nav-cabinet')!;
const summary = cabinet.querySelector<HTMLElement>('summary')!;
const languages = nav.querySelector<HTMLElement>('.languages')!;
const current = () => links.querySelector<HTMLElement>('a[aria-current="page"]');

// The drop: in the pill of the header, in the bottom menu of phones and tablets, in the language switch.
const phone = matchMedia('(max-width: 950px)');
drop(links, { items: 'a', chosen: () => (phone.matches ? null : current()), hover: true });
const bottom = drop(nav, {
  items: '.nav-links a, .nav-cabinet summary',
  chosen: () => {
    if (!phone.matches) return null;
    return cabinet.open || cabinet.hasAttribute('aria-current') ? summary : current();
  },
  drag: true,
});
cabinet.addEventListener('toggle', bottom);
window.addEventListener('pageshow', bottom);
const language = drop(languages, {
  items: 'button',
  chosen: () => languages.querySelector<HTMLElement>('[aria-pressed="true"]'),
});
document.addEventListener('aviation:language', language);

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
  for (const node of [
    links,
    summary,
    ...document.querySelectorAll<HTMLElement>('#search-open, #help-open'),
  ])
    lens(node, svg);
  root.dataset.lens = '';
}

// The light on the pane follows the pointer.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let lit: HTMLElement | null = null;
  document.addEventListener(
    'pointermove',
    (event) => {
      const pane = (event.target as Element).closest?.<HTMLElement>(
        '.nav-links, .nav-cabinet summary, #help-open, #search-open, .cabinet-menu',
      );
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
