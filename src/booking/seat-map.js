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
    kinds: {
      first: ['Первый класс', 'Отдельные кресла в носу самолёта'],
      business: ['Бизнес-класс', 'Широкие кресла в передней части'],
      comfort: ['Комфорт', 'Больше места для ног в каждом ряду'],
      economy: ['Эконом', 'Кресла у прохода и посередине'],
      economyWindow: ['Эконом у окна', 'Вид из окна весь полёт'],
      economyLegroom: ['Эконом у аварийного выхода', 'Больше места для ног'],
      chosen: ['Ваше место', ''],
      taken: ['Занято', ''],
    },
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
    kinds: {
      first: ['First class', 'Separate seats in the nose of the aircraft'],
      business: ['Business class', 'Wide seats in the front part'],
      comfort: ['Comfort', 'Extra legroom in every row'],
      economy: ['Economy', 'Aisle and middle seats'],
      economyWindow: ['Economy by the window', 'A view for the whole flight'],
      economyLegroom: ['Economy by the emergency exit', 'Extra legroom'],
      chosen: ['Your seat', ''],
      taken: ['Taken', ''],
    },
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
    kinds: {
      first: ['Prima classe', 'Poltrone singole nel muso dell’aereo'],
      business: ['Business class', 'Poltrone larghe nella parte anteriore'],
      comfort: ['Comfort', 'Più spazio per le gambe in ogni fila'],
      economy: ['Economy', 'Posti sul corridoio e centrali'],
      economyWindow: ['Economy al finestrino', 'La vista per tutto il volo'],
      economyLegroom: ['Economy all’uscita di emergenza', 'Più spazio per le gambe'],
      chosen: ['Il tuo posto', ''],
      taken: ['Occupato', ''],
    },
  },
};
const kinds = ['first', 'business', 'comfort', 'economy', 'economyWindow', 'economyLegroom'];

const seatsOf = (layout) =>
  layout.sections.flatMap(({ rows }) => rows.flatMap(({ blocks }) => blocks.flat()));

export function findSeat(layout, id) {
  return (layout && seatsOf(layout).find((seat) => seat.id === id)) ?? null;
}

// Every seat has one kind: its colour on the scheme and its line in the legend.
export function seatKind({ cabin, attributes }) {
  if (cabin !== 'economy') return cabin;
  if (attributes.includes('extraLegroom')) return 'economyLegroom';
  return attributes.includes('window') ? 'economyWindow' : 'economy';
}

function price(factors, locale) {
  const low = Math.min(...factors);
  const high = Math.max(...factors);
  if (high === 1) return labels[locale].ordinary;
  if (high < 1.5) return '+' + Math.round((high - 1) * 100) + ' %';
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return '×' + format.format(low) + (high > low ? '–' + format.format(high) : '');
}

// The kinds that this aircraft has, each with its price against an ordinary Economy seat.
export function seatLegend(layout, locale) {
  const factors = new Map();
  for (const seat of seatsOf(layout)) {
    const kind = seatKind(seat);
    factors.set(kind, [...(factors.get(kind) ?? []), fareFactor(seat)]);
  }
  return kinds
    .filter((kind) => factors.has(kind))
    .map((kind) => ({
      kind,
      name: labels[locale].kinds[kind][0],
      about: labels[locale].kinds[kind][1],
      price: price(factors.get(kind), locale),
    }));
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

function drawLegend(layout, locale) {
  const list = node('ul', 'seat-legend');
  const { kinds: names } = labels[locale];
  const extra = ['chosen', 'taken'].map((kind) => ({ kind, name: names[kind][0] }));
  for (const { kind, name, about, price: cost } of [...seatLegend(layout, locale), ...extra]) {
    const item = node('li');
    item.dataset.kind = kind;
    const swatch = node('span', 'seat-swatch');
    swatch.setAttribute('aria-hidden', 'true');
    const words = node('div');
    words.append(node('b', '', name));
    if (about) words.append(node('small', '', about));
    item.append(swatch, words);
    if (cost) item.append(node('strong', '', cost));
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

  function drawAircraft() {
    const text = labels[locale];
    const aircraft = node('div', 'aircraft');
    const body = node('div', 'aircraft-body');
    aircraft.append(body);
    const wide = layout.sections.at(-1).rows[0].blocks.map((block) => block.length);
    const wc = new Map(layout.wc);
    let track = 1;
    const place = (element, size = 1) => {
      element.style.setProperty('--at', track);
      aircraft.append(element);
      track += size;
      return element;
    };
    const addWc = (row) => {
      if (!wc.has(row)) return;
      const line = place(node('div', 'aircraft-wc'));
      line.append(node('span', '', 'WC'));
      if (wc.get(row) === 'both') line.append(node('span', '', 'WC'));
    };
    buttons = [];
    const rows = new Map();
    for (const section of layout.sections) {
      const name = place(node('p', 'aircraft-cabin', text.names[section.cabin]));
      name.dataset.kind = section.cabin;
      for (const row of section.rows) {
        addWc(row.number);
        if (row.exit) {
          const exit = place(node('div', 'aircraft-exit'));
          exit.append(node('span', '', text.exit), node('span', '', text.exit));
          exit.setAttribute('aria-hidden', 'true');
        }
        rows.set(row.number, track);
        const line = place(node('div', 'aircraft-row'));
        for (const [index, block] of row.blocks.entries()) {
          // The number of the row stands in the aisle.
          if (index) {
            const aisle = node('span', 'aircraft-aisle', index === 1 ? String(row.number) : '');
            aisle.setAttribute('aria-hidden', 'true');
            line.append(aisle);
          }
          const group = node('div', 'aircraft-seats');
          group.style.flexGrow = wide[index];
          for (const seat of block) {
            const button = node('button', 'seat', seat.id.replace(/\d+/, ''));
            button.type = 'button';
            button.value = seat.id;
            button.dataset.kind = seatKind(seat);
            button.tabIndex = -1;
            const facts = seatFacts(seat, locale);
            button.dataset.about = [
              text.seat + ' ' + seat.id,
              facts.cabin,
              facts.place,
              facts.price,
            ].join(', ');
            buttons.push(button);
            group.append(button);
          }
          line.append(group);
        }
      }
    }
    addWc(layout.lastRow + 1);
    body.style.setProperty('--end', track);
    const wings = node('div', 'aircraft-wings');
    wings.style.setProperty('--at', rows.get(layout.wings[0]));
    wings.style.setProperty('--end', rows.get(layout.wings[1]) + 1);
    body.after(wings);
    aircraft.style.setProperty('--rows', layout.lastRow);
    aircraft.style.setProperty(
      '--across',
      wide.reduce((sum, seats) => sum + seats, 0),
    );
    aircraft.style.setProperty('--aisles', wide.length - 1);
    return aircraft;
  }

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
    startAt(free.find((button) => button.value === chosen) ?? free[0]);
  }

  // Rows run towards the reader first, so the wave goes from the nose to the tail once.
  function wave(aircraft) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    aircraft.dataset.wave = 'wait';
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watcher.disconnect();
        aircraft.dataset.wave = 'run';
      },
      { threshold: 0.2 },
    );
    watcher.observe(aircraft);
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
        const first = !drawn;
        drawn = state;
        root.replaceChildren();
        buttons = [];
        if (!layout) return;
        const viewport = node('div', 'aircraft-viewport');
        viewport.setAttribute('role', 'region');
        viewport.setAttribute('aria-label', labels[locale].scheme);
        const aircraft = drawAircraft();
        viewport.append(aircraft);
        root.append(drawLegend(layout, locale), viewport);
        if (first) wave(aircraft);
      }
      mark();
    },
  };
}
