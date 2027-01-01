import { skyclubSeatPrice } from '../data/skyclub-economy.js';
import { drawDeck } from './aircraft-drawing.js';
import { seatMark } from './seat-art.js';
import { initials } from '../data/passenger-initials.ts';

export { initials };
import { still } from './ticket-motion.js';
import { resolveCabinLayout } from '../data/cabin-layouts.js';
import { fareFactor } from '../data/fare-factors.js';

// The scheme of the whole aircraft where the passenger presses a seat (DA-FR-158).
const labels = {
  ru: {
    scheme: 'Схема самолёта',
    seat: 'Место',
    taken: 'занято',
    free: 'Свободно',
    exit: 'Выход',
    ordinary: 'обычная цена',
    against: 'к обычной цене',
    standard: 'посередине',
    window: 'у окна',
    aisle: 'у прохода',
    nearExit: 'у аварийного выхода',
    extraLegroom: 'больше места для ног',
    names: { first: 'Первый', business: 'Бизнес', comfort: 'Комфорт', economy: 'Эконом' },
    chosen: 'Ваше место',
    occupied: 'Занято',
    wc: 'Туалет',
    galley: 'Кухня',
    main: 'Нижний этаж',
    upper: 'Верхний этаж',
    decks: 'Этаж самолёта',
    seats: { one: 'место', few: 'места', other: 'мест' },
    byExit: 'у выхода',
    front: 'первый ряд, больше места для ног',
    quiet: 'тихий ряд',
    last: 'последний ряд, спинка не откидывается',
    solo: 'вплотную к окну',
    pair: 'рядом для двоих',
    bar: 'Бар',
    marks: {
      exit: 'У выхода',
      front: '1-й ряд',
      quiet: 'Тихий ряд',
      last: 'Последний ряд',
    },
  },
  en: {
    scheme: 'Aircraft scheme',
    seat: 'Seat',
    taken: 'taken',
    free: 'Free',
    exit: 'Exit',
    ordinary: 'ordinary price',
    against: 'against the ordinary price',
    standard: 'middle',
    window: 'window',
    aisle: 'aisle',
    nearExit: 'by the emergency exit',
    extraLegroom: 'extra legroom',
    names: { first: 'First', business: 'Business', comfort: 'Comfort', economy: 'Economy' },
    chosen: 'Your seat',
    occupied: 'Taken',
    wc: 'Toilet',
    galley: 'Galley',
    main: 'Lower deck',
    upper: 'Upper deck',
    decks: 'Deck of the aircraft',
    seats: { one: 'seat', other: 'seats' },
    byExit: 'exit row',
    front: 'first row, more legroom',
    quiet: 'quiet row',
    last: 'last row, the back does not recline',
    solo: 'right by the window',
    pair: 'side by side for two',
    bar: 'Bar',
    marks: { exit: 'Exit seat', front: 'First row', quiet: 'Quiet row', last: 'Last row' },
  },
  it: {
    scheme: 'Schema dell’aereo',
    seat: 'Posto',
    taken: 'occupato',
    free: 'Libero',
    exit: 'Uscita',
    ordinary: 'prezzo normale',
    against: 'sul prezzo normale',
    standard: 'centrale',
    window: 'finestrino',
    aisle: 'corridoio',
    nearExit: 'accanto all’uscita di emergenza',
    extraLegroom: 'più spazio per le gambe',
    names: { first: 'Prima', business: 'Business', comfort: 'Comfort', economy: 'Economy' },
    chosen: 'Il tuo posto',
    occupied: 'Occupato',
    wc: 'Toilette',
    galley: 'Cucina',
    main: 'Ponte inferiore',
    upper: 'Ponte superiore',
    decks: 'Ponte dell’aereo',
    seats: { one: 'posto', other: 'posti' },
    byExit: 'uscita',
    front: 'prima fila, più spazio per le gambe',
    quiet: 'fila tranquilla',
    last: 'ultima fila, lo schienale non si reclina',
    solo: 'accanto al finestrino',
    pair: 'affiancati, per due',
    bar: 'Bar',
    marks: {
      exit: 'Fila uscita',
      front: 'Prima fila',
      quiet: 'Fila tranquilla',
      last: 'Ultima fila',
    },
  },
};
const seatsOf = (layout) =>
  layout.sections.flatMap(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()));

export function findSeat(layout, id) {
  return (layout && seatsOf(layout).find((seat) => seat.id === id)) ?? null;
}

const deckSeats = ({ plan }) =>
  plan.flatMap(({ rows = [] }) => rows.flatMap(({ blocks }) => blocks.flat()));

function price(factors, locale) {
  const low = Math.min(...factors);
  const high = Math.max(...factors);
  if (high === 1) return labels[locale].ordinary;
  if (high < 1.5)
    return (high < 1 ? '−' : '+') + Math.abs(Math.round((high - 1) * 100)) + '\u00a0%';
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return '×' + format.format(low) + (high > low ? '–' + format.format(high) : '');
}

// The classes of this aircraft: how many seats and what they cost against an ordinary Economy seat.
export function seatLegend(layout, locale, catalogue = false) {
  const text = labels[locale];
  const plural = new Intl.PluralRules(locale);
  return layout.sections.map((section) => {
    const seats = seatsOf({ sections: [section] });
    const count =
      seats.length + ' ' + (text.seats[plural.select(seats.length)] ?? text.seats.other);
    if (catalogue)
      return { kind: section.cabin, name: text.names[section.cabin], about: count, price: '' };
    const factors = seats.map(fareFactor);
    const economy = section.cabin === 'economy';
    const exits = economy
      ? seats.filter(
          ({ attributes }) => attributes.includes('exit') && !attributes.includes('last'),
        )
      : [];
    return {
      kind: section.cabin,
      name: text.names[section.cabin],
      about: exits.length
        ? count + ', ' + text.byExit + ' ' + price(exits.map(fareFactor), locale)
        : count,
      price: economy ? text.ordinary : price(factors, locale),
    };
  });
}

// The draft ticket shows just the most useful characteristic; the map keeps the full facts.
export function seatPlaceSummary(seat, locale) {
  const text = labels[locale];
  const main = [
    'exit',
    'last',
    'front',
    'quiet',
    'solo',
    'pair',
    'extraLegroom',
    'window',
    'aisle',
    'standard',
  ].find((id) => seat.attributes.includes(id));
  const value = main ? (text.marks[main] ?? text[main]) : '';
  // Standalone ticket labels use sentence case; sentence fragments retain their original case.
  return value.charAt(0).toLocaleUpperCase(locale) + value.slice(1);
}

// Full characteristics and price for the cabin labels and details.
export function seatFacts(seat, locale, withPrice = true) {
  const text = labels[locale];
  const factor = withPrice ? fareFactor(seat) : 1;
  const places = ['window', 'aisle', 'standard'].filter((id) => seat.attributes.includes(id));
  return {
    cabin: text.names[seat.cabin],
    place: [
      ...places.map((id) => text[id]),
      ...(seat.attributes.includes('exit') ? [text.nearExit] : []),
      ...['extraLegroom', 'front', 'quiet', 'last', 'solo', 'pair']
        .filter((id) => seat.attributes.includes(id))
        .map((id) => text[id]),
    ].join(', '),
    price: factor === 1 ? text.ordinary : price([factor], locale) + ' ' + text.against,
  };
}

function node(tag, className = '', text = '') {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

function swatch(kind) {
  const element = node('span', 'seat-swatch');
  element.dataset.kind = kind;
  element.setAttribute('aria-hidden', 'true');
  return element;
}

function drawLegend(
  layout,
  locale,
  minutes = 0,
  discount = 0,
  catalogue = false,
  adminDiscount = 0,
) {
  const list = node('ul', 'seat-legend');
  for (const [index, { kind, name, about, price: cost }] of seatLegend(
    layout,
    locale,
    catalogue,
  ).entries()) {
    const sold = minutes ? seatsOf({ sections: [layout.sections[index]] }) : [];
    const amounts = sold.map((seat) => skyclubSeatPrice(seat, minutes, discount, adminDiscount).sm);
    const low = amounts.length ? Math.min(...amounts) : 0;
    const high = amounts.length ? Math.max(...amounts) : 0;
    const item = node('li');
    item.append(
      swatch(kind),
      node('b', '', name),
      ...(!catalogue
        ? [
            node(
              'strong',
              minutes ? 'seat-price-sm' : '',
              minutes ? (low === high ? low : low + '–' + high) + ' SM' : cost,
            ),
          ]
        : []),
      node('small', '', minutes ? about.split(',')[0] : about),
    );
    list.append(item);
  }
  return list;
}

// Until the flight is known the silhouette is a common airliner (DA-FR-180).
const UNKNOWN = resolveCabinLayout('A320');
const WAVE = 1000; // ms from the nose to the tail
const MAX_WAVE_SEATS = 200; // dense decks show immediately; avoid hundreds of animated layers
const FOLD = { duration: 380, easing: 'ease-in-out' };

const ownPlace = { ru: 'Ваше место', en: 'Your seat', it: 'Il tuo posto' };

function drawKey(
  layout,
  locale,
  manifest,
  view,
  readOnly,
  minutes = 0,
  discount = 0,
  adminDiscount = 0,
) {
  const text = labels[locale];
  const rooms = new Set(layout.decks.flatMap(({ plan }) => plan.flatMap(({ room }) => room ?? [])));
  const seats = seatsOf(layout);
  const list = node('ul', 'seat-key');
  for (const [kind, name] of [
    ...(readOnly
      ? [
          ['own', ownPlace[locale]],
          ['aboard', text.occupied],
          ['free', text.free],
        ]
      : manifest
        ? [
            ['aboard', text.occupied],
            ['free', text.free],
          ]
        : view
          ? []
          : [
              ['chosen', text.chosen],
              ['taken', text.occupied],
              ['named', text.occupied],
            ]),
    ['exit', text.exit],
    ['wc', text.wc],
    ['galley', text.galley],
    ...(rooms.has('bar') ? [['bar', text.bar]] : []),
  ]) {
    const item = node('li');
    item.append(swatch(kind), node('span', '', name));
    list.append(item);
  }
  if (manifest || readOnly) return list;
  // The booking key only highlights paid seat attributes; the catalogue still explains the last-row icon.
  for (const id of view ? ['exit', 'front', 'quiet', 'last'] : ['exit', 'front', 'quiet']) {
    const own = seats.filter(({ attributes }) => attributes.includes(id));
    if (!own.length) continue;
    const item = node('li');
    let badge = swatch('exitSeat');
    if (id !== 'exit') {
      badge = node('span', 'seat-sign');
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = `<svg viewBox="0 0 9.4 9.6">${seatMark(id)}</svg>`;
    }
    const amount = view
      ? ''
      : minutes
        ? Math.min(
            ...own.map((seat) => skyclubSeatPrice(seat, minutes, discount, adminDiscount).sm),
          ) + ' SM'
        : price([Math.min(...own.map(fareFactor))], locale);
    const description = node('span', '', text.marks[id]);
    if (amount) description.append(' — ', node('strong', 'seat-key-price', amount));
    item.append(badge, description);
    list.append(item);
  }
  return list;
}

function seatLabel(button, occupied, name, selected, takenLabel, ownLabel, manifest) {
  return (
    button.dataset.about +
    (selected && ownLabel ? ', ' + ownLabel : '') +
    (occupied ? ', ' + (manifest ? name : takenLabel + (name ? ': ' + name : '')) : '')
  );
}

// One marker per rendered map: a refresh with unchanged seats must not touch their DOM.
export function createSeatMarker({ manifest = false, view = false } = {}) {
  const previous = new WeakMap();
  return (button, occupied, name, selected, takenLabel, ownLabel = '') => {
    const old = previous.get(button);
    if (
      old &&
      old.occupied === occupied &&
      old.name === name &&
      old.selected === selected &&
      old.takenLabel === takenLabel &&
      old.ownLabel === ownLabel
    ) {
      if (old.about !== button.dataset.about) {
        button.setAttribute(
          'aria-label',
          seatLabel(button, occupied, name, selected, takenLabel, ownLabel, manifest),
        );
        old.about = button.dataset.about;
      }
      return;
    }
    const readOnly = Boolean(ownLabel);
    const shown = Boolean(name) && !manifest;
    button.disabled = readOnly ? !shown && !selected : occupied !== manifest && !shown;
    if (readOnly) {
      button.toggleAttribute('data-free', !occupied && !selected);
      button.toggleAttribute('data-own', selected);
    }
    button.toggleAttribute('data-named', shown);
    button.toggleAttribute('data-initials', Boolean(name));
    if (shown && !readOnly) button.setAttribute('aria-disabled', 'true');
    else button.removeAttribute('aria-disabled');
    button.lastElementChild.textContent = name ? initials(name) : button.value.replace(/\d+/, '');
    if (!view && !readOnly) button.setAttribute('aria-pressed', String(selected));
    button.setAttribute(
      'aria-label',
      seatLabel(button, occupied, name, selected, takenLabel, ownLabel, manifest),
    );
    previous.set(button, {
      occupied,
      name,
      selected,
      takenLabel,
      ownLabel,
      about: button.dataset.about,
    });
  };
}

// Cache the parsed chair templates per drawing. Simple chairs keep direct
// SVG nodes (cheaper to paint); detailed seats share symbols. Each button
// retains its own CSS variables, so hover and occupancy stay independent.
const SVG_NS = 'http://www.w3.org/2000/svg';
let drawingSequence = 0;
function sharedSeatArt(aircraft) {
  const definitions = aircraft.querySelector('.aircraft-drawing defs');
  const shapes = new Map();
  let prefix;
  do {
    prefix = 'cabin-seat-' + ++drawingSequence + '-';
  } while (document.getElementById(prefix + '0'));
  let symbolIndex = 0;
  return (art) => {
    let template = shapes.get(art.svg);
    if (!template && (art.content.match(/<rect\b/g) ?? []).length <= 3) {
      const holder = document.createElement('template');
      holder.innerHTML = art.svg;
      template = holder.content.firstElementChild;
      shapes.set(art.svg, template);
    }
    if (!template) {
      const id = prefix + symbolIndex++;
      const symbol = document.createElementNS(SVG_NS, 'symbol');
      symbol.id = id;
      symbol.setAttribute('viewBox', art.viewBox);
      symbol.setAttribute('overflow', 'visible');
      symbol.innerHTML = art.content;
      definitions.append(symbol);
      template = document.createElementNS(SVG_NS, 'svg');
      template.setAttribute('class', 'seat-art');
      template.setAttribute('viewBox', art.viewBox);
      template.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(SVG_NS, 'use');
      use.setAttribute('href', '#' + id);
      use.setAttribute('width', '100%');
      use.setAttribute('height', '100%');
      template.append(use);
      shapes.set(art.svg, template);
    }
    return template.cloneNode(true);
  };
}

// Draws into `root`; `choose` gets the pressed seat. Returns the functions that change the scheme.
// The manifest of the administrator (DA-FR-177) turns the choice around: `taken` is a map from the
// seat to the passenger, a taken seat can be pressed and a free one cannot. In the booking the map
// holds the public names (DA-FR-178): a named seat shows who sits there and is never chosen.
// The hangar only shows the cabin (`view`): a pressed seat tells about itself (DA-FR-299).
export function createSeatMap(root, choose, { manifest = false, view = false } = {}) {
  let buttons = [];
  const seatModels = new WeakMap();
  const markSeat = createSeatMarker({ manifest, view });
  let layout = null;
  let locale = 'ru';
  let taken = new Set();
  let chosen = '';
  let readOnly = false;

  let deck = '';
  let minutes = 0;
  let discount = 0;
  let adminDiscount = 0;
  let bubble = null;
  let shownSeat = null;
  let viewport = null;
  let drawnWidth = 0;
  let caption = ''; // the message on the silhouette, empty when there is none
  let waved = ''; // the flight whose seats have lit up
  let waveStart = null;
  let waveObserver = null;
  let folding = null;
  const tallPage = matchMedia('(max-width: 899px)');
  const mouse = matchMedia('(pointer: fine)');

  // Price changes update the key, legend and accessible descriptions, not the
  // aircraft drawing or the interactive buttons. A selected/focused seat keeps its DOM identity.
  const buying = () => !manifest && !readOnly && !view;
  const canWave = () =>
    buying() && buttons.length > 0 && buttons.length <= MAX_WAVE_SEATS && !still();
  function clearWave() {
    waveObserver?.disconnect();
    waveObserver = null;
    waveStart = null;
  }
  function seatAbout(button, seat) {
    return buying()
      ? button.dataset.seatDetails +
          ', ' +
          (minutes
            ? skyclubSeatPrice(seat, minutes, discount, adminDiscount).sm + ' SM'
            : seatFacts(seat, locale).price)
      : button.dataset.seatDetails;
  }

  function refreshPricing(updateSeats = true) {
    if (!buying()) return;
    root
      .querySelector('.seat-legend')
      ?.replaceWith(drawLegend(layout, locale, minutes, discount, view, adminDiscount));
    root
      .querySelector('.seat-key')
      ?.replaceWith(
        drawKey(layout, locale, manifest, view, readOnly, minutes, discount, adminDiscount),
      );
    if (!updateSeats) return;
    for (const button of buttons) {
      const about = seatAbout(button, seatModels.get(button));
      if (button.dataset.about !== about) button.dataset.about = about;
    }
  }

  function drawAircraft() {
    const text = labels[locale];
    const { decks, engines } = caption ? UNKNOWN : layout;
    const source = caption ? decks[0] : decks.find((item) => item.deck === deck);
    drawnWidth = viewport.clientWidth;
    const page = drawnWidth || 1200;
    const draw = (item, tall, measureOnly = false) =>
      drawDeck({ ...item, engines }, { tall, width: page, close: mouse.matches, measureOnly });
    // The whole aircraft is in sight: one that is longer than the page is wide stands nose up, both
    // decks alike (DA-FR-246).
    const tall = tallPage.matches || decks.some((item) => draw(item, false, true).width > page);
    const { svg, seats, width, height } = draw(source, tall);
    const aircraft = node('div', 'aircraft');
    aircraft.dataset.view = tall ? 'tall' : 'wide';
    aircraft.style.width = width + 'px';
    aircraft.style.height = height + 'px';
    aircraft.innerHTML = svg;
    if (caption) {
      viewport.replaceChildren(aircraft, node('p', 'aircraft-wait', caption));
      return;
    }
    const chair = sharedSeatArt(aircraft);
    buttons = seats.map(({ seat, art, x, y, width: w, height: h }) => {
      const button = node('button', 'seat');
      button.type = 'button';
      button.value = seat.id;
      button.dataset.kind = seat.cabin;
      const special =
        !readOnly && ['exit', 'front', 'quiet', 'last'].find((id) => seat.attributes.includes(id));
      if (special) button.dataset.row = special;
      button.append(chair(art));
      const letter = node('span', '', seat.id.replace(/\d+/, ''));
      Object.assign(letter.style, { left: art.x + 'px', top: art.y + 'px' });
      button.append(letter);
      const along = tall ? y / height : x / width;
      if (seats.length <= MAX_WAVE_SEATS)
        button.style.setProperty('--at', Math.round(along * WAVE) + 'ms');
      Object.assign(button.style, {
        left: x + 'px',
        top: y + 'px',
        width: w + 'px',
        height: h + 'px',
      });
      const facts = seatFacts(seat, locale, false);
      button.dataset.seatDetails = [text.seat + ' ' + seat.id, facts.cabin, facts.place]
        .filter(Boolean)
        .join(', ');
      seatModels.set(button, seat);
      button.dataset.about = seatAbout(button, seat);
      return button;
    });
    bubble = node('span', 'seat-name');
    shownSeat = null;
    bubble.hidden = true;
    bubble.setAttribute('aria-hidden', 'true');
    aircraft.append(...buttons, bubble);
    viewport.replaceChildren(aircraft);
    // A new width in the middle of the wave goes on from the same moment.
    if (canWave()) {
      if (waveObserver) aircraft.dataset.wave = 'wait';
      else if (waveStart !== null) {
        const passed = performance.now() - waveStart;
        if (passed < WAVE * 1.5) {
          aircraft.dataset.wave = 'run';
          aircraft.style.setProperty('--passed', Math.round(-passed) + 'ms');
        }
      }
    }
  }

  // The seats light up from the nose to the tail once, when the scheme is in sight.
  function wave() {
    if (!canWave()) return;
    const target = viewport;
    target.firstChild.dataset.wave = 'wait';
    const sight = new IntersectionObserver(
      (entries) => {
        if (waveObserver !== sight || !entries.some(({ isIntersecting }) => isIntersecting)) return;
        sight.disconnect();
        waveObserver = null;
        const current = target.firstChild;
        if (target !== viewport || current?.dataset.wave !== 'wait') return;
        if (!canWave()) {
          delete current.dataset.wave;
          return;
        }
        waveStart = performance.now();
        current.dataset.wave = 'run';
      },
      { threshold: 0.1 },
    );
    waveObserver = sight;
    sight.observe(target);
  }

  // Without a flight the silhouette gives its place back smoothly.
  function fold() {
    const clear = () => {
      folding = null;
      root.hidden = true;
      root.replaceChildren();
    };
    if (still() || !root.offsetHeight) return clear();
    root.style.overflow = 'hidden';
    folding = root.animate(
      [
        { height: root.offsetHeight + 'px', opacity: 1 },
        { height: 0, marginTop: 0, opacity: 0 },
      ],
      FOLD,
    );
    folding.onfinish = clear;
    folding.oncancel = () => (root.style.overflow = '');
  }

  // The A380 and the B747 have two decks, one is on the page at a time.
  function drawDecks() {
    const text = labels[locale];
    const group = node('div', 'deck-switch');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', text.decks);
    for (const item of layout.decks) {
      const button = node('button', '', text[item.deck]);
      button.type = 'button';
      button.value = item.deck;
      const cabins = new Set(item.plan.flatMap(({ cabin }) => cabin ?? []));
      button.append(node('small', '', Array.from(cabins, (cabin) => text.names[cabin]).join(', ')));
      group.append(button);
    }
    group.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button || button.value === deck) return;
      showDeck(button.value);
    });
    return group;
  }

  function showDeck(name) {
    deck = name;
    for (const button of root.querySelectorAll('.deck-switch button'))
      button.setAttribute('aria-pressed', String(button.value === deck));
    drawAircraft();
    mark();
  }

  function redraw() {
    if ((!layout && !caption) || !viewport?.isConnected) return;
    const focused = viewport.contains(document.activeElement)
      ? document.activeElement.closest('.seat')?.value
      : '';
    drawAircraft();
    if (caption) return;
    mark();
    if (focused) buttons.find(({ value }) => value === focused)?.focus({ preventScroll: true });
  }
  tallPage.addEventListener('change', redraw);
  // The scheme appears hidden first and the window can change its width.
  const observer = new ResizeObserver(() => {
    if (viewport?.clientWidth && viewport.clientWidth !== drawnWidth) redraw();
  });
  observer.observe(root);

  function startAt(button) {
    for (const other of buttons) {
      const index = other === button ? 0 : -1;
      if (other.tabIndex !== index) other.tabIndex = index;
    }
  }

  // The full name over the seat, inside the edges of the aircraft.
  function showName(button) {
    if (!bubble) return;
    const name = button ? taken.get(button.value) : '';
    const own = readOnly && button?.hasAttribute('data-own');
    const message = view
      ? button?.dataset.about
      : own || name
        ? [own ? ownPlace[locale] : '', button.dataset.seatDetails, name]
            .filter(Boolean)
            .join(' · ')
        : '';
    shownSeat = message ? button : null;
    if (bubble.hidden === Boolean(message)) bubble.hidden = !message;
    if (bubble.textContent !== message) bubble.textContent = message ?? '';
    if (!message) return;
    const half = bubble.offsetWidth / 2 + 6;
    const middle = button.offsetLeft + button.offsetWidth / 2;
    const above = button.offsetTop - bubble.offsetHeight - 6;
    bubble.style.left =
      Math.max(half, Math.min(middle, bubble.parentElement.offsetWidth - half)) + 'px';
    bubble.style.top = (above > 4 ? above : button.offsetTop + button.offsetHeight + 6) + 'px';
  }

  function mark() {
    if (manifest)
      for (const button of root.querySelectorAll('.deck-switch button')) {
        const seats = deckSeats(layout.decks.find((item) => item.deck === button.value));
        const count =
          labels[locale].occupied + ': ' + seats.filter(({ id }) => taken.has(id)).length;
        if (button.lastChild.textContent !== count) button.lastChild.textContent = count;
      }
    for (const button of buttons) {
      const occupied = taken.has(button.value);
      const name = occupied ? taken.get(button.value) : '';
      markSeat(
        button,
        occupied,
        name,
        !view && button.value === chosen,
        labels[locale].taken,
        readOnly ? ownPlace[locale] : '',
      );
    }
    // Refresh a visible tooltip as its authorized name changes or disappears.
    if (shownSeat) showName(buttons.includes(shownSeat) ? shownSeat : null);
    const key = root.querySelector('.seat-swatch[data-kind="named"]')?.parentElement;
    if (key && !readOnly) {
      const named = Array.from(taken.values()).some(Boolean);
      if (key.hidden === named) key.hidden = !named;
      const generic = root.querySelector('.seat-swatch[data-kind="taken"]')?.parentElement;
      if (generic && generic.hidden !== named) generic.hidden = named;
    }
    const free = buttons.filter(
      (button) => !button.disabled && (readOnly || !button.hasAttribute('data-named')),
    );
    const focused = readOnly && free.find((button) => button === document.activeElement);
    const start = focused || free.find((button) => button.value === chosen) || free[0];
    if (start) startAt(start);
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('.seat');
    if (!button || button.disabled) return showName(null);
    if (readOnly || button.hasAttribute('data-named')) return showName(button);
    showName(manifest || view ? button : null);
    choose(button.value);
  });
  for (const [event, shown] of [
    ['pointerover', true],
    ['pointerout', false],
    ['focusin', true],
    ['focusout', false],
  ])
    root.addEventListener(event, ({ target, pointerType, relatedTarget }) => {
      // A finger has no hover: its press is the click above.
      if (pointerType === 'touch') return;
      const button = target.closest('.seat');
      if (button && !button.contains(relatedTarget instanceof Node ? relatedTarget : null))
        showName(shown ? button : null);
    });

  // Arrows go to the nearest seat on that side that is free or has a name, whichever way the aircraft lies.
  root.addEventListener('keydown', (event) => {
    const side = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    const button = event.target.closest('.seat');
    if (!side || !button || event.altKey || event.ctrlKey || event.metaKey) return;
    const middle = (element) => {
      const box = element.getBoundingClientRect();
      return [box.left + box.width / 2, box.top + box.height / 2];
    };
    const [x, y] = middle(button);
    let next = null;
    let best = Infinity;
    for (const other of buttons) {
      if (other.disabled || other === button) continue;
      const [otherX, otherY] = middle(other);
      const ahead = (otherX - x) * side[0] + (otherY - y) * side[1];
      const aside = Math.abs((otherX - x) * side[1]) + Math.abs((otherY - y) * side[0]);
      if (ahead < 4 || ahead + aside * 3 >= best) continue;
      best = ahead + aside * 3;
      next = other;
    }
    event.preventDefault();
    if (!next) return;
    startAt(next);
    next.focus();
  });

  let drawn = '';
  return {
    destroy() {
      clearWave();
      observer.disconnect();
      tallPage.removeEventListener('change', redraw);
      folding?.cancel();
    },
    // DA-FR-180: the silhouette of an aircraft with the message while the flight is read.
    wait(message, nextLocale) {
      if (caption === message) return;
      clearWave();
      readOnly = false;
      root.removeAttribute('data-cabin-view');
      caption = message;
      locale = nextLocale;
      drawn = '';
      layout = null;
      buttons = [];
      folding?.cancel();
      folding = null;
      root.hidden = false;
      viewport = node('div', 'aircraft-viewport');
      viewport.dataset.wait = '';
      viewport.setAttribute('aria-hidden', 'true');
      // An empty frame of the legend keeps the aircraft in its place when the flight arrives.
      const legend = drawLegend(UNKNOWN, locale);
      legend.setAttribute('aria-hidden', 'true');
      legend.dataset.wait = '';
      root.replaceChildren(legend, viewport);
      drawAircraft();
    },
    // Seats are drawn again only for another aircraft or language.
    show(
      nextLayout,
      nextTaken,
      nextChosen,
      nextLocale,
      flight = '',
      cabinView = false,
      plannedMinutes = 0,
      statusDiscount = 0,
      ownerDiscount = 0,
    ) {
      const state = nextLayout
        ? [nextLayout.family, nextLayout.version, nextLayout.engines, nextLocale, cabinView].join(
            ':',
          )
        : '';
      const priceChanged =
        minutes !== plannedMinutes ||
        discount !== statusDiscount ||
        adminDiscount !== ownerDiscount;
      readOnly = cabinView;
      minutes = plannedMinutes;
      discount = statusDiscount;
      adminDiscount = ownerDiscount;
      root.toggleAttribute('data-cabin-view', readOnly);
      const moved = nextChosen && nextChosen !== chosen;
      layout = nextLayout;
      locale = nextLocale;
      taken = nextTaken;
      chosen = nextChosen;
      const own = layout?.decks.find((item) => deckSeats(item).some(({ id }) => id === chosen));
      const waited = Boolean(caption);
      caption = '';
      if (!layout && waited) {
        fold();
        return;
      }
      if (layout && folding) {
        folding.cancel();
        folding = null;
      }
      if (!folding) root.hidden = !layout;
      if (state !== drawn) {
        clearWave();
        drawn = state;
        buttons = [];
        if (!folding) root.replaceChildren();
        if (!layout) return;
        viewport = node('div', 'aircraft-viewport');
        viewport.setAttribute('role', 'region');
        viewport.setAttribute('aria-label', labels[locale].scheme);
        if (!manifest && !readOnly)
          root.append(drawLegend(layout, locale, minutes, discount, view, adminDiscount));
        if (layout.decks.length > 1) root.append(drawDecks());
        root.append(
          viewport,
          drawKey(layout, locale, manifest, view, readOnly, minutes, discount, adminDiscount),
        );
        // The administrator starts on the deck where somebody sits.
        const busy =
          manifest && layout.decks.find((item) => deckSeats(item).some(({ id }) => taken.has(id)));
        showDeck((own || busy || layout.decks[0]).deck);
        if (flight !== waved) wave();
        waved = flight;
      } else {
        const switched = moved && own && own.deck !== deck;
        if (priceChanged && layout) refreshPricing(!switched);
        if (switched) showDeck(own.deck);
        else mark();
      }
    },
  };
}
