// Draws one deck of an aircraft (DA-FR-158, DA-FR-169). Everything is measured along the aircraft
// from the nose (`l`) and across it from the centre line (`a`, seat A on the positive side);
// `point` turns that into the page: nose to the left on a wide page, nose up on a phone.
import { drawSeat, seatMark } from './seat-art.js';

const AISLE = 27;
const LENGTH = {
  wide: { first: 52, business: 33, comfort: 27, economy: 25 },
  narrow: { business: 46, comfort: 31, economy: 28 },
};
const ROOM = 31;
const BAR = 84;
const GAP = 14;
const ROWS = ['front', 'quiet', 'last'];

const range = (value, low, high) => Math.min(high, Math.max(low, value));

export function drawDeck(source, { tall, width }) {
  const { plan, wing } = source;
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
  const nose = tall ? 112 : 66;
  const tail = wing ? (tall ? 170 : 96) : 70;

  const sizes = LENGTH[wide ? 'wide' : 'narrow'];
  const size = (item) => {
    if (item.room) return item.room[1] === 'bar' ? BAR : ROOM;
    if (item.wall) return GAP;
    return item.rows.length * sizes[item.cabin];
  };
  const cabins = plan.reduce((sum, item) => sum + size(item), 0);
  // A short cabin is stretched to the width of the page; a long one scrolls: a cell of a seat is
  // never narrower than 24 px.
  const stretch = tall || !wing ? 1 : range((width - nose - tail - 20) / cabins, 0.96, 1.35);
  const end = nose + cabins * stretch;
  const length = end + tail;
  const engines = ['B747', 'A380'].includes(source.family) ? [66, 156] : [wide ? 92 : 70];
  let depth = cabin + 90;
  if (tall) depth = width;
  else if (wing) depth = 2 * (half + engines.at(-1) + (wide ? 60 : 78));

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
  const starts = new Map();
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
      const outer = item.door ? seat * 0.6 : 0;
      const last = sides.at(-1);
      if (left === 'wc2') {
        const middle = (sides[0][0] - outer + sides[0][1]) / 2;
        rooms +=
          cell('wc', l, next, [sides[0][0] - outer, middle + 1.5]) +
          cell('wc', l, next, [middle - 1.5, sides[0][1]]);
      } else if (left) rooms += cell(left, l, next, [sides[0][0] - outer, sides[0][1]]);
      if (right) rooms += cell(right, l, next, [last[0], last[1] + outer]);
      if (centre === 'bar') rooms += drawBar(l, next);
      else if (centre && wide) {
        const [a0, a1] = sides[1];
        const middle = (a0 + a1) / 2;
        if (centre === 'wc2')
          rooms +=
            cell('wc', l, next, [a0, middle + 1.5]) + cell('wc', l, next, [middle - 1.5, a1]);
        else rooms += cell(centre, l, next, [a0, a1]);
      }
      if (item.door) doors.push([(l + next) / 2, 10]);
    } else {
      const pitch = (next - l) / item.rows.length;
      item.rows.forEach((row, index) => {
        const l0 = l + index * pitch;
        const l1 = l0 + pitch;
        starts.set(row.number, l0);
        if (row.exit && !wide) doors.push([l0 + pitch * 0.4, 7]);
        row.blocks.forEach((block, lane) => {
          const [a0, a1] = sides[lane];
          if (row.wc[lane]) rooms += cell('wc', l0 - 2, l1 + 2, [a0, a1]);
          if (!block.length) return;
          const suite = isSuite(item.cabin);
          const room = (a0 - a1) / block.length;
          const own = Math.min(room, seat * (suite ? 1.9 : 1.32));
          // Seats of a side lane keep to the window, those of the centre lane to the centre line.
          let start = (a0 + a1) / 2 + (own * block.length) / 2;
          if (lane === 0) start = a0;
          if (lane === sides.length - 1) start = a1 + own * block.length;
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
        const [x, y] = point((l0 + l1) / 2, (sides[0][1] + sides[1][0]) / 2);
        numbers += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${row.number}</text>`;
        // A special row has its sign on the hull in place of the window.
        const special = ROWS.find((id) =>
          row.blocks.flat().some(({ attributes }) => attributes.includes(id)),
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

  const front = tall ? 14 : 8;
  const hull = `M${at(front, 0)}C${at(front, half * 0.42)} ${at(front + nose * 0.36, half * 0.86)} ${at(nose + 22, half)}L${at(end - 20, half)}C${at(end + tail * 0.45, half)} ${at(length - 26, half * 0.34)} ${at(length - 6, 7)}Q${at(length, 0)} ${at(length - 6, -7)}C${at(length - 26, -half * 0.34)} ${at(end + tail * 0.45, -half)} ${at(end - 20, -half)}L${at(nose + 22, -half)}C${at(front + nose * 0.36, -half * 0.86)} ${at(front, -half * 0.42)} ${at(front, 0)}Z`;

  const shape = (fill, points) =>
    `<path class="aircraft-wing" fill="${fill}" d="M${points.map(([x, a]) => at(x, a)).join('L')}Z"/>`;
  let wings = '';
  if (wing) {
    const root = starts.get(wing[0]);
    const chord = starts.get(wing[1]) - root + 30;
    const tip = half + (tall ? 420 : 340);
    const span = tip - half;
    const kink = half + span * 0.36;
    const lead = (a) => root + (a - half) * 0.62;
    const trail = (a) =>
      a < kink
        ? root + chord + (a - half) * 0.06
        : root + chord + (kink - half) * 0.06 + (a - kink) * 0.42;
    for (const side of [1, -1]) {
      const line = (edgeAt, from, to) =>
        `<path class="aircraft-line" d="M${at(edgeAt(half + from), side * (half + from))}L${at(edgeAt(half + to), side * (half + to))}"/>`;
      wings += shape(`url(#aircraft-metal-${side > 0 ? 'a' : 'k'})`, [
        [lead(half), side * (half - 6)],
        [lead(tip), side * tip],
        [trail(tip), side * tip],
        [trail(kink), side * kink],
        [trail(half), side * (half - 6)],
      ]);
      wings += line((a) => lead(a) + 13, 0, span);
      wings += line((a) => trail(a) - chord * 0.17, 4, span * 0.36);
      wings += line((a) => trail(a) - chord * 0.15, span * 0.36, span * 0.78);
      for (const share of [0.09, 0.22, 0.36, 0.52, 0.66]) {
        const a = half + span * share;
        wings += `<path class="aircraft-flap" d="M${at(trail(a) - chord * 0.17, side * a)}L${at(trail(a) + 7, side * a)}"/>`;
      }
      for (const from of engines) {
        const a = half + from;
        const e = lead(a) - 52;
        const r = wide ? 25 : 18;
        const p = (x, y) => at(e + x, side * (a + r * y));
        wings += `<path class="aircraft-engine" d="M${p(0, -0.86)}Q${p(-5, 0)} ${p(0, 0.86)}C${p(22, 1.12)} ${p(48, 1)} ${p(80, 0.5)}L${p(80, -0.5)}C${p(48, -1)} ${p(22, -1.12)} ${p(0, -0.86)}Z"/><path class="aircraft-line" d="M${p(11, -0.99)}Q${p(6, 0)} ${p(11, 0.99)}"/>`;
      }
      const fin = end + tail * (tall ? 0.34 : 0.16);
      const from = half * 0.62;
      const scale = tall ? 1 : 0.8;
      wings += shape('#a9b8cb', [
        [fin, side * from * 0.8],
        [fin + 66 * scale, side * (half + 70)],
        [fin + 92 * scale, side * (half + 70)],
        [fin + 78 * scale, side * from * 0.45],
      ]);
    }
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

  const c = tall ? 44 : 30;
  const w = tall ? 16 : 11;
  const cockpit = `<path class="aircraft-cockpit" d="M${at(c, half * 0.5)}C${at(c - 14, half * 0.36)} ${at(c - 18, half * 0.14)} ${at(c - 18, 0)}C${at(c - 18, -half * 0.14)} ${at(c - 14, -half * 0.36)} ${at(c, -half * 0.5)}L${at(c + w, -half * 0.44)}C${at(c - 2, -half * 0.2)} ${at(c - 2, half * 0.2)} ${at(c + w, half * 0.44)}Z"/><path class="aircraft-pane" d="M${at(c - 18, 0)}L${at(c - 1, 0)}M${at(c - 15, half * 0.24)}L${at(c + 1, half * 0.21)}M${at(c - 15, -half * 0.24)}L${at(c + 1, -half * 0.21)}"/>`;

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
  const paint = [
    [0, 'aircraft-side'],
    [0.22, 'aircraft-top'],
    [0.78, 'aircraft-top'],
    [1, 'aircraft-side'],
  ];
  const sheet = [tall ? width : length + 16, tall ? length + 20 : depth].map(Math.round);
  const svg =
    `<svg class="aircraft-drawing" viewBox="0 0 ${sheet.join(' ')}" width="${sheet[0]}" height="${sheet[1]}" aria-hidden="true"><defs>` +
    lit('aircraft-paint', paint) +
    lit('aircraft-metal-a', metal, tall) +
    lit('aircraft-metal-k', metal, !tall) +
    `</defs><g class="aircraft-shell">${wings}<path class="aircraft-hull" fill="url(#aircraft-paint)" d="${hull}"/></g>` +
    `${cockpit}${windows}${signs}${exits}${rooms}<g class="aircraft-numbers">${numbers}</g></svg>`;
  return { svg, seats, width: sheet[0], height: sheet[1] };
}
