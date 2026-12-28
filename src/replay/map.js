import { direction, gapAfter } from './track.js';

const NS = 'http://www.w3.org/2000/svg';
export const PLANE =
  'M0-13 2.3-8V-3L13 4V6.5L2.3 3.5 1.7 9 5 11.5V13L0 11.8-5 13V11.5L-1.7 9-2.3 3.5-13 6.5V4L-2.3-3V-8Z';

export function draw(parent, name, attributes = {}) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent.append(node);
  return node;
}

const line = (points) =>
  points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

// The part of the world around the track, with equal scales in both directions at its middle.
function projection(track, width, height) {
  const range = (name) => {
    const values = track.map((point) => point[name]);
    return [Math.min(...values), Math.max(...values)];
  };
  const [west, east] = range('longitude');
  const [south, north] = range('latitude');
  const narrow = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const margin = Math.min(48, width / 8);
  const scale = Math.min(
    (width - 2 * margin) / Math.max((east - west) * narrow, 1.5),
    (height - 2 * margin) / Math.max(north - south, 1.5),
  );
  return ({ longitude, latitude }) => [
    width / 2 + (longitude - (west + east) / 2) * narrow * scale,
    height / 2 - (latitude - (south + north) / 2) * scale,
  ];
}

function drawLand(svg, project, width, height) {
  const inSight = (points) =>
    points.some(([x]) => x > 0) &&
    points.some(([x]) => x < width) &&
    points.some(([, y]) => y > 0) &&
    points.some(([, y]) => y < height);
  const shapes = (window.DK_LAND ?? []).flatMap((polygon) =>
    [-360, 0, 360].map((turn) =>
      polygon.map((ring) =>
        ring.map(([longitude, latitude]) => project({ longitude: longitude + turn, latitude })),
      ),
    ),
  );
  const d = shapes
    .filter(([outer]) => inSight(outer))
    .flat()
    .map((ring) => line(ring) + 'Z')
    .join('');
  draw(svg, 'path', { class: 'replay-land', d, 'fill-rule': 'evenodd' });
}

// The map of the track; the answer moves the aircraft to a moment (DA-FR-224).
export function drawMap(svg, flight, { width, height, ends }) {
  const { track } = flight;
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const project = projection(track, width, height);
  const places = track.map(project);
  drawLand(svg, project, width, height);
  const known = [{ first: 0, way: [] }];
  const gaps = [];
  places.forEach((place, index) => {
    if (gapAfter(track, index - 1)) {
      gaps.push([places[index - 1], place]);
      known.push({ first: index, way: [] });
    }
    known.at(-1).way.push(place);
  });
  draw(svg, 'path', { class: 'replay-way', d: known.map(({ way }) => line(way)).join('') });
  draw(svg, 'path', { class: 'replay-gap', d: gaps.map(line).join('') });
  const flown = draw(svg, 'path', { class: 'replay-flown' });
  for (const [index, name] of ends) {
    const [x, y] = places.at(index);
    draw(svg, 'circle', { class: 'replay-end', cx: x, cy: y, r: 5 });
    const above = y > places.at(index ? 0 : -1)[1] ? 26 : -16;
    const text = draw(svg, 'text', {
      ...{ class: 'replay-name', x: Math.max(30, Math.min(width - 30, x)), y: y + above },
      'text-anchor': 'middle',
    });
    text.textContent = name;
  }
  const plane = draw(svg, 'path', { class: 'replay-plane', d: PLANE });
  let angle = 0;
  return (now) => {
    const [x, y] = project(now);
    const way = direction(flight, now);
    if (way) {
      const [[fromX, fromY], [toX, toY]] = way.map(project);
      angle = (Math.atan2(toX - fromX, fromY - toY) * 180) / Math.PI;
    }
    plane.setAttribute(
      'transform',
      `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)})`,
    );
    const parts = known.filter(({ first }) => first <= now.index);
    const done = parts.map(({ first, way }) => way.slice(0, now.index - first + 1));
    if (!gapAfter(track, now.index)) done.at(-1).push([x, y]);
    flown.setAttribute('d', done.map(line).join(''));
  };
}

// The altitude over the time of the flight, above the slider.
export function drawProfile(svg, { track, seconds }, { width, height }) {
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const top = Math.max(...track.map(({ altitude }) => altitude), 1000);
  const place = (point) => [
    (point.seconds / Math.max(seconds, 1)) * width,
    height - 2 - (Math.max(point.altitude, 0) / top) * (height - 12),
  ];
  const d = line(track.map(place));
  draw(svg, 'path', { class: 'replay-air', d: `${d}L${width} ${height}L0 ${height}Z` });
  draw(svg, 'path', { class: 'replay-climb', d });
  const hand = draw(svg, 'line', { class: 'replay-hand', y1: 0, y2: height });
  const dot = draw(svg, 'circle', { class: 'replay-dot', r: 5 });
  return (now) => {
    const [x, y] = place(now).map((value) => value.toFixed(1));
    hand.setAttribute('x1', x);
    hand.setAttribute('x2', x);
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
  };
}
