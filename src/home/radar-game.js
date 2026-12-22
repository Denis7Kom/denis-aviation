// Rules of the small radar on the home page. No page access: the module is tested on its own.
export const RADIUS = 100;
export const PLANES = 4;
const LOSS = 7;
const ALERT = 13;
const CLEAR = 18;
const HORIZON = 8;
const SPEED = 6;
const TURN = 40;
const TURN_RATE = 40;
// Seconds without a press after which the aircraft separate themselves again.
const DEMO_AFTER = 30;
const CALLSIGNS = 'AFL246 BAW315 DLH430 UAE208 SWR17K ITY611 AFR82 QTR274 KLM905 THY1TA'.split(' ');

const radians = (degrees) => (degrees * Math.PI) / 180;
const velocity = ({ heading }, speed) => [
  Math.sin(radians(heading)) * speed,
  -Math.cos(radians(heading)) * speed,
];

/** Smallest distance of two aircraft within the horizon, and the seconds left until it. */
export function closest(a, b, speed = SPEED, horizon = HORIZON) {
  const [ax, ay] = velocity(a, speed);
  const [bx, by] = velocity(b, speed);
  const [x, y, vx, vy] = [b.x - a.x, b.y - a.y, bx - ax, by - ay];
  const square = vx * vx + vy * vy;
  const time = square ? Math.min(horizon, Math.max(0, -(x * vx + y * vy) / square)) : 0;
  return { distance: Math.hypot(x + vx * time, y + vy * time), time };
}

export function createGame(random = Math.random) {
  const game = { planes: [], alerts: [], score: 0, idle: Infinity, random };
  for (let slot = 0; slot < PLANES; slot++) game.planes.push(arrive(game, slot));
  return game;
}

export const playing = (game) => game.idle < DEMO_AFTER;
const speedOf = (game) => SPEED * (1 + Math.min(game.score, 12) * 0.05);

function arrive(game, slot) {
  const others = game.planes.filter((plane) => plane && plane.slot !== slot);
  const used = others.map(({ callsign }) => callsign);
  const free = CALLSIGNS.filter((callsign) => !used.includes(callsign));
  const candidate = () => {
    const edge = game.random() * 360;
    const x = Math.sin(radians(edge)) * RADIUS;
    const y = -Math.cos(radians(edge)) * RADIUS;
    const [toX, toY] = [(game.random() - 0.5) * 70, (game.random() - 0.5) * 70];
    const heading = (Math.atan2(toX - x, y - toY) * 180) / Math.PI;
    return { x, y, heading };
  };
  const options = Array.from({ length: 12 }, candidate);
  const room = (option) =>
    Math.min(RADIUS, ...others.map((other) => Math.hypot(other.x - option.x, other.y - option.y)));
  const danger = (option) =>
    Math.min(RADIUS, ...others.map((other) => closest(option, other, SPEED, 25).distance));
  const roomy = options.filter((option) => room(option) > 45);
  const pool = roomy.length ? roomy : options.sort((a, b) => room(b) - room(a)).slice(0, 1);
  // Two arrivals of three are on a crossing track, otherwise there is nothing to separate.
  if (game.random() < 0.66) pool.sort((a, b) => danger(a) - danger(b));
  return {
    ...pool[0],
    slot,
    callsign: free[Math.floor(game.random() * free.length)],
    turn: 0,
    pressed: false,
  };
}

/** The visitor presses an aircraft: it turns right. */
export function press(game, slot) {
  const plane = game.planes[slot];
  if (!playing(game)) game.score = 0;
  game.idle = 0;
  plane.turn += TURN;
  plane.pressed = true;
  return plane;
}

/** Moves the picture by the given seconds and returns what happened. */
export function step(game, seconds) {
  const events = [];
  const speed = speedOf(game);
  game.idle += seconds;
  for (const plane of game.planes) {
    const turn = Math.min(plane.turn, TURN_RATE * seconds);
    plane.turn -= turn;
    plane.heading = (plane.heading + turn) % 360;
    const [vx, vy] = velocity(plane, speed);
    plane.x += vx * seconds;
    plane.y += vy * seconds;
  }
  const alerts = [];
  for (let i = 0; i < game.planes.length; i++)
    for (let j = i + 1; j < game.planes.length; j++) {
      const [a, b] = [game.planes[i], game.planes[j]];
      const before = game.alerts.find((alert) => alert.a === a.callsign && alert.b === b.callsign);
      const near = closest(a, b, speed);
      if (playing(game) && Math.hypot(a.x - b.x, a.y - b.y) < LOSS) {
        events.push({ type: 'loss', a: a.callsign, b: b.callsign });
        game.score = 0;
        a.gone = b.gone = true;
      } else if (near.distance < (before ? CLEAR : ALERT) && near.time > 0) {
        if (!before) {
          a.pressed = b.pressed = false;
          events.push({ type: 'alert', a: a.callsign, b: b.callsign });
        } else if (!playing(game) && near.time < 4 && !a.turn && !b.turn) {
          // Nobody plays: the aircraft avoid each other, the picture never fails by itself.
          a.turn = b.turn = TURN;
          events.push({ type: 'auto', a: a.callsign, b: b.callsign });
        }
        alerts.push({ a: a.callsign, b: b.callsign, slots: [i, j] });
      } else if (before && playing(game) && (a.pressed || b.pressed)) {
        game.score++;
        events.push({ type: 'solved', a: a.callsign, b: b.callsign });
      }
    }
  game.alerts = alerts;
  game.planes.forEach((plane, slot) => {
    if (plane.gone || Math.hypot(plane.x, plane.y) > RADIUS + 1) {
      game.alerts = game.alerts.filter(({ slots }) => !slots.includes(slot));
      game.planes[slot] = arrive(game, slot);
    }
  });
  return events;
}
