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
  if (suite && cabin === 'first') {
    // A room of its own: a bed along one wall, an armchair and a table by the other, a door.
    const bed = Math.max(9, Math.min(20, across - 32));
    const start = close === 'start';
    // `lane` counts from the wall of the chair to the wall of the bed.
    const lane = (from, to) => (start ? [from, to] : [across - to, across - from]);
    const back = along - 5;
    art += part('seat-shell', 1.4, along - 1.4, 1.4, across - 1.4, 7);
    art += part('seat-bed', 6, back, ...lane(across - 4.5 - bed, across - 4.5), 4);
    art += part('seat-pillow', back - 9, back - 2, ...lane(across - 2.5 - bed, across - 6.5), 2.5);
    const chairWide = across - bed - 11;
    art += part('seat-table', 6, along * 0.32, ...lane(5, 4 + chairWide), 6);
    art += chair(along * 0.42, back, ...lane(4.5, 4.5 + chairWide), 4);
    const door = consoleAtEnd ? across - 1.4 : 1.4;
    art += part('seat-door', along * 0.36, along * 0.64, door - 1.6, door + 1.6, 1.6);
    const [y0, y1] = lane(4.5, 4.5 + chairWide);
    middle = [(along * 0.42 + back) / 2 - 2, (y0 + y1) / 2];
  } else if (suite) {
    // A chair that turns into a bed: a shell behind the back, a footrest, a table beside.
    const wide = Math.min(across * 0.6, 28);
    const y0 = close === 'start' ? 2.5 : across - 2.5 - wide;
    const y1 = y0 + wide;
    const table = close === 'start' ? [y1 + 1.5, across - 3] : [3, y0 - 1.5];
    const back = along - 3.4;
    art += part('seat-rest', 2, along * 0.27, y0 + 4, y1 - 4, 3);
    art += part('seat-table', along * 0.5, back, table[0], table[1], 3);
    art += part(
      'seat-dark',
      back - 1.5,
      along - 0.6,
      Math.min(y0, table[0]),
      Math.max(y1, table[1]),
      1.6,
    );
    art += chair(along * 0.3, back, y0, y1, 3.4);
    middle = [(along * 0.3 + back) / 2 - 2, (y0 + y1) / 2];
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
  const viewBox = `0 0 ${width.toFixed(1)} ${height.toFixed(1)}`;
  return {
    svg: `<svg class="seat-art" viewBox="${viewBox}" aria-hidden="true">${art}</svg>`,
    viewBox,
    content: art,
    x,
    y,
  };
}
