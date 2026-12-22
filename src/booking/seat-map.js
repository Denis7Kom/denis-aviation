import { drawDeck } from './aircraft-drawing.js';
import { fareFactor } from '../data/fare-factors.js';

// The scheme of the whole aircraft where the passenger presses a seat (DA-FR-158).
const labels = {
  ru: {
    scheme: 'Схема самолёта',
    seat: 'Место',
    taken: 'занято',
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
    byWindow: 'у окна',
    byExit: 'у выхода',
  },
  en: {
    scheme: 'Aircraft scheme',
    seat: 'Seat',
    taken: 'taken',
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
    byWindow: 'window',
    byExit: 'exit row',
  },
  it: {
    scheme: 'Schema dell’aereo',
    seat: 'Posto',
    taken: 'occupato',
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
    byWindow: 'finestrino',
    byExit: 'uscita',
  },
};
const seatsOf = (layout) =>
  layout.sections.flatMap(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()));

export function findSeat(layout, id) {
  return (layout && seatsOf(layout).find((seat) => seat.id === id)) ?? null;
}

const findIn = (blocks, id) => blocks.flat().some((seat) => seat.id === id);

function price(factors, locale) {
  const low = Math.min(...factors);
  const high = Math.max(...factors);
  if (high === 1) return labels[locale].ordinary;
  if (high < 1.5) return '+' + Math.round((high - 1) * 100) + '\u00a0%';
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return '×' + format.format(low) + (high > low ? '–' + format.format(high) : '');
}

// The classes of this aircraft: how many seats and what they cost against an ordinary Economy seat.
export function seatLegend(layout, locale) {
  const text = labels[locale];
  const plural = new Intl.PluralRules(locale);
  return layout.sections.map((section) => {
    const seats = seatsOf({ sections: [section] });
    const factors = seats.map(fareFactor);
    const count =
      seats.length + ' ' + (text.seats[plural.select(seats.length)] ?? text.seats.other);
    const dearer = (id, words) => {
      const own = seats.filter(({ attributes }) => attributes.includes(id));
      // A window by an exit costs as an exit.
      const factor = Math.min(...own.map(fareFactor));
      return own.length ? [words + ' ' + price([factor], locale)] : [];
    };
    const economy = section.cabin === 'economy';
    return {
      kind: section.cabin,
      name: text.names[section.cabin],
      about: [
        count,
        ...(economy ? [...dearer('window', text.byWindow), ...dearer('exit', text.byExit)] : []),
      ].join(', '),
      price: economy ? text.ordinary : price(factors, locale),
    };
  });
}

// What the passenger reads on the ticket about the pressed seat.
export function seatFacts(seat, locale) {
  const text = labels[locale];
  const factor = fareFactor(seat);
  const places = ['window', 'aisle', 'standard'].filter((id) => seat.attributes.includes(id));
  return {
    cabin: text.names[seat.cabin],
    place: [
      ...places.map((id) => text[id]),
      ...(seat.attributes.includes('exit') ? [text.nearExit] : []),
      ...(seat.attributes.includes('extraLegroom') ? [text.extraLegroom] : []),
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

function drawLegend(layout, locale) {
  const list = node('ul', 'seat-legend');
  for (const { kind, name, about, price: cost } of seatLegend(layout, locale)) {
    const item = node('li');
    item.append(
      swatch(kind),
      node('b', '', name),
      node('strong', '', cost),
      node('small', '', about),
    );
    list.append(item);
  }
  return list;
}

function drawKey(locale) {
  const text = labels[locale];
  const list = node('ul', 'seat-key');
  for (const [kind, name] of [
    ['chosen', text.chosen],
    ['taken', text.occupied],
    ['exit', text.exit],
    ['wc', text.wc],
    ['galley', text.galley],
  ]) {
    const item = node('li');
    item.append(swatch(kind), node('span', '', name));
    list.append(item);
  }
  return list;
}

// Draws into `root`; `choose` gets the pressed seat. Returns the functions that change the scheme.
export function createSeatMap(root, choose) {
  let buttons = [];
  let layout = null;
  let locale = 'ru';
  let taken = new Set();
  let chosen = '';

  let deck = '';
  let viewport = null;
  let drawnWidth = 0;
  const tallPage = matchMedia('(max-width: 899px)');

  function drawAircraft() {
    const text = labels[locale];
    const source = layout.decks.find((item) => item.deck === deck);
    drawnWidth = viewport.clientWidth;
    const { svg, seats, width, height } = drawDeck(
      { ...source, family: layout.family },
      { tall: tallPage.matches, width: drawnWidth || 1200 },
    );
    const aircraft = node('div', 'aircraft');
    aircraft.dataset.view = tallPage.matches ? 'tall' : 'wide';
    aircraft.style.width = width + 'px';
    aircraft.style.height = height + 'px';
    aircraft.innerHTML = svg;
    buttons = seats.map(({ seat, suite, x, y, width: w, height: h }) => {
      const button = node('button', suite ? 'seat seat-suite' : 'seat', seat.id.replace(/\d+/, ''));
      button.type = 'button';
      button.value = seat.id;
      button.dataset.kind = seat.cabin;
      Object.assign(button.style, {
        left: x + 'px',
        top: y + 'px',
        width: w + 'px',
        height: h + 'px',
      });
      const facts = seatFacts(seat, locale);
      button.dataset.about = [
        text.seat + ' ' + seat.id,
        facts.cabin,
        facts.place,
        facts.price,
      ].join(', ');
      return button;
    });
    aircraft.append(...buttons);
    viewport.replaceChildren(aircraft);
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
    if (!layout || !viewport?.isConnected) return;
    const focused = document.activeElement?.closest?.('.seat')?.value;
    drawAircraft();
    mark();
    if (focused) buttons.find(({ value }) => value === focused)?.focus({ preventScroll: true });
  }
  tallPage.addEventListener('change', redraw);
  // The scheme appears hidden first and the window can change its width.
  new ResizeObserver(() => {
    if (viewport?.clientWidth && viewport.clientWidth !== drawnWidth) redraw();
  }).observe(root);

  function startAt(button) {
    for (const other of buttons) other.tabIndex = other === button ? 0 : -1;
  }

  function mark() {
    for (const button of buttons) {
      const occupied = taken.has(button.value);
      button.disabled = occupied;
      button.setAttribute('aria-pressed', String(button.value === chosen));
      button.setAttribute(
        'aria-label',
        button.dataset.about + (occupied ? ', ' + labels[locale].taken : ''),
      );
    }
    const free = buttons.filter((button) => !button.disabled);
    const start = free.find((button) => button.value === chosen) ?? free[0];
    if (start) startAt(start);
  }

  root.addEventListener('click', (event) => {
    const button = event.target.closest('.seat');
    if (button && !button.disabled) choose(button.value);
  });

  // Arrows go to the nearest free seat on that side, whichever way the aircraft lies.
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
    // Seats are drawn again only for another aircraft or language.
    show(nextLayout, nextTaken, nextChosen, nextLocale) {
      const state = nextLayout ? nextLayout.family + nextLocale : '';
      layout = nextLayout;
      locale = nextLocale;
      taken = nextTaken;
      chosen = nextChosen;
      if (state !== drawn) {
        drawn = state;
        root.replaceChildren();
        buttons = [];
        if (!layout) return;
        viewport = node('div', 'aircraft-viewport');
        viewport.setAttribute('role', 'region');
        viewport.setAttribute('aria-label', labels[locale].scheme);
        root.append(drawLegend(layout, locale));
        if (layout.decks.length > 1) root.append(drawDecks());
        root.append(viewport, drawKey(locale));
        const own = layout.decks.find(({ plan }) =>
          plan.some(({ rows }) => rows?.some(({ blocks }) => findIn(blocks, chosen))),
        );
        showDeck((own ?? layout.decks[0]).deck);
      }
      mark();
    },
  };
}
