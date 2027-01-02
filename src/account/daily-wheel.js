import { dailyRewards, dailySectors } from '../data/skyclub-daily-spin.js';

// The only geometry source is the shared half-percent sector table. 0 points up,
// positive units travel clockwise, exactly as dailyRotation() aligns the pointer.
const NS = 'http://www.w3.org/2000/svg';
const CENTER = 180;
const RADIUS = 176;
const LABEL_RADIUS = 145;
const angle = (unit) => (unit / 200) * 2 * Math.PI;
const point = (r, a) => [CENTER + Math.sin(a) * r, CENTER - Math.cos(a) * r];
const coordinate = (n) => Number(n.toFixed(7));
export function dailyWedgeGeometry({ start, end }) {
  const first = point(RADIUS, angle(start)).map(coordinate);
  const last = point(RADIUS, angle(end)).map(coordinate);
  const [x, y] = point(LABEL_RADIUS, angle((start + end) / 2)).map(coordinate);
  return {
    path: `M ${CENTER} ${CENTER} L ${first.join(' ')} A ${RADIUS} ${RADIUS} 0 ${end - start > 100 ? 1 : 0} 1 ${last.join(' ')} Z`,
    x,
    y,
    rotation: ((start + end) / 400) * 360,
    // At 1% the gold wedge is intentionally too narrow for a legible 500 label;
    // the existing jackpot banner and accessible reward list name it instead.
    label: end - start >= 7,
  };
}
const node = (tag, attributes = {}) => {
  const element = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
};
let instance = 0;
export function renderDailyWheel(rotor) {
  const prefix = 'daily-wedge-' + ++instance + '-';
  const svg = node('svg', {
    class: 'daily-wheel-graphic',
    viewBox: '0 0 360 360',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  const definitions = node('defs');
  for (const { sm } of dailyRewards) {
    const gradient = node('radialGradient', {
      id: prefix + sm,
      class: 'daily-color-' + sm,
      gradientUnits: 'userSpaceOnUse',
      cx: CENTER,
      cy: CENTER,
      r: RADIUS,
    });
    for (const [offset, shade] of [
      ['0%', 'deep'],
      ['68%', 'base'],
      ['100%', 'light'],
    ])
      gradient.append(node('stop', { offset, 'data-daily-shade': shade }));
    definitions.append(gradient);
  }
  svg.append(definitions);
  const wedges = node('g', { class: 'daily-wedges' });
  const labels = node('g', { class: 'daily-sector-labels' });
  for (const [index, sector] of dailySectors.entries()) {
    const { path, x, y, rotation, label } = dailyWedgeGeometry(sector);
    wedges.append(
      node('path', {
        d: path,
        fill: 'url(#' + prefix + sector.sm + ')',
        'data-daily-sector': index,
        'data-sm': sector.sm,
      }),
    );
    if (label) {
      const text = node('text', {
        x,
        y,
        transform: `rotate(${rotation} ${x} ${y})`,
        'data-daily-label': index,
      });
      text.textContent = String(sector.sm);
      labels.append(text);
    }
  }
  svg.append(
    wedges,
    node('circle', {
      class: 'daily-wheel-inner-rim',
      cx: CENTER,
      cy: CENTER,
      r: RADIUS - 1,
      fill: 'none',
    }),
    labels,
  );
  rotor.replaceChildren(svg);
}
