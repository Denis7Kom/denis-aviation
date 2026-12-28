import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
import { placeName } from '../data/airframe-words.js';
import { routeLabel } from '../data/airport-labels.js';
import { flights } from '../data/flights.js';
import { language, pick, type Words } from '../data/language.ts';
import { network, routesOf, type Airport, type Link } from './routes.ts';

type Node = Airport & SimulationNodeDatum;
type Line = SimulationLinkDatum<Node> & { link: Link };
type Recorded = Parameters<typeof routesOf>[1];

const NS = 'http://www.w3.org/2000/svg';
const EDGE = 26;
const FLOWN: Words = ['рейс из журнала', 'flight of the log', 'volo del diario'];
const TIMES: Words = ['рейсов в журнале', 'flights in the log', 'voli nel diario'];
const SAMPLE: Words = ['пример маршрута', 'example of a route', 'esempio di rotta'];
const ROUTES: Words = ['маршрутов', 'routes', 'rotte'];

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const moves = () => !calm.matches && !document.documentElement.classList.contains('motion-off');

function draw<Name extends keyof SVGElementTagNameMap>(parent: Element, name: Name, type: string) {
  const node = document.createElementNS(NS, name);
  node.setAttribute('class', type);
  parent.append(node);
  return node;
}

// The flights of the section name the cities that are not in the list of airports.
function cityOf(code: string) {
  const lang = language();
  const name = placeName(code, lang);
  const flight = flights.find(({ from, to }) => from === code || to === code);
  if (name !== code || !flight) return name;
  const city = routeLabel(flight, lang).split(' → ')[flight.from === code ? 0 : 1];
  return city ? `${city} (${code})` : code;
}

// The airports find their places by the routes between them (DA-FR-242, 243).
export function createNetwork(root: HTMLElement) {
  const svg = root.querySelector('svg')!;
  const choice = root.querySelector('select')!;
  const rows = root.querySelector('ul')!;
  let airports: Airport[] = [];
  let links: Link[] = [];
  let chosen = '';
  let seen = false;
  let known = '';
  let paint = () => {};
  let mark = () => {};
  const simulation = forceSimulation<Node>().stop();

  function settle() {
    if (seen && moves()) {
      simulation.restart();
      return;
    }
    simulation.stop();
    if (!seen) return;
    while (simulation.alpha() > simulation.alphaMin()) simulation.tick();
    paint();
  }

  function build() {
    const width = Math.max(280, svg.clientWidth);
    const height = svg.clientHeight || 420;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.replaceChildren();
    // A sunflower in the middle: no airport has to come from outside.
    const nodes = airports.map((airport, index): Node => ({
      ...airport,
      x: width / 2 + 2 * Math.sqrt(index + 0.5) * Math.cos(index * 2.4),
      y: height / 2 + 2 * Math.sqrt(index + 0.5) * Math.sin(index * 2.4),
    }));
    const lines = links.map((link): Line => ({ link, source: link.from, target: link.to }));
    // A narrow drawing is filled in height, a wide one in width.
    const pull = 0.09;
    simulation
      .nodes(nodes)
      .force(
        'link',
        forceLink<Node, Line>(lines)
          .id(({ code }) => code)
          .distance(Math.min(96, width / 5))
          .strength(1),
      )
      .force('charge', forceManyBody().strength(-190).distanceMax(200))
      .force('collide', forceCollide(EDGE))
      .force('x', forceX(width / 2).strength((pull * height) / width))
      .force('y', forceY(height / 2).strength((pull * width) / height))
      .alpha(1);
    const paths = lines.map(({ link }) => {
      const line = draw(svg, 'line', 'network-line');
      line.classList.toggle('is-sample', link.sample);
      return line;
    });
    const groups = nodes.map((node) => {
      const group = draw(svg, 'g', 'network-airport');
      group.dataset.airport = node.code;
      // Large enough for a finger, whatever the size of the point.
      draw(group, 'circle', 'network-touch').setAttribute('r', '22');
      draw(group, 'circle', 'network-point').setAttribute('r', String(5 + node.routes * 1.5));
      const name = draw(group, 'text', 'network-name');
      name.setAttribute('y', String(-10 - node.routes * 1.5));
      name.textContent = node.code;
      return group;
    });
    paint = () => {
      for (const node of nodes) {
        node.x = Math.min(width - EDGE, Math.max(EDGE, node.x ?? 0));
        node.y = Math.min(height - EDGE + 8, Math.max(EDGE + 6, node.y ?? 0));
      }
      lines.forEach(({ source, target }, index) => {
        const [from, to] = [source as Node, target as Node];
        const line = paths[index]!;
        line.setAttribute('x1', from.x!.toFixed(1));
        line.setAttribute('y1', from.y!.toFixed(1));
        line.setAttribute('x2', to.x!.toFixed(1));
        line.setAttribute('y2', to.y!.toFixed(1));
      });
      nodes.forEach(({ x, y }, index) =>
        groups[index]!.setAttribute('transform', `translate(${x!.toFixed(1)} ${y!.toFixed(1)})`),
      );
    };
    mark = () => {
      const near = new Set([chosen]);
      lines.forEach(({ link }, index) => {
        const own = link.from === chosen || link.to === chosen;
        if (own) near.add(link.from).add(link.to);
        paths[index]!.classList.toggle('is-near', own);
      });
      groups.forEach((group, index) => {
        const { code } = nodes[index]!;
        group.classList.toggle('is-chosen', code === chosen);
        group.classList.toggle('is-near', near.has(code));
      });
    };
    simulation.on('tick', paint);
    drag(nodes, width, height);
    settle();
    mark();
  }

  let held: Node | undefined;
  let grab = (_: PointerEvent) => {};
  function drag(nodes: Node[], width: number, height: number) {
    held = undefined;
    const move = (event: PointerEvent) => {
      if (!held) return;
      const box = svg.getBoundingClientRect();
      held.fx = ((event.clientX - box.left) / box.width) * width;
      held.fy = ((event.clientY - box.top) / box.height) * height;
      if (moves()) return;
      [held.x, held.y] = [held.fx, held.fy];
      paint();
    };
    svg.onpointermove = move;
    grab = (event) => {
      const code = (event.target as Element).closest<SVGGElement>('[data-airport]')?.dataset
        .airport;
      if (!code) return;
      show(code);
      // A finger scrolls the page; only a mouse moves an airport.
      if (event.pointerType !== 'mouse' || event.button) return;
      event.preventDefault();
      held = nodes.find((node) => node.code === code);
      svg.setPointerCapture(event.pointerId);
      if (moves()) simulation.alphaTarget(0.25).restart();
    };
  }
  svg.addEventListener('pointerdown', (event) => event.pointerType === 'mouse' && grab(event));
  svg.addEventListener('click', ({ target }) => {
    const code = (target as Element).closest<SVGGElement>('[data-airport]')?.dataset.airport;
    if (code) show(code);
  });
  const release = () => {
    if (!held) return;
    held.fx = held.fy = null;
    held = undefined;
    simulation.alphaTarget(0);
  };
  svg.addEventListener('pointerup', release);
  svg.addEventListener('pointercancel', release);

  // The same in words, for the keyboard and a screen reader.
  function show(code: string) {
    chosen = code;
    choice.value = code;
    const lang = language();
    rows.replaceChildren(
      ...links
        .filter(({ from, to }) => from === code || to === code)
        .map(({ from, to, sample, flights: count, index }) => {
          const row = document.createElement('li');
          const body = document.createElement(index === null ? 'div' : 'button');
          body.className = 'network-route';
          if (index !== null) {
            (body as HTMLButtonElement).type = 'button';
            body.dataset.route = String(index);
          }
          const name = document.createElement('strong');
          name.textContent = `${cityOf(from)} → ${cityOf(to)}`;
          const note = document.createElement('span');
          note.textContent = sample
            ? pick(SAMPLE, lang)
            : count > 1
              ? `${pick(TIMES, lang)}: ${count}`
              : pick(FLOWN, lang);
          body.append(name, note);
          row.append(body);
          return row;
        }),
    );
    mark();
  }

  function words() {
    const lang = language();
    choice.replaceChildren(
      ...airports.map(
        ({ code, routes }) => new Option(`${cityOf(code)}, ${pick(ROUTES, lang)}: ${routes}`, code),
      ),
    );
    show(airports.some(({ code }) => code === chosen) ? chosen : airports[0]!.code);
  }

  choice.addEventListener('change', () => show(choice.value));
  document.addEventListener('aviation:language', words);
  document.addEventListener('aviation:motion', settle);
  calm.addEventListener('change', settle);
  let width = 0;
  new ResizeObserver(() => {
    if (!airports.length || svg.clientWidth === width) return;
    width = svg.clientWidth;
    build();
  }).observe(svg);
  new IntersectionObserver(
    (entries, observer) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      seen = true;
      settle();
    },
    { threshold: 0.2 },
  ).observe(svg);

  return (recorded: Recorded) => {
    const fresh = network(routesOf(flights, recorded));
    // The log is read again every five minutes: the same routes stay where they are.
    if (JSON.stringify(fresh) === known) return;
    known = JSON.stringify(fresh);
    ({ airports, links } = fresh);
    root.hidden = false;
    build();
    words();
  };
}
