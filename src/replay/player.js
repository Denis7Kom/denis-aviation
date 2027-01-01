import { replayWords } from '../data/replay-words.js';
import { drawMap, drawProfile, PLANE } from './map.js';
import { events, moment, readTrack } from './track.js';

const GROUND = ['gate', 'pushback', 'taxiOut', 'taxiIn', 'parked', 'landing'];
const FACTS = ['time', 'phase', 'altitude', 'speed', 'distance'];
const PROFILE = 72;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const moves = () => !still.matches && !document.documentElement.classList.contains('motion-off');
const clock = (time) => new Date(time).toISOString().slice(11, 16);

// The library of the map is large: it is read once, when somebody asks for the map.
let library;
function readLibrary() {
  library ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src =
      document.body.dataset.siteRoot +
      ('replay-map.js?v=350' +
        (document.body.dataset.runtimeRevision
          ? '&r=' + document.body.dataset.runtimeRevision
          : ''));
    script.addEventListener('load', () => resolve(window.DKReplayMap));
    script.addEventListener('error', () => {
      script.remove();
      library = undefined;
      reject(new Error('The map is not available.'));
    });
    document.head.append(script);
  });
  return library;
}

function element(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(className, text, action) {
  const node = element('button', className, text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

// The window with the replay of a flight, for the passenger and the owner (DA-FR-223 to 225).
export function createReplay(load, language) {
  const dialog = element('dialog', 'replay');
  document.body.append(dialog);
  let stop = () => {};
  let opened = 0;
  dialog.addEventListener('close', () => {
    opened++;
    stop();
    dialog.replaceChildren();
  });
  dialog.addEventListener('click', ({ target }) => {
    if (target === dialog) dialog.close();
  });

  function show(flight, words, body) {
    const number = new Intl.NumberFormat(language());
    const amount = (value, unit) => `${number.format(value)} ${unit}`;
    const map = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    map.setAttribute('class', 'replay-map');
    map.setAttribute('role', 'img');
    map.setAttribute('aria-label', words.map(`${flight.departure} → ${flight.arrival}`));
    const profile = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    profile.setAttribute('class', 'replay-profile');
    profile.setAttribute('aria-hidden', 'true');
    const facts = element('dl', 'replay-facts');
    const values = FACTS.map((name) => {
      const item = element('div', '');
      const value = element('dd', '');
      item.append(element('dt', '', words[name]), value);
      facts.append(item);
      return value;
    });
    const slider = element('input', 'replay-slider');
    Object.assign(slider, { type: 'range', min: 0, max: flight.seconds, step: 1, value: 0 });
    slider.setAttribute('aria-label', words.slider);
    const controls = element('div', 'replay-controls');
    const steps = element('div', 'replay-events');
    const views = element('div', 'replay-views');
    const answer = element('p', 'replay-status');
    answer.setAttribute('role', 'status');
    body.replaceChildren(map, views, facts, profile, slider, controls, steps);
    body.append(element('p', 'replay-source', words.source));

    const width = Math.max(280, Math.round(map.clientWidth || 720));
    const height = Math.round(Math.min(380, Math.max(220, width * 0.5)));
    const ends = [
      [0, flight.departure],
      [-1, flight.arrival],
    ].filter(([index]) => GROUND.includes(flight.track.at(index).phase));
    const moveMap = drawMap(map, flight, { width, height, ends });
    const moveProfile = drawProfile(profile, flight, { width, height: PROFILE });

    const happened = events(flight);
    const chips = happened.map(({ name, seconds }) => {
      const text = `${words.events[name]}, ${clock(flight.start + seconds * 1000)}`;
      return button('button', text, () => {
        pause();
        go(seconds);
      });
    });
    steps.append(...chips);

    let current = 0;
    let world = null;
    let closed = false;
    const place = element('div', 'replay-world');
    const view = button('button', words.world, () => (world ? showDrawing() : showWorld()));
    views.append(view, answer);
    function showDrawing() {
      world?.remove();
      world = null;
      place.replaceWith(map);
      view.textContent = words.world;
    }
    async function showWorld() {
      if (view.getAttribute('aria-disabled') === 'true') return;
      view.setAttribute('aria-disabled', 'true');
      answer.textContent = words.worldLoading;
      try {
        const open = await readLibrary();
        if (closed) return;
        map.replaceWith(place);
        const opened = await open(place, {
          ...{ flight, ends, plane: PLANE, still: !moves(), land: window.DK_LAND ?? [] },
          words: { ...words.worldTools, title: map.getAttribute('aria-label') },
        });
        if (closed) return opened.remove();
        world = opened;
        world.move(moment(flight, current));
        view.textContent = words.drawing;
        answer.textContent = '';
      } catch {
        showDrawing();
        answer.textContent = words.worldDown;
      } finally {
        view.removeAttribute('aria-disabled');
      }
    }
    function go(seconds) {
      current = Math.min(flight.seconds, Math.max(0, seconds));
      const now = moment(flight, current);
      moveMap(now);
      moveProfile(now);
      world?.move(now);
      const time = clock(flight.start + current * 1000);
      const texts = [
        time,
        words.phases[now.phase],
        amount(Math.round(now.altitude / 10) * 10, words.feet),
        amount(Math.round(now.speed), words.knots),
        amount(Math.round(now.distance), words.miles),
      ];
      values.forEach((value, index) => (value.textContent = texts[index]));
      slider.value = Math.round(current);
      slider.setAttribute('aria-valuetext', `${time} UTC, ${texts[1]}`);
      const last = happened.findLastIndex((event) => event.seconds <= current);
      chips.forEach((chip, index) => {
        if (index === last) chip.setAttribute('aria-current', 'step');
        else chip.removeAttribute('aria-current');
      });
    }

    // Half a minute for a short flight, a minute and a half for a long one.
    const pace = flight.seconds / Math.min(90, Math.max(30, 24 + flight.seconds / 600));
    let frame = 0;
    let before = 0;
    const toggle = button('button primary', words.play, () => (frame ? pause() : play()));
    const restart = button('button', words.restart, () => {
      go(0);
      if (frame) before = performance.now();
    });
    function pause() {
      cancelAnimationFrame(frame);
      frame = 0;
      toggle.textContent = words.play;
    }
    function tick(time) {
      // A hidden page draws no frames: the flight waits instead of a jump.
      go(current + (Math.min(100, Math.max(0, time - before)) / 1000) * pace);
      before = time;
      if (current >= flight.seconds) pause();
      else frame = requestAnimationFrame(tick);
    }
    function play() {
      if (current >= flight.seconds) go(0);
      before = performance.now();
      toggle.textContent = words.pause;
      frame = requestAnimationFrame(tick);
    }
    function settle() {
      toggle.hidden = !moves();
      if (toggle.hidden) pause();
    }
    controls.append(toggle, restart);
    slider.addEventListener('input', () => {
      pause();
      go(Number(slider.value));
    });
    still.addEventListener('change', settle);
    document.addEventListener('aviation:motion', settle);
    stop = () => {
      pause();
      closed = true;
      world?.remove();
      still.removeEventListener('change', settle);
      document.removeEventListener('aviation:motion', settle);
      stop = () => {};
    };
    settle();
    go(0);
  }

  return {
    async open({ id, title }) {
      const words = replayWords[language()];
      const turn = ++opened;
      const head = element('div', 'replay-head');
      const heading = element('h2', '', words.replay);
      heading.id = 'replay-title';
      dialog.setAttribute('aria-labelledby', heading.id);
      const names = element('div', '');
      names.append(heading, element('p', '', title));
      head.append(
        names,
        button('button', words.close, () => dialog.close()),
      );
      const body = element('div', 'replay-body');
      const status = element('p', 'replay-status', words.loading);
      status.setAttribute('role', 'status');
      body.append(status);
      dialog.replaceChildren(head, body);
      dialog.showModal();
      try {
        const flight = readTrack(await load(id));
        if (turn === opened) show(flight, words, body);
      } catch {
        if (turn !== opened) return;
        status.textContent = words.down;
        status.dataset.tone = 'error';
      }
    },
    close: () => dialog.open && dialog.close(),
  };
}
