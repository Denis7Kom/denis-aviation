import { PLANES, createGame, playing, press, step } from './radar-game.js';

// The small radar of the home page (DA-FR-140): four aircraft, a press turns one of them right.
const root = document.querySelector('#mini-radar');
const stage = root.querySelector('.mini-radar-stage');
const sweep = root.querySelector('.mini-radar-sweep');
const layer = root.querySelector('[data-radar-planes]');
const link = root.querySelector('[data-radar-link]');
const status = root.querySelector('[data-radar-status]');
const scoreNode = root.querySelector('[data-radar-score]');
const TRAIL = 5;
const SWEEP_SECONDS = 5;

const words = {
  ru: {
    watch: 'Следи за радаром: скоро кто-то сблизится.',
    alert: (a, b) => `${a} и ${b} сближаются. Нажми на один из них.`,
    solved: (a, b) => `Есть! ${a} и ${b} разошлись.`,
    loss: (a, b) => `${a} и ${b} прошли слишком близко. Счёт сначала.`,
    auto: (a, b) => `${a} и ${b} разошлись сами. Теперь попробуй ты.`,
    score: (n) => `Разведено: ${n}`,
    turn: (callsign) => `${callsign}: повернуть вправо`,
  },
  en: {
    watch: 'Watch the radar: two aircraft will soon get close.',
    alert: (a, b) => `${a} and ${b} are getting close. Press one of them.`,
    solved: (a, b) => `Done! ${a} and ${b} are clear.`,
    loss: (a, b) => `${a} and ${b} passed too close. The score starts again.`,
    auto: (a, b) => `${a} and ${b} avoided each other. Now you try.`,
    score: (n) => `Separated: ${n}`,
    turn: (callsign) => `${callsign}: turn right`,
  },
  it: {
    watch: 'Guarda il radar: presto due aerei si avvicineranno.',
    alert: (a, b) => `${a} e ${b} si avvicinano. Premi uno dei due.`,
    solved: (a, b) => `Fatto! ${a} e ${b} sono separati.`,
    loss: (a, b) => `${a} e ${b} sono passati troppo vicini. Si riparte da zero.`,
    auto: (a, b) => `${a} e ${b} si sono evitati da soli. Ora prova tu.`,
    score: (n) => `Separati: ${n}`,
    turn: (callsign) => `${callsign}: vira a destra`,
  },
};
const text = () => words[document.documentElement.lang] ?? words.ru;

const svg = (name, attributes, parent) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent?.append(node);
  return node;
};

const game = createGame();
let message = ['watch'];
// A result stays on the line for two seconds, then the line follows the picture again.
let heldUntil = 0;
let angle = 40;
let motion = window.DKAviation?.motion ?? true;
let visible = false;
let frame = 0;
let last = 0;
let trailAt = 0;

const marks = Array.from({ length: PLANES }, (_, slot) => {
  const trail = Array.from({ length: TRAIL }, (_, i) =>
    svg('circle', { class: 'radar-trail', r: 1.4, opacity: 0.55 - i * 0.1 }, layer),
  );
  const plane = svg('g', { class: 'radar-plane', role: 'button', tabindex: 0 }, layer);
  svg('circle', { class: 'radar-hit', r: 18 }, plane);
  svg('circle', { class: 'radar-halo', r: 11 }, plane);
  const icon = svg(
    'path',
    {
      class: 'radar-icon',
      d: 'M0-7 1.3-2.2 7 1.6V3L1.3 1.4.9 5 3 6.6v1L0 6.8-3 7.6v-1L-.9 5-1.3 1.4-7 3V1.6L-1.3-2.2Z',
    },
    plane,
  );
  const label = svg('text', { class: 'radar-label' }, plane);
  const turn = () => {
    if (!motion) return;
    press(game, slot);
    status.setAttribute('aria-live', 'polite');
    draw();
  };
  plane.addEventListener('click', turn);
  plane.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    turn();
  });
  return { plane, icon, label, trail, past: [], callsign: '', light: 1 };
});

function draw() {
  const warned = new Set(game.alerts.flatMap(({ slots }) => slots));
  marks.forEach((mark, slot) => {
    const { x, y, heading, callsign } = game.planes[slot];
    if (mark.callsign !== callsign) {
      mark.callsign = callsign;
      mark.past = [];
      mark.label.textContent = callsign;
      mark.plane.setAttribute('aria-label', text().turn(callsign));
    }
    mark.plane.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    mark.plane.classList.toggle('is-alert', warned.has(slot));
    mark.icon.setAttribute('transform', `rotate(${heading.toFixed(1)})`);
    mark.icon.style.opacity = warned.has(slot) ? 1 : mark.light.toFixed(2);
    // The label turns to the inner side of the scope, so that its edge never cuts it.
    mark.label.setAttribute('x', x > 40 ? -11 : 11);
    mark.label.setAttribute('y', y > 0 ? -8 : 14);
    mark.label.setAttribute('text-anchor', x > 40 ? 'end' : 'start');
    mark.trail.forEach((dot, i) => {
      const point = mark.past[i];
      dot.style.display = point ? '' : 'none';
      if (!point) return;
      dot.setAttribute('cx', point[0].toFixed(1));
      dot.setAttribute('cy', point[1].toFixed(1));
    });
  });
  link.setAttribute(
    'd',
    game.alerts
      .map(({ slots: [a, b] }) => {
        const [from, to] = [game.planes[a], game.planes[b]];
        return `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
      })
      .join(''),
  );
  sweep.style.transform = `rotate(${angle.toFixed(1)}deg)`;
}

function write() {
  const [kind, ...names] = message;
  const line = text()[kind];
  status.textContent = typeof line === 'function' ? line(...names) : line;
  status.dataset.kind = kind;
  scoreNode.textContent = text().score(game.score);
  scoreNode.hidden = !playing(game);
}

function tick(now) {
  frame = requestAnimationFrame(tick);
  // A slow computer keeps the pace, a returning tab does not jump over a whole minute.
  const seconds = Math.min((now - last) / 1000, 0.25);
  last = now;
  const wasPlaying = playing(game);
  const events = step(game, seconds);
  const before = angle;
  angle = (angle + (seconds * 360) / SWEEP_SECONDS) % 360;
  for (const [slot, mark] of marks.entries()) {
    const { x, y } = game.planes[slot];
    const bearing = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
    const passed = (bearing - before + 360) % 360 <= (angle - before + 360) % 360;
    mark.light = passed ? 1 : Math.max(0.5, mark.light - seconds * 0.12);
  }
  if (now - trailAt > 900) {
    trailAt = now;
    marks.forEach((mark, slot) => {
      const { x, y, callsign } = game.planes[slot];
      if (mark.callsign === callsign) mark.past = [[x, y], ...mark.past].slice(0, TRAIL);
    });
  }
  draw();
  const result = events.findLast(({ type }) => type !== 'alert');
  if (result) heldUntil = now + 2000;
  const [alert] = game.alerts;
  const next = result
    ? [result.type, result.a, result.b]
    : now < heldUntil
      ? message
      : alert
        ? ['alert', alert.a, alert.b]
        : message[0] === 'alert'
          ? ['watch']
          : message;
  if (next.join() !== message.join() || result || wasPlaying !== playing(game)) {
    message = next;
    write();
  }
}

function run() {
  const on = motion && visible && !document.hidden;
  if (on && !frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  } else if (!on && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  stage.classList.toggle('is-still', !motion);
  status.parentElement.hidden = !motion;
}

document.addEventListener('aviation:language', () => {
  for (const mark of marks) mark.plane.setAttribute('aria-label', text().turn(mark.callsign));
  write();
});
document.addEventListener('aviation:motion', ({ detail }) => {
  motion = detail;
  run();
});
document.addEventListener('visibilitychange', run);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  run();
}).observe(stage);
// The first picture already has aircraft inside the scope.
for (let i = 0; i < 60; i++) step(game, 0.1);
message = ['watch'];
draw();
write();
run();
