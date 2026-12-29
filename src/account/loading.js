// What «Кабинет» shows until its data comes (DA-FR-309): one drawing with a caption in the first
// card, and quiet lines in the others. The movement lives in style.css; without it the drawing stands still.
const SVG = 'http://www.w3.org/2000/svg';
// One arc of a circle around (160, 230), so that the aircraft only turns around its centre.
const ARC = 'M31.4 76.8A200 200 0 0 1 288.6 76.8';
const AIRCRAFT =
  'M21 16v-2l-8-5V3.5C13 2.7 12.3 2 11.5 2S10 2.7 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z';

function shape(tag, attributes, ...children) {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

function span(className, ...children) {
  const element = document.createElement('span');
  element.className = className;
  element.append(...children);
  return element;
}

// An aircraft on its way between two airports, with the words under it.
export function flightLoader(title, detail) {
  const drawing = shape(
    'svg',
    { viewBox: '0 0 320 96', 'aria-hidden': 'true', focusable: 'false' },
    shape('path', { class: 'loader-route', d: ARC }),
    shape('path', { class: 'loader-flown', d: ARC, pathLength: '100' }),
    shape('circle', { class: 'loader-airport', cx: '31.4', cy: '76.8', r: '4.5' }),
    shape('circle', { class: 'loader-airport', cx: '288.6', cy: '76.8', r: '4.5' }),
    shape(
      'g',
      { class: 'loader-aircraft' },
      shape('path', {
        d: AIRCRAFT,
        transform: 'translate(160 30) rotate(90) translate(-11.5 -12)',
      }),
    ),
  );
  const loader = span(
    'flight-loader',
    drawing,
    span('loader-title', title),
    ' ',
    span('loader-detail', detail),
  );
  // The line of status of the page says the words to a screen reader, once.
  loader.setAttribute('aria-hidden', 'true');
  return loader;
}

// The place of the lines that are still to come.
export function waitingLines() {
  const lines = span('waiting-lines', span(''), span(''), span(''));
  lines.setAttribute('aria-hidden', 'true');
  return lines;
}
