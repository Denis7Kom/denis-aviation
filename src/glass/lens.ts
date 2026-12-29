// The edge of the glass bends what lies under it (DA-FR-270). A picture tells the browser where to take
// each pixel from: red is the shift across, green the shift down, 128 is «no shift».
const EDGE = 16;
const SHIFT = 34;

export type Shift = [across: number, down: number];

// The shift at a point of a rounded pane, from -1 to 1. In the middle the glass is flat.
export function bend(x: number, y: number, width: number, height: number, radius: number): Shift {
  const round = Math.min(radius, width / 2, height / 2);
  const fromMiddle: Shift = [x - width / 2, y - height / 2];
  const inner: Shift = [
    Math.max(Math.abs(fromMiddle[0]) - (width / 2 - round), 0),
    Math.max(Math.abs(fromMiddle[1]) - (height / 2 - round), 0),
  ];
  const toCorner = Math.hypot(...inner);
  const depth = round - toCorner;
  if (depth < 0 || depth >= EDGE || toCorner === 0) return [0, 0];
  const strength = (1 - depth / EDGE) ** 2;
  return [
    (-Math.sign(fromMiddle[0]) * strength * inner[0]) / toCorner,
    (-Math.sign(fromMiddle[1]) * strength * inner[1]) / toCorner,
  ];
}

function picture(width: number, height: number, radius: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(width, height);
  for (let y = 0, at = 0; y < height; y++)
    for (let x = 0; x < width; x++, at += 4) {
      const [across, down] = bend(x + 0.5, y + 0.5, width, height, radius);
      image.data.set([128 + across * 127, 128 + down * 127, 128, 255], at);
    }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

const SVG = 'http://www.w3.org/2000/svg';
let count = 0;

function shape(name: string, attributes: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

export function lens(node: HTMLElement, defs: SVGElement): void {
  const id = `glass-lens-${++count}`;
  const filter = shape('filter', { id, 'color-interpolation-filters': 'sRGB' });
  const map = shape('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'map' });
  filter.append(
    map,
    shape('feDisplacementMap', {
      in: 'SourceGraphic',
      in2: 'map',
      scale: SHIFT,
      xChannelSelector: 'R',
      yChannelSelector: 'G',
    }),
  );
  defs.append(filter);
  let size = '';
  new ResizeObserver(() => {
    const [width, height] = [node.offsetWidth, node.offsetHeight];
    if (!width || !height || size === `${width} ${height}`) return;
    size = `${width} ${height}`;
    map.setAttribute('width', String(width));
    map.setAttribute('height', String(height));
    const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
    map.setAttribute('href', picture(width, height, radius));
    node.style.backdropFilter = `blur(3px) url(#${id}) saturate(2) brightness(0.7)`;
  }).observe(node);
}
