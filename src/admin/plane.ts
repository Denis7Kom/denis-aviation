import { resolveCabinLayout } from '../data/cabin-layouts.js';

// The aircraft of the checklist from above, with the real seats of its cabin (DA-FR-285, 289).
// It fills with what is entered: passengers, fuel in the wings, baggage, doors.
const SVG = 'http://www.w3.org/2000/svg';
const [LEFT, WIDTH, FRONT, BACK] = [179, 42, 122, 452];
const HULL =
  'M200 28c18 0 28 42 28 82v330c0 48-14 120-28 132-14-12-28-84-28-132V110c0-40 10-82 28-82z';
const WINGS =
  'M172 250 22 366q-6 5-6 14v24l156-56zM228 250l150 116q6 5 6 14v24l-156-56zM182 484l-58 44v18l64-16zM218 484l58 44v18l-64-16z';
const TANKS = ['M170 262 28 372v22l142-52z', 'M230 262 372 372v22l-142-52z'];
const DOORS = 'M172 104v14M228 104v14M172 456v14M228 456v14';

type Seat = { id: string };
type Layout = { sections: { rows: { blocks: Seat[][] }[] }[] };

function shape(name: string, attributes: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

export type Load = {
  aboard: number;
  fuel: number;
  baggage: boolean;
  doors: boolean;
  papers: boolean;
};

export function createPlane(aircraft: string, sold: string[]) {
  const layout = resolveCabinLayout(aircraft) as Layout | null;
  const rows = (layout?.sections ?? []).flatMap((section) => section.rows);
  const step = (BACK - FRONT) / Math.max(rows.length, 1);
  const seats = new Map<string, SVGElement>();
  const drawn = rows.flatMap(({ blocks }, row) => {
    const count = blocks.flat().length;
    const aisles = Math.max(blocks.length - 1, 0) * 0.8;
    const side = Math.min(WIDTH / Math.max(count + aisles, 6), 7);
    let x = LEFT + (WIDTH - side * (count + aisles)) / 2;
    return blocks.flatMap((block) => {
      const nodes = block.map(({ id }) => {
        const seat = shape('rect', {
          ...{
            class: 'plane-seat',
            x: (x + side * 0.1).toFixed(2),
            y: (FRONT + row * step).toFixed(2),
          },
          ...{
            width: (side * 0.8).toFixed(2),
            height: Math.min(step * 0.68, 8).toFixed(2),
            rx: 1.2,
          },
        });
        seats.set(id, seat);
        x += side;
        return seat;
      });
      x += side * 0.8;
      return nodes;
    });
  });
  // Sold seats have an outline and are the first to fill.
  const order = [...sold.filter((id) => seats.has(id)), ...seats.keys()];
  for (const id of sold) seats.get(id)?.classList.add('sold');

  const node = shape('svg', { viewBox: '10 20 380 560', class: 'plane', 'aria-hidden': 'true' });
  const fuel = TANKS.map((path, side) => {
    const clip = shape('clipPath', { id: `tank-${side}` });
    clip.append(shape('path', { d: path }));
    const level = shape('rect', {
      class: 'plane-fuel',
      x: side ? 228 : 26,
      y: 258,
      width: 148,
      height: 140,
    });
    const tank = shape('g', { 'clip-path': `url(#tank-${side})` });
    tank.append(level);
    node.append(clip, tank);
    return level;
  });
  const wings = shape('path', { class: 'plane-hull plane-wings', d: WINGS });
  node.prepend(wings);
  const nose = shape('path', {
    class: 'plane-nose',
    d: 'M200 44c9 0 15 20 18 44h-36c3-24 9-44 18-44z',
  });
  const hold = shape('rect', { class: 'plane-hold', x: 186, y: 474, width: 28, height: 40, rx: 8 });
  const doors = shape('path', { class: 'plane-doors', d: DOORS });
  node.append(shape('path', { class: 'plane-hull', d: HULL }), nose, ...drawn, hold, doors);

  return {
    node,
    // `fuel` is a share of the tanks that are drawn, from 0 to 1.
    show(load: Load) {
      const taken = new Set([...new Set(order)].slice(0, load.aboard));
      for (const [id, seat] of seats) seat.classList.toggle('on', taken.has(id));
      for (const level of fuel)
        level.style.transform = `translateY(${Math.round(140 * (1 - Math.min(load.fuel, 1)))}px)`;
      hold.classList.toggle('on', load.baggage);
      doors.classList.toggle('on', load.doors);
      nose.classList.toggle('on', load.papers);
    },
  };
}
