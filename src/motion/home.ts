import { setTitle } from './letters.ts';
import { magnetic, spotlight } from './pointer.ts';

// Movement of the home page (DA-FR-234, 237). Without this file the page is complete.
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

// The flight that is pressed goes over into the flight log (DA-FR-236).
for (const link of document.querySelectorAll<HTMLElement>('.explore-list a'))
  link.addEventListener('click', () => {
    link.querySelector('b')?.style.setProperty('view-transition-name', 'flight-route');
  });
