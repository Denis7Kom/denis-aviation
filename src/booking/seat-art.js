// Draws one seat (DA-FR-158, DA-FR-170). Measured from the front of the seat (`x`) and across it
// (`y`); on a phone the same drawing lies with its front up.
const MARKS = {
  front: 'M2 8V2h3v4h4v2z',
  quiet: 'M7.6 6.7A3.9 3.9 0 1 1 4.6 1.2 3.2 3.2 0 0 0 7.6 6.7z',
  last: 'M1.5 5h6',
};

// The sign of a special row of Economy.
export function seatMark(id) {
  return `<path class="seat-mark seat-mark-${id}" d="${MARKS[id]}"/>`;
}

export function drawSeat({ cabin, suite, close, console: consoleAtEnd, tall, along, across }) {
  const part = (name, x0, x1, y0, y1, radius = 2) => {
    const [x, y, w, h] = tall ? [y0, x0, y1 - y0, x1 - x0] : [x0, y0, x1 - x0, y1 - y0];
    return `<rect class="${name}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" rx="${radius}"/>`;
  };
  const chair = (x0, x1, y0, y1, arms) =>
    (arms
      ? part('seat-dark', x0 + 5, x1 - 3, y0, y0 + arms, arms / 2) +
        part('seat-dark', x0 + 5, x1 - 3, y1 - arms, y1, arms / 2)
      : '') +
    part('seat-body', x0, x1 - 2, y0 + (arms ? arms * 0.8 : 0), y1 - (arms ? arms * 0.8 : 0), 4) +
    part('seat-dark', x1 - 6, x1, y0 + 0.8, y1 - 0.8, 2.8);

  // The middle of the cushion, where the letter stands.
  let middle = [along / 2 - 2.5, across / 2];
  let art = '';
  if (suite) {
    // A cabin with walls; the console takes the side the chair does not.
    const first = cabin === 'first';
    const wide = Math.min(across * (first ? 0.6 : 0.58), first ? 34 : 28);
    const wall = 1.4;
    // `close`: the chair stands at the start side of the cabin (or at its end).
    const y0 = close === 'start' ? wall + 2 : across - wall - 2 - wide;
    const y1 = y0 + wide;
    const table = close === 'start' ? [y1 + 2.5, across - wall - 2] : [wall + 2, y0 - 2.5];
    const back = along - 3.6;
    const seat = first ? along * 0.42 : along * 0.3;
    art += part('seat-shell', wall, along - wall, wall, across - wall, 5);
    art += part('seat-rest', wall + 2.4, first ? along * 0.3 : along * 0.22, y0 + 3, y1 - 3, 2);
    art += part('seat-table', first ? along * 0.36 : along * 0.42, back, table[0], table[1], 2.5);
    if (first) {
      art += part('seat-screen', wall + 1.2, wall + 3.4, table[0], table[1], 1);
      art += part(
        'seat-lamp',
        back - 7,
        back - 3,
        (table[0] + table[1]) / 2 - 2,
        (table[0] + table[1]) / 2 + 2,
        2,
      );
      // The door of the suite is on the side of the aisle.
      const door = consoleAtEnd ? across - wall : wall;
      art += part('seat-door', along * 0.1, along * 0.36, door - 1.4, door + 1.4, 1.4);
    }
    art += chair(seat, back, y0, y1, 3);
    middle = [(seat + back) / 2 - 2, (y0 + y1) / 2];
  } else if (cabin === 'business') {
    art += part('seat-rest', 2, along * 0.26, 5, across - 5, 2);
    art += chair(along * 0.3, along - 2.5, 2, across - 2, 4.4);
    middle = [along * 0.62 - 2, across / 2];
  } else if (cabin === 'comfort') {
    art += chair(2, along - 2, 1.4, across - 1.4, 3.2);
    art += part('seat-head', along - 7, along - 3.4, across * 0.28, across * 0.72, 1.8);
  } else art += chair(2, along - 2, 1.6, across - 1.6, 0);

  const [width, height] = tall ? [across, along] : [along, across];
  const [x, y] = tall ? [middle[1], middle[0]] : middle;
  return {
    svg: `<svg class="seat-art" viewBox="0 0 ${width.toFixed(1)} ${height.toFixed(1)}" aria-hidden="true">${art}</svg>`,
    x,
    y,
  };
}
