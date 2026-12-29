import { language, pick, type Words } from '../data/language.ts';
import { SID_ENDS, STAR_BEGINS, type FlightPath } from './path.ts';
import type { Procedure } from './procedures.ts';

// Three pictures under the globe: the way out, the climb and the descent, the way in (DA-FR-274).
const SVG = 'http://www.w3.org/2000/svg';
const [WIDTH, HEIGHT] = [360, 220];
const TITLES: [code: string, words: Words][] = [
  ['SID', ['Выход из зоны аэропорта', 'Standard departure', 'Partenza strumentale']],
  ['EN ROUTE', ['Полёт по маршруту', 'En route', 'In rotta']],
  ['STAR', ['Прибытие и заход', 'Arrival and approach', 'Arrivo e avvicinamento']],
];
const LEVELS: Words[] = [
  ['Набор', 'Climb', 'Salita'],
  ['Крейсерский полёт', 'Cruise', 'Crociera'],
  ['Снижение', 'Descent', 'Discesa'],
];
const LINE = [
  [16, 176],
  [92, 74],
  [150, 74],
  [172, 58],
  [252, 58],
  [344, 176],
] as const;

function shape(name: string, attributes: Record<string, string | number>, text = ''): SVGElement {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  if (text) node.textContent = text;
  return node;
}

const PLANE = 'M10 0-6-6-3 0-6 6Z';

type Chart = { svg: SVGElement; move(share: number): void };

function withPlane(svg: SVGElement, line: string): Chart {
  const flown = shape('path', { d: line, class: 'chart-flown', pathLength: 1 }) as SVGPathElement;
  const plane = shape('path', { d: PLANE, class: 'chart-plane' });
  svg.append(shape('path', { d: line, class: 'chart-line' }), flown, plane);
  let length = 0;
  return {
    svg,
    move(share) {
      length ||= flown.getTotalLength();
      if (!length) return;
      const at = Math.max(0, Math.min(1, share));
      const here = flown.getPointAtLength(at * length);
      const back = flown.getPointAtLength(Math.max(0, at * length - 1));
      const next = flown.getPointAtLength(Math.min(length, at * length + 1));
      const turn = (Math.atan2(next.y - back.y, next.x - back.x) * 180) / Math.PI;
      flown.style.strokeDashoffset = String(1 - at);
      plane.setAttribute('transform', `translate(${here.x} ${here.y}) rotate(${turn})`);
      svg.toggleAttribute('data-still', share <= 0 || share >= 1);
    },
  };
}

function plan(procedure: Procedure, airport: string): Chart {
  const svg = shape('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, 'aria-hidden': 'true' });
  const easts = procedure.way.map(([east]) => east);
  const norths = procedure.way.map(([, north]) => north);
  const [west, east, south, north] = [
    Math.min(...easts),
    Math.max(...easts),
    Math.min(...norths),
    Math.max(...norths),
  ];
  const scale = Math.min(
    (WIDTH - 150) / (east - west || 1),
    (HEIGHT - 72) / (north - south || 1),
    9,
  );
  const place = ([x, y]: readonly [number, number]) =>
    [
      WIDTH / 2 + (x - (west + east) / 2) * scale,
      HEIGHT / 2 - (y - (south + north) / 2) * scale,
    ] as const;
  const field = place([0, 0]);
  for (const miles of [10, 20, 30])
    svg.append(
      shape('circle', { cx: field[0], cy: field[1], r: miles * scale, class: 'chart-ring' }),
    );
  svg.append(
    shape('path', { d: 'M338 34V14m-4 6 4-6 4 6', class: 'chart-north' }),
    shape('text', { x: 338, y: 46, 'text-anchor': 'middle' }, 'N'),
    shape('rect', {
      x: -13,
      y: -2.5,
      width: 26,
      height: 5,
      rx: 1,
      class: 'chart-runway',
      transform: `translate(${field[0]} ${field[1]}) rotate(${procedure.heading - 90})`,
    }),
  );
  const line = procedure.way.map(
    (point, i) => `${i ? 'L' : 'M'}${place(point).map((n) => n.toFixed(1))}`,
  );
  const chart = withPlane(svg, line.join(''));
  const middle = place([(west + east) / 2, (south + north) / 2]);
  for (const { point, level } of procedure.fixes) {
    const [x, y] = place(point);
    const onField = level === 'RWY';
    const right = x >= middle[0];
    if (!onField)
      svg.append(shape('path', { d: `M${x} ${y - 5}l5 5-5 5-5-5Z`, class: 'chart-fix' }));
    svg.append(
      shape(
        'text',
        {
          x: x + (right ? 11 : -11),
          y: y + (onField ? (y > middle[1] ? 18 : -10) : 4),
          'text-anchor': right ? 'start' : 'end',
          class: onField ? 'chart-name' : '',
        },
        onField ? `${airport} ${procedure.runway}` : level,
      ),
    );
  }
  return chart;
}

function profile(): Chart {
  const svg = shape('svg', { viewBox: `0 0 ${WIDTH} ${HEIGHT}`, 'aria-hidden': 'true' });
  for (const y of [58, 97, 136])
    svg.append(shape('path', { d: `M16 ${y}H344`, class: 'chart-ring' }));
  svg.append(shape('path', { d: 'M8 178H352', class: 'chart-north' }));
  const chart = withPlane(svg, `M${LINE.map((point) => point.join(' ')).join('L')}`);
  for (const [name, x, y] of [
    ['T/C', 92, 62],
    ['T/D', 252, 46],
  ] as const)
    svg.append(
      shape('circle', { cx: x, cy: y + 12, r: 3.5, class: 'chart-fix' }),
      shape('text', { x, y, 'text-anchor': 'middle', class: 'chart-name' }, name),
    );
  [46, 172, 312].forEach((x, i) =>
    svg.append(shape('text', { x, y: 200, 'text-anchor': 'middle', 'data-level': i })),
  );
  return chart;
}

export function routeCharts(box: HTMLElement, jump: (progress: number) => void) {
  const cards = TITLES.map(([code], index) => {
    const card = document.createElement('article');
    card.className = 'route-chart';
    const button = document.createElement('button');
    button.type = 'button';
    const [name, words] = [document.createElement('b'), document.createElement('span')];
    name.textContent = code;
    button.append(name, words);
    button.addEventListener('click', () =>
      jump([0, SID_ENDS + 0.001, STAR_BEGINS + 0.001][index]!),
    );
    const body = document.createElement('div');
    card.append(button, body);
    return { card, button, words, body };
  });
  box.replaceChildren(...cards.map(({ card }) => card));
  let charts: Chart[] = [];
  let phase = -1;
  const translate = () => {
    cards.forEach(({ words }, i) => (words.textContent = pick(TITLES[i]![1], language())));
    for (const node of box.querySelectorAll<SVGElement>('[data-level]'))
      node.textContent = pick(LEVELS[Number(node.dataset.level)]!, language());
  };
  return {
    translate,
    show(path: FlightPath, from: string, to: string) {
      charts = [plan(path.sid, from), profile(), plan(path.star, to)];
      cards.forEach(({ body }, i) => body.replaceChildren(charts[i]!.svg));
      translate();
    },
    move(progress: number) {
      charts[0]?.move(progress / SID_ENDS);
      charts[1]?.move(progress);
      charts[2]?.move((progress - STAR_BEGINS) / (1 - STAR_BEGINS));
      const now = progress < SID_ENDS ? 0 : progress < STAR_BEGINS ? 1 : 2;
      if (now === phase) return;
      phase = now;
      cards.forEach(({ card, button }, i) => {
        card.toggleAttribute('data-now', i === now);
        button.setAttribute('aria-pressed', String(i === now));
      });
    },
  };
}
