// Draws one deck of an aircraft (DA-FR-158, DA-FR-169). Everything is measured along the aircraft
// from the nose (`l`) and across it from the centre line (`a`, seat A on the positive side);
// `point` turns that into the page: nose to the left on a wide page, nose up on a phone.
import { drawSeat, seatMark } from './seat-art.js';

const AISLE = 27;
const LENGTH = {
  wide: { first: 62, business: 35, comfort: 30, economy: 27 },
  narrow: { business: 46, comfort: 31, economy: 28 },
};
const ROOM = 31;
const BAR = 84;
const GAP = 14;
const ROWS = ['front', 'quiet', 'last'];

const range = (value, low, high) => Math.min(high, Math.max(low, value));

// `close`: a mouse is exact enough for seats of 20 px along the aircraft, a finger is not.
export function drawDeck(source, { tall, width, close = false, measureOnly = false }) {
  const { plan, wing, rearEngines, serviceClearance, overwing } = source;
  const parts = plan.filter(({ cabin }) => cabin);
  const wide = parts.some(({ letters }) => letters.split('/').length === 3);
  const isSuite = (cabin) => cabin === 'first' || (wide && cabin === 'business');
  // The width of each lane between the aisles, in seats of Economy.
  const lanes = (wide ? [0, 1, 2] : [0, 1]).map((lane) =>
    Math.max(
      ...parts.map(
        ({ cabin, letters }) => letters.split('/')[lane].length * (isSuite(cabin) ? 1.6 : 1),
      ),
    ),
  );
  const across = lanes.reduce((sum, seats) => sum + seats, 0);
  const aisles = lanes.length - 1;
  const aisle = tall && wide ? 24 : AISLE;
  const seat = tall ? range((width - 44 - aisles * aisle) / across, 24, 32) : 26;
  const cabin = across * seat + aisles * aisle;
  const half = cabin / 2 + 12;
  let nose = tall ? 118 : Math.max(88, half * 0.78);
  let tail = wing ? (tall ? 200 : Math.max(150, half * 1.12)) : 84;

  const sizes = LENGTH[wide ? 'wide' : 'narrow'];
  const size = (item) => {
    if (item.room) {
      if (item.room[1] === 'bar') return BAR;
      if (serviceClearance && item.door) return item.room.some(Boolean) ? ROOM + 22 : 22;
      return ROOM;
    }
    if (item.wall) return GAP;
    return item.rows.length * sizes[item.cabin];
  };
  const cabins = plan.reduce((sum, item) => sum + size(item), 0);
  // A short cabin is stretched to the width of the page. A long one is pressed together, then its
  // nose and tail, but a cell of a seat is never narrower than 24 px (DA-FR-246).
  const stretch =
    tall || !wing
      ? 1
      : range(
          (width - (nose + tail) * (close ? 0.72 : 1) - 42) / cabins,
          close ? 0.741 : 0.9,
          1.35,
        );
  if (!tall && wing) {
    const ends = range((width - 42 - cabins * stretch) / (nose + tail), 0.64, 1);
    nose *= ends;
    tail *= ends;
  }
  const end = nose + cabins * stretch;
  const length = end + tail;
  const engines = source.engines === 4 ? [72, 176] : [wide ? 96 : 72];
  let depth = cabin + 90;
  if (tall) depth = width;
  else if (wing) depth = 2 * (half + engines.at(-1) + (wide ? 66 : 74));

  const sheet = [tall ? width : length + 40, tall ? length + 44 : depth].map(Math.round);
  // Fit checks need dimensions only, not the SVG or artwork of every seat.
  if (measureOnly) return { width: sheet[0], height: sheet[1] };

  const point = (l, a) => (tall ? [width / 2 - a, l + 10] : [l + 8, depth / 2 + a]);
  const at = (l, a) =>
    point(l, a)
      .map((value) => value.toFixed(1))
      .join(' ');
  const frame = (l0, l1, a0, a1) => {
    const [x0, y0] = point(l0, a0);
    const [x1, y1] = point(l1, a1);
    return {
      x: Math.min(x0, x1),
      y: Math.min(y0, y1),
      width: Math.abs(x1 - x0),
      height: Math.abs(y1 - y0),
    };
  };
  const box = (name, radius, ...place) => {
    const { x, y, width: w, height: h } = frame(...place);
    return `<rect class="${name}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${radius}"/>`;
  };

  // The edges of every lane, from the side of seat A.
  let edge = cabin / 2;
  const sides = lanes.map((seats) => {
    const lane = [edge, edge - seats * seat];
    edge = lane[1] - aisle;
    return lane;
  });

  const icon = (kind, l, a) => {
    const [x, y] = point(l, a);
    const path =
      kind === 'bar'
        ? '<path class="aircraft-cup" d="M2.5 1.5h13L9 8.5zM9 8.5V15M5.5 15h7"/>'
        : kind === 'galley'
          ? '<path class="aircraft-cup" d="M2 5h9v5a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3zM11 6.3h1.6a2 2 0 0 1 0 4H11M5 .6v1.8M8 .6v1.8"/>'
          : '<circle cx="5" cy="2.6" r="2"/><path d="M2.4 5.6h5.2l.6 5H7V16H3v-5.4H1.8z"/><circle cx="13.4" cy="2.6" r="2"/><path d="M11.6 5.6h3.6l2 6h-2V16h-3.6v-4.4h-2z"/>';
    return `<g class="aircraft-icon" transform="translate(${(x - 9).toFixed(1)} ${(y - 8).toFixed(1)})">${path}</g>`;
  };

  const seats = [];
  let rooms = '';
  let numbers = '';
  let windows = '';
  let signs = '';
  const doors = [];
  const cell = (kind, l0, l1, [a0, a1]) =>
    box('aircraft-room', 4, l0 + 3, l1 - 3, a0, a1) + icon(kind, (l0 + l1) / 2, (a0 + a1) / 2);

  // A counter in the shape of a horseshoe, sofas along the walls.
  const drawBar = (l0, l1) => {
    const middle = (l0 + l1) / 2;
    const r = (l1 - l0) * 0.3;
    const reach = half * 0.42;
    let bar = `<path class="aircraft-bar" d="M${at(middle - r, reach)}L${at(middle, reach)}C${at(middle + r * 1.3, reach)} ${at(middle + r * 1.3, -reach)} ${at(middle, -reach)}L${at(middle - r, -reach)}"/>`;
    for (const side of [1, -1])
      bar += box('aircraft-sofa', 5, l0 + 8, l1 - 8, side * (half - 10), side * (half - 24));
    for (const [x, a] of [
      [middle - r * 0.4, reach + 11],
      [middle + r * 0.5, reach + 5],
      [middle + r * 1.35, reach * 0.36],
      [middle + r * 1.35, -reach * 0.36],
      [middle + r * 0.5, -reach - 5],
      [middle - r * 0.4, -reach - 11],
    ]) {
      const [cx, cy] = point(x, a);
      bar += `<circle class="aircraft-stool" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4"/>`;
    }
    return bar + icon('bar', middle - r * 0.2, 0);
  };

  let l = nose;
  for (const item of plan) {
    const next = l + size(item) * stretch;
    if (item.wall) {
      const middle = (l + next) / 2;
      rooms += box('aircraft-wall', 1, middle - 1, middle + 1, half - 4, 4 - half);
    } else if (item.room) {
      const [left, centre, right] = item.room;
      const outer = item.door && !serviceClearance ? seat * 0.6 : 0;
      // Preserve the clear cross-cabin doorway ahead of the service block.
      const fixtures = serviceClearance && item.door ? l + 22 * stretch : l;
      const doorway = serviceClearance ? (fixtures + l) / 2 : (l + next) / 2;
      const last = sides.at(-1);
      if (left === 'wc2') {
        const middle = (sides[0][0] - outer + sides[0][1]) / 2;
        rooms +=
          cell('wc', fixtures, next, [sides[0][0] - outer, middle + 1.5]) +
          cell('wc', fixtures, next, [middle - 1.5, sides[0][1]]);
      } else if (left) rooms += cell(left, fixtures, next, [sides[0][0] - outer, sides[0][1]]);
      if (right) rooms += cell(right, fixtures, next, [last[0], last[1] + outer]);
      if (centre === 'bar') rooms += drawBar(l, next);
      else if (centre && wide) {
        const [a0, a1] = sides[1];
        const middle = (a0 + a1) / 2;
        if (centre === 'wc2')
          rooms +=
            cell('wc', fixtures, next, [a0, middle + 1.5]) +
            cell('wc', fixtures, next, [middle - 1.5, a1]);
        else rooms += cell(centre, fixtures, next, [a0, a1]);
      }
      if (item.door) doors.push([doorway, 10]);
    } else {
      const pitch = (next - l) / item.rows.length;
      const suite = isSuite(item.cabin);
      // Where the seats of a lane begin and how wide one is. Seats of a side lane keep to the
      // window, those of the centre lane to the centre line.
      const settle = (lane, count) => {
        const [a0, a1] = sides[lane];
        const own = Math.min((a0 - a1) / count, seat * (suite ? 1.9 : 1.32));
        if (lane === 0) return [a0, own];
        if (lane === sides.length - 1) return [a1 + own * count, own];
        return [(a0 + a1) / 2 + (own * count) / 2, own];
      };
      // What each lane takes up. A row without seats there is as wide as the others of its cabin.
      const widest = sides.map((_, lane) =>
        Math.max(...item.rows.map(({ blocks }) => blocks[lane].length)),
      );
      const taken = (row) =>
        sides.map((side, lane) => {
          const count = row.blocks[lane].length || widest[lane];
          if (!count) return side;
          const [start, own] = settle(lane, count);
          return [start, start - own * count];
        });
      item.rows.forEach((row, index) => {
        const l0 = l + index * pitch;
        const l1 = l0 + pitch;
        if (row.exit && (!wide || overwing)) doors.push([l0 + pitch * 0.4, 7]);
        row.blocks.forEach((block, lane) => {
          const [a0, a1] = sides[lane];
          if (row.wc[lane]) rooms += cell('wc', l0 - 2, l1 + 2, [a0, a1]);
          if (!block.length) return;
          const [start, own] = settle(lane, block.length);
          block.forEach((data, column) => {
            const place = frame(l0, l1, start - column * own, start - (column + 1) * own);
            // Where the chair stands in its cabin: by the window or by the aisle.
            const centre = wide && lanes.length === 3 && lane === 1;
            const windowAtA = centre ? column === 0 : lane === 0;
            const byWindow = centre ? !data.attributes.includes('pair') : row.number % 2 === 1;
            const towardA = windowAtA === byWindow;
            const art = drawSeat({
              cabin: item.cabin,
              suite,
              // The positive side is the end of the page on a wide page and its start on a phone.
              close: towardA === tall ? 'start' : 'end',
              console: (centre ? column === 0 : lane > 0) !== tall,
              tall,
              along: tall ? place.height : place.width,
              across: tall ? place.width : place.height,
            });
            seats.push({ seat: data, suite, art, ...place });
          });
        });
        // The number of the row, in the middle of every aisle (DA-FR-292).
        const edges = taken(row);
        edges.slice(1).forEach(([facing], lane) => {
          const [x, y] = point((l0 + l1) / 2, (edges[lane][1] + facing) / 2);
          numbers += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${row.number}</text>`;
        });
        // A special row has its sign on the hull in place of the window.
        const special = ROWS.find((id) =>
          row.blocks.some((block) => block.some(({ attributes }) => attributes.includes(id))),
        );
        for (const side of [1, -1]) {
          if (special) {
            const [cx, cy] = point((l0 + l1) / 2, side * (half - 0.5));
            signs += `<g transform="translate(${(cx - 6.6).toFixed(1)} ${(cy - 6.8).toFixed(1)}) scale(1.4)"><circle class="seat-badge" cx="4.7" cy="4.8" r="5"/>${seatMark(special)}</g>`;
            continue;
          }
          windows += box(
            'aircraft-window',
            1.4,
            (l0 + l1) / 2 - 3,
            (l0 + l1) / 2 + 3,
            side * (half - 2.6),
            side * (half - 5.4),
          );
        }
      });
    }
    l = next;
  }

  const front = 8;
  const from = nose + 8;
  const reach = from - front;
  // The nose is an ogive, the tail narrows in a long cone to the exhaust of the auxiliary engine.
  const hull = `M${at(front, 0)}C${at(front, half * 0.34)} ${at(front + reach * 0.42, half)} ${at(from, half)}L${at(end - 8, half)}C${at(end + tail * 0.34, half)} ${at(length - 40, half * 0.3)} ${at(length - 7, 8)}Q${at(length - 2, 0)} ${at(length - 7, -8)}C${at(length - 40, -half * 0.3)} ${at(end + tail * 0.34, -half)} ${at(end - 8, -half)}L${at(from, -half)}C${at(front + reach * 0.42, -half)} ${at(front, -half * 0.34)} ${at(front, 0)}Z`;

  const shape = (fill, points) =>
    `<path class="aircraft-wing" fill="${fill}" d="M${points.map(([x, a]) => at(x, a)).join('L')}Z"/>`;
  let wings = '';
  let fin = '';
  if (wing) {
    // The place of the wing on a real airliner: it starts about a third of the way from the nose.
    const root = length * 0.345;
    const chord = length * 0.225;
    const tip = half + (tall ? 420 : 340);
    const span = tip - half;
    const kink = half + span * 0.36;
    const lead = (a) => root + (a - half) * 0.62;
    const trail = (a) =>
      a < kink
        ? root + chord + (a - half) * 0.04
        : root + chord + (kink - half) * 0.04 + (a - kink) * 0.42;
    const r = wide ? 31 : 24;
    for (const side of [1, -1]) {
      const line = (edgeAt, from, to) =>
        `<path class="aircraft-line" d="M${at(edgeAt(half + from), side * (half + from))}L${at(edgeAt(half + to), side * (half + to))}"/>`;
      const metal = `url(#aircraft-metal-${side > 0 ? 'a' : 'k'})`;
      const mounts = engines.map((from) => {
        const a = half + (rearEngines ? 13 : from);
        const e = rearEngines ? end + tail * 0.08 : lead(a) - r * 1.95;
        return { e, p: (x, y) => at(e + x * r, side * a + r * y) };
      });
      // The engines hang under the wing: only the pylon is seen above it.
      for (const { p } of mounts)
        wings +=
          `<path class="aircraft-core" d="M${p(2.6, -0.62)}L${p(3.9, -0.3)}Q${p(4.05, 0)} ${p(3.9, 0.3)}L${p(2.6, 0.62)}Z"/>` +
          `<path class="aircraft-engine" fill="url(#aircraft-nacelle)" d="M${p(0.16, -0.86)}C${p(0.9, -1.08)} ${p(2, -1.06)} ${p(3, -0.72)}L${p(3, 0.72)}C${p(2, 1.06)} ${p(0.9, 1.08)} ${p(0.16, 0.86)}Z"/>` +
          `<path class="aircraft-lip" d="M${p(0.16, -0.86)}Q${p(-0.1, 0)} ${p(0.16, 0.86)}L${p(0.42, 0.95)}Q${p(0.16, 0)} ${p(0.42, -0.95)}Z"/>` +
          `<path class="aircraft-line" d="M${p(1.5, -1.05)}Q${p(1.3, 0)} ${p(1.5, 1.05)}"/>`;
      wings += shape(metal, [
        [lead(half) - 16, side * (half - 6)],
        [lead(half + 26), side * (half + 26)],
        [lead(tip), side * tip],
        [trail(tip), side * tip],
        [trail(kink), side * kink],
        [trail(half) + 10, side * (half - 6)],
      ]);
      for (const { p } of rearEngines ? [] : mounts)
        wings += `<path class="aircraft-pylon" d="M${p(1.1, 0)}Q${p(1.6, -0.1)} ${p(2, -0.1)}L${p(2.7, 0)}L${p(2, 0.1)}Q${p(1.6, 0.1)} ${p(1.1, 0)}Z"/>`;
      // The slats in front, the flaps with the fairings of their tracks behind.
      wings += line((a) => lead(a) + 11, 30, span);
      wings += line((a) => trail(a) - chord * 0.17, 4, span * 0.36);
      wings += line((a) => trail(a) - chord * 0.15, span * 0.36, span * 0.78);
      for (const share of [0.12, 0.3, 0.5, 0.66]) {
        const a = half + span * share;
        wings += `<path class="aircraft-flap" d="M${at(trail(a) - chord * 0.14, side * a)}L${at(trail(a) + 8, side * a)}"/>`;
      }
      // The tailplane: swept, with a round tip and an elevator.
      const base = end + tail * 0.34;
      const deep = tail * 0.4;
      const inner = half * 0.3;
      const reachOut = half + (wide ? 92 : 78);
      const edge = (a) => base + (a - inner) * 0.46;
      const outer = edge(reachOut) + deep * 0.42;
      wings += `<path class="aircraft-wing" fill="${metal}" d="M${at(base, side * inner)}L${at(edge(reachOut - 8), side * (reachOut - 8))}Q${at(edge(reachOut), side * reachOut)} ${at(edge(reachOut) + 9, side * reachOut)}L${at(outer, side * reachOut)}L${at(base + deep * 1.12, side * inner)}Z"/>`;
      wings += `<path class="aircraft-line" d="M${at(outer - deep * 0.14, side * reachOut)}L${at(base + deep * 0.8, side * inner)}"/>`;
    }
    // The fin from above is a thin blade along the tail.
    const blade = end + tail * 0.22;
    const last = length + 2;
    fin = `<path class="aircraft-fin" d="M${at(blade, 0)}Q${at(blade + tail * 0.3, 4.5)} ${at(blade + tail * 0.45, 4.5)}L${at(last, 1.4)}L${at(last, -1.4)}L${at(blade + tail * 0.45, -4.5)}Q${at(blade + tail * 0.3, -4.5)} ${at(blade, 0)}Z"/>`;
  }

  let exits = '';
  for (const [middle, reach] of doors)
    for (const side of [1, -1]) {
      exits += box(
        'aircraft-door',
        2,
        middle - reach,
        middle + reach,
        side * (half + 2.5),
        side * (half - 2.5),
      );
      exits += `<path class="aircraft-arrow" d="M${at(middle - 5, side * (half + 8))}L${at(middle, side * (half + 14))}L${at(middle + 5, side * (half + 8))}"/>`;
    }

  // Six panes of the cockpit in a band around the nose, narrow pillars between them.
  const c = front + reach * 0.3;
  const deepPane = reach * 0.14;
  const band = (share) => {
    const a = half * share;
    const bend = reach * 0.62 * share * share * 1.5;
    return [c + bend, a];
  };
  let cockpit = '';
  for (const side of [1, -1])
    for (const [near, far] of [
      [0.015, 0.2],
      [0.225, 0.385],
      [0.41, 0.53],
    ]) {
      const [x0, a0] = band(near);
      const [x1, a1] = band(far);
      const thin = far > 0.5 ? 0.55 : 1;
      cockpit += `<path class="aircraft-cockpit" d="M${at(x0, side * a0)}L${at(x1, side * a1)}L${at(x1 + deepPane * thin, side * a1 * 0.93)}L${at(x0 + deepPane, side * a0 * 0.95)}Z"/>`;
    }
  cockpit += `<path class="aircraft-line" d="M${at(front + reach * 0.13, half * 0.33)}Q${at(front + reach * 0.2, 0)} ${at(front + reach * 0.13, -half * 0.33)}"/>`;

  // The light falls on the middle of the fuselage and fades to its sides.
  const lit = (id, stops, back) =>
    `<linearGradient id="${id}" ${tall ? `x1="${back ? 1 : 0}" x2="${back ? 0 : 1}"` : `x2="0" y1="${back ? 1 : 0}" y2="${back ? 0 : 1}"`}>${stops
      .map(([offset, name]) => `<stop offset="${offset}" class="${name}"/>`)
      .join('')}</linearGradient>`;
  const metal = [
    [0, 'aircraft-shade'],
    [0.25, 'aircraft-light'],
    [1, 'aircraft-shade'],
  ];
  const nacelle = [
    [0, 'aircraft-shade'],
    [0.4, 'aircraft-top'],
    [1, 'aircraft-shade'],
  ];
  const paint = [
    [0, 'aircraft-side'],
    [0.22, 'aircraft-top'],
    [0.78, 'aircraft-top'],
    [1, 'aircraft-side'],
  ];
  const svg =
    `<svg class="aircraft-drawing" viewBox="0 0 ${sheet.join(' ')}" width="${sheet[0]}" height="${sheet[1]}" aria-hidden="true"><defs>` +
    lit('aircraft-paint', paint) +
    lit('aircraft-metal-a', metal, tall) +
    lit('aircraft-metal-k', metal, !tall) +
    lit('aircraft-nacelle', nacelle) +
    `</defs><g class="aircraft-shell">${wings}<path class="aircraft-hull" fill="url(#aircraft-paint)" d="${hull}"/></g>` +
    `${cockpit}${fin}${windows}${signs}${exits}${rooms}<g class="aircraft-numbers">${numbers}</g></svg>`;
  return { svg, seats, width: sheet[0], height: sheet[1] };
}
