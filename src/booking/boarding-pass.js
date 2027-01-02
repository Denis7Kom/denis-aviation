import { arcTicket } from '../data/arc-brand.js';
import { airportCity } from '../live-flight/city.js';

// The ticket drawn as the owner's boarding pass (DA-FR-146). One builder gives the wide pass, the
// phone pass and the one for the PDF file, and the ticket form takes its parts from here too.
const labels = {
  ru: {
    title: 'ПОСАДОЧНЫЙ ТАЛОН',
    pass: 'Посадочный талон',
    flight: 'РЕЙС',
    passenger: 'ПАССАЖИР',
    cabin: 'КЛАСС',
    gate: 'ГЕЙТ',
    seat: 'МЕСТО',
    date: 'ДАТА',
    aircraft: 'САМОЛЁТ',
    time: 'В ПУТИ',
    fare: 'К ОПЛАТЕ',
    to: 'КУДА',
    ticket: 'БИЛЕТ',
    confirmed: 'ПОДТВЕРЖДЁН',
    finished: 'ЗАВЕРШЁН',
    noHours: 'БЕЗ ЧАСОВ',
    cancelled: 'ОТМЕНЁН',
    replaced: 'ЗАМЕНА БОРТА',
    released: 'ВЫЛЕТ РАЗРЕШЁН',
    reasons: {
      flight: 'РЕЙС ОТМЕНЁН АВИАКОМПАНИЕЙ',
      admin: 'ОТМЕНЁН АДМИНИСТРАЦИЕЙ',
      seats: 'НЕ ХВАТИЛО МЕСТ',
      aircraft: 'ЗАМЕНА БОРТА',
    },
    economy: 'Эконом',
    comfort: 'Комфорт',
    business: 'Бизнес',
    first: 'Первый',
    hour: 'ч',
    minute: 'мин',
  },
  en: {
    title: 'BOARDING PASS',
    pass: 'Boarding pass',
    flight: 'FLIGHT',
    passenger: 'PASSENGER',
    cabin: 'CLASS',
    gate: 'GATE',
    seat: 'SEAT',
    date: 'DATE',
    aircraft: 'AIRCRAFT',
    time: 'DURATION',
    fare: 'TOTAL DUE',
    to: 'TO',
    ticket: 'TICKET',
    confirmed: 'CONFIRMED',
    finished: 'COMPLETED',
    noHours: 'NO HOURS',
    cancelled: 'CANCELLED',
    replaced: 'NEW AIRCRAFT',
    released: 'CLEARED TO DEPART',
    reasons: {
      flight: 'FLIGHT CANCELLED BY THE AIRLINE',
      admin: 'CANCELLED BY ADMINISTRATION',
      seats: 'NO SEAT LEFT',
      aircraft: 'CHANGE OF AIRCRAFT',
    },
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'First',
    hour: 'h',
    minute: 'min',
  },
  it: {
    title: 'CARTA D’IMBARCO',
    pass: 'Carta d’imbarco',
    flight: 'VOLO',
    passenger: 'PASSEGGERO',
    cabin: 'CLASSE',
    gate: 'GATE',
    seat: 'POSTO',
    date: 'DATA',
    aircraft: 'AEREO',
    time: 'DURATA',
    fare: 'TOTALE',
    to: 'PER',
    ticket: 'BIGLIETTO',
    confirmed: 'CONFERMATO',
    finished: 'COMPLETATO',
    noHours: 'SENZA ORE',
    cancelled: 'ANNULLATO',
    replaced: 'CAMBIO AEREO',
    released: 'PARTENZA AUTORIZZATA',
    reasons: {
      flight: 'VOLO CANCELLATO DALLA COMPAGNIA',
      admin: 'ANNULLATO DALL’AMMINISTRAZIONE',
      seats: 'NESSUN POSTO LIBERO',
      aircraft: 'CAMBIO DI AEROMOBILE',
    },
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'Prima',
    hour: 'h',
    minute: 'min',
  },
};
const colors = {
  paper: '#F5EEE3',
  stub: '#EADFCE',
  ink: '#1B1416',
  muted: '#5E534C',
  blue: '#1A55B0',
  red: '#C8102E',
  green: '#0A6F69',
  line: '#D8CAB6',
};
const MONO =
  "ui-monospace,SFMono-Regular,'JetBrains Mono',Menlo,Consolas,'Liberation Mono',monospace";
const SERIF = "'Iowan Old Style','Palatino Linotype',Palatino,Georgia,'Times New Roman',serif";
const PLANE = 'M0-4 L14 0 L0 4 L3 0Z M2-1 L-6-9 L-2-9 L8-1Z M2 1 L-6 9 L-2 9 L8 1Z';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (sign) => entities[sign]);

// Shrinks a long value to its column; what still does not fit ends with an ellipsis.
function fit(value, width, size, smallest, ratio) {
  const letters = [...String(value ?? '')];
  const wanted = width / (letters.length * ratio);
  if (wanted >= size) return { value: letters.join(''), size };
  if (wanted >= smallest) return { value: letters.join(''), size: Math.floor(wanted * 10) / 10 };
  const room = Math.floor(width / (smallest * ratio)) - 1;
  return { value: letters.slice(0, room).join('').trimEnd() + '…', size: smallest };
}

function write(x, y, value, options = {}) {
  const { size = 13, color, font = MONO, width, end, middle, spacing, bold, italic } = options;
  const { fact, ink } = options;
  const ratio = font === MONO ? 0.602 : 0.66;
  const fitted = width
    ? fit(value, width, size, options.smallest ?? 10, ratio + (spacing ?? 0) / size)
    : { value, size };
  return (
    `<text x="${x}" y="${y}" font-family="${font}" font-size="${fitted.size}" fill="${color}"` +
    (end ? ' text-anchor="end"' : middle ? ' text-anchor="middle"' : '') +
    (spacing ? ` letter-spacing="${spacing}"` : '') +
    (bold ? ' font-weight="700"' : '') +
    (italic ? ' font-style="italic"' : '') +
    (fact ? ` data-fact="${fact}"` : '') +
    (ink ? ` class="pass-${ink}"` : '') +
    `>${escape(fitted.value)}</text>`
  );
}

// Code 128, set B: bar and space widths of the symbols 0-105 and the stop symbol.
const CODE128 =
  '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232';
const STOP = '2331112';

export function code128(value) {
  const codes = [104, ...[...value].map((sign) => sign.charCodeAt(0) - 32)];
  codes.push(codes.reduce((sum, code, index) => sum + code * Math.max(1, index), 0) % 103);
  const widths = codes.map((code) => CODE128.slice(code * 6, code * 6 + 6)).join('') + STOP;
  const bars = [];
  let at = 0;
  [...widths].forEach((width, index) => {
    if (index % 2 === 0) bars.push([at, Number(width)]);
    at += Number(width);
  });
  return { bars, length: at };
}

// Every bar is its own shape, so the page can move them one after another (DA-FR-179).
function barcode(value, x, y, width, height) {
  const { bars, length } = code128(value);
  const unit = width / length;
  const shapes = bars.map(
    ([at, size], index) =>
      `<rect class="pass-bar" x="${(x + at * unit).toFixed(2)}" y="${y}" width="${(size * unit).toFixed(2)}" height="${height}" style="--shift:${index % 2 ? 3 : -3}px;--wait:${(0.4 + index * 0.07).toFixed(2)}s"/>`,
  );
  return `<g fill="${colors.ink}" shape-rendering="crispEdges">${shapes.join('')}</g>`;
}

// The fine engraved waves behind the flight number, as on a banknote.
function waves(x, y, width, height) {
  let result = '';
  for (let row = 0; row < 12; row++) {
    let path = '';
    for (let step = 0; step <= width; step += 4)
      path +=
        (step ? 'L' : 'M') +
        (x + step) +
        ' ' +
        (y + 4 + (row * height) / 12 + 3 * Math.sin(step / 8.3 + row * 0.9)).toFixed(1);
    result += `<path d="${path}" fill="none" stroke="${colors.blue}" stroke-width=".6" stroke-opacity=".3"/>`;
  }
  return result;
}

function stamp(x, y, turn, color, lines, order) {
  const [top, middle, bottom] = lines;
  return (
    `<g transform="translate(${x} ${y}) rotate(${turn})"><g class="pass-stamp" style="--order:${order}">` +
    `<rect x="-62" y="-34" width="124" height="68" rx="4" fill="none" stroke="${color}" stroke-width="3"/>` +
    `<rect x="-57" y="-29" width="114" height="58" rx="2" fill="none" stroke="${color}"/>` +
    write(0, -12, top, { color, middle: true, bold: true, spacing: 2 }) +
    write(0, 6, middle, { color, middle: true, bold: true, size: 16, width: 104 }) +
    write(0, 22, bottom, { color, middle: true, bold: true, width: 104 }) +
    '</g></g>'
  );
}

// The mark of a decision of the airline: what, why, the signature and the time (UTC). The name and
// the time are written after the stamp has landed (DA-FR-326).
function signedStamp(x, y, turn, color, kind, { word, detail, by, at }, order) {
  return (
    `<g transform="translate(${x} ${y}) rotate(${turn})"><g class="pass-stamp" data-stamp="${kind}" style="--order:${order}">` +
    `<rect x="-66" y="-42" width="132" height="84" rx="4" fill="${colors.paper}" fill-opacity=".8" stroke="${color}" stroke-width="3"/>` +
    `<rect x="-61" y="-37" width="122" height="74" rx="2" fill="none" stroke="${color}"/>` +
    write(0, -20, word, { color, middle: true, bold: true, size: 14, width: 112 }) +
    write(0, -3, detail, { color, middle: true, bold: true, size: 12, width: 112 }) +
    write(0, 16, by, {
      ...{ color, middle: true, font: SERIF, italic: true, size: 17 },
      ...{ width: 116, smallest: 9, ink: 'name' },
    }) +
    `<path d="M-48 21H48" stroke="${color}" stroke-width=".8"/>` +
    write(0, 32, at, { color, middle: true, size: 10, width: 112, ink: 'time' }) +
    '</g></g>'
  );
}

function duration(minutes, text) {
  if (!Number.isInteger(minutes)) return '—';
  const hours = Math.floor(minutes / 60);
  return (hours ? `${hours} ${text.hour} ` : '') + `${minutes % 60} ${text.minute}`;
}

const calendar = (locale, time, options) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
    .format(time)
    .replace(/\s*г\.$/, '');

// Decisions of the airline are signed with its name, a release with the name of who has checked the
// flight (DA-FR-320 to 322).
const AIRLINE = 'Denis Aviation';
function signature(locale, word, detail, at, by) {
  const date = at ? calendar(locale, at, { day: 'numeric', month: 'short' }) : '';
  const time = at ? ` ${new Date(at).toISOString().slice(11, 16)} UTC` : '';
  return { word, detail, by: by || AIRLINE, at: date + time };
}

// The last change of the aircraft: another registration, or the type of a reissued ticket.
function aircraftChange({ airframeChange, replaces, replacedAircraft, replacedAt, aircraft }) {
  if (airframeChange) return airframeChange;
  return replaces ? { from: replacedAircraft, to: aircraft, at: replacedAt } : null;
}

export function passFacts(ticket, language, { gate = '', finish = null } = {}) {
  const text = labels[language] ?? labels.ru;
  const locale = labels[language] ? language : 'ru';
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });
  const { departsAt } = ticket;
  const cancelled = ticket.status === 'cancelled';
  const change = aircraftChange(ticket);
  const sign = (...mark) => signature(locale, ...mark);
  const clock = departsAt ? new Date(departsAt).toISOString().slice(11, 16) + ' UTC' : '';
  // A ticket without a planned time was bought at the gate, on the day of the flight.
  const day = departsAt || ticket.confirmedAt;
  const date = day
    ? calendar(locale, day, { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';
  return {
    text,
    cancelled:
      cancelled &&
      sign(
        text.cancelled,
        text.reasons[ticket.cancelReason] ?? text.reasons.flight,
        ticket.cancelledAt,
      ),
    replaced:
      change &&
      sign(text.replaced, change.from ? `${change.from} → ${change.to}` : change.to, change.at),
    released:
      Boolean(ticket.released) &&
      sign(
        text.released,
        ticket.callsign
          ? `${ticket.departure} · ${ticket.callsign}`
          : `${ticket.departure} → ${ticket.arrival}`,
        ticket.releasedAt,
        ticket.releasedBy,
      ),
    finished:
      Boolean(finish) &&
      !cancelled &&
      sign(
        text.finished,
        finish.hours ? `${ticket.departure} → ${ticket.arrival}` : text.noHours,
        finish.at,
      ),
    departure: ticket.departure,
    arrival: ticket.arrival,
    from: airportCity(ticket.departure, locale),
    to: airportCity(ticket.arrival, locale),
    // Known when the plan is filed; until then the plate shows the day of the flight.
    callsign: ticket.callsign || '—',
    plate: ticket.callsign || calendar(locale, day, { day: 'numeric', month: 'short' }),
    passenger: ticket.passenger,
    cabin: text[ticket.cabin] ?? ticket.cabin,
    seat: ticket.seat,
    gate: gate || '—',
    date: clock ? `${date}, ${clock}` : date,
    shortDate: clock
      ? `${calendar(locale, day, { day: 'numeric', month: 'short' })} ${clock}`
      : date,
    aircraft: ticket.aircraft,
    time: (ticket.estimated ? '≈ ' : '') + duration(ticket.filedMinutes, text),
    fare: ticket.skyclubPrice
      ? ticket.skyclubPrice.sm + ' SM'
      : money.format((ticket.totalCents ?? 0) / 100),
    number: ticket.reference.slice(0, 8).toUpperCase(),
  };
}

function caption(facts) {
  const { text } = facts;
  return [
    text.title,
    `${text.flight} ${facts.callsign}`,
    `${facts.departure} ${facts.from} → ${facts.arrival} ${facts.to}`,
    ...['passenger', 'cabin', 'seat', 'gate', 'date', 'aircraft', 'time'].map(
      (key) => `${text[key]}: ${facts[key]}`,
    ),
    `${text.ticket} ${facts.number}`,
    ...(facts.cancelled ? [] : [text.confirmed]),
    ...[facts.cancelled, facts.replaced, !facts.cancelled && facts.released, facts.finished]
      .filter(Boolean)
      .map(({ word, detail, by, at }) => [word, detail, by, at].filter(Boolean).join(', ')),
  ].join('. ');
}

function route(facts, box) {
  const { left, right, base, size, city, arc, plane } = box;
  const cityStyle = { color: colors.blue, font: MONO, size: 13, spacing: 2, width: city };
  return (
    write(left, base, facts.departure, { size, color: colors.ink, bold: true }) +
    write(right, base, facts.arrival, { size, color: colors.ink, bold: true, end: true }) +
    write(left + 1, base + 26, facts.from.toUpperCase(), cityStyle) +
    write(right, base + 26, facts.to.toUpperCase(), { ...cityStyle, end: true }) +
    `<path class="pass-arc" d="${arc}" fill="none" stroke="${colors.muted}" stroke-width="2" stroke-dasharray="4 7"/>` +
    `<g class="pass-fly" transform="translate(${plane})"><path class="pass-plane" d="${PLANE}" fill="${colors.blue}"/></g>`
  );
}

function field(x, y, label, value, width, accent, fact) {
  return (
    write(x, y, label, { color: colors.muted, spacing: 2, width }) +
    write(x, y + 22, value, { size: 16, color: accent ?? colors.ink, width, fact })
  );
}

function flightPlate(facts, x, y, width, id) {
  const { value, size } = fit(facts.plate, width - 16, 34, 16, 0.68);
  return (
    `<defs><linearGradient id="${id}foil" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${colors.blue}"/><stop offset=".5" stop-color="${colors.green}"/><stop offset="1" stop-color="${colors.ink}"/></linearGradient>` +
    `<clipPath id="${id}plate"><rect x="${x}" y="${y}" width="${width}" height="46" rx="4"/></clipPath></defs>` +
    `<g clip-path="url(#${id}plate)"><rect x="${x}" y="${y}" width="${width}" height="46" fill="${colors.blue}" fill-opacity=".08"/>${waves(x, y, width, 46)}</g>` +
    `<text x="${x + 8}" y="${y + 35}" font-family="${SERIF}" font-size="${size}" fill="url(#${id}foil)">${escape(value)}</text>`
  );
}

const stubField = (x, y, label, value, width, fact) =>
  write(x, y, label, { color: colors.muted, spacing: 2, width }) +
  write(x, y + 26, value, { size: 22, color: colors.ink, font: SERIF, width, fact });

// One stamp stands in the middle; the last two share the place (DA-FR-322).
function stamps(facts, one, left, right) {
  const { text } = facts;
  const mark = facts.callsign === '—' ? facts.arrival : facts.callsign;
  const print = ([x, y, turn], color, airport, word, order) =>
    stamp(x, y, turn, color, [airport, mark, word], order);
  const first = (place) => print(place, colors.red, facts.departure, text.confirmed, 0);
  const signed = (place, color, kind, order) =>
    signedStamp(...place, color, kind, facts[kind], order);
  const all = [(place, order) => print(place, colors.red, facts.departure, text.confirmed, order)];
  if (facts.replaced)
    all.push(
      (place, order) => `<g class="pass-swap">${signed(place, colors.blue, 'replaced', order)}</g>`,
    );
  if (facts.released && !facts.cancelled)
    all.push((place, order) => signed(place, colors.green, 'released', order));
  if (facts.finished) all.push((place, order) => signed(place, colors.ink, 'finished', order));
  if (all.length > 1) return all.at(-2)(left, 0) + all.at(-1)(right, 1);
  return first(one);
}

// The mark of a cancelled ticket lies over the whole pass, body and stub (DA-FR-195).
const voidStamp = (x, y, turn, { word, detail, by, at }) =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"><g class="pass-stamp pass-void" data-stamp="cancelled">` +
  `<rect x="-165" y="-62" width="330" height="124" rx="8" fill="${colors.paper}" fill-opacity=".93" stroke="${colors.red}" stroke-width="6"/>` +
  `<rect x="-156" y="-53" width="312" height="106" rx="4" fill="none" stroke="${colors.red}" stroke-width="1.5"/>` +
  write(0, -12, word, { size: 42, color: colors.red, middle: true, bold: true, width: 280 }) +
  write(0, 10, detail, { size: 15, color: colors.red, middle: true, bold: true, width: 290 }) +
  `<path d="M-140 22H140" stroke="${colors.red}" stroke-width="1"/>` +
  write(-140, 42, by, {
    ...{ size: 20, color: colors.red, font: SERIF, italic: true },
    ...{ width: 130, ink: 'name' },
  }) +
  write(140, 41, at, { size: 12, color: colors.red, end: true, width: 142, ink: 'time' }) +
  '</g></g>';

// Where the torn stub of a cancelled ticket lies: the shift and the turn about the last fibre.
export const TORN = {
  wide: { x: 7, y: 5, turn: 1.6, pivot: [672, 348] },
  tall: { x: 0, y: 10, turn: 1.4, pivot: [0, 512] },
};
export const tornAt = ({ x, y, turn, pivot }) =>
  `translate(${x} ${y}) rotate(${turn} ${pivot.join(' ')})`;

function wide(facts, id) {
  const { text } = facts;
  const rows = [
    [36, 'passenger', 204],
    [256, 'cabin', 112],
    [384, 'gate', 104, colors.blue],
    [504, 'seat', 130],
  ];
  const more = [
    [36, 'date', 204],
    [256, 'aircraft', 112],
    [384, 'time', 104],
    [504, 'fare', 130],
  ];
  return {
    width: 900,
    height: 348,
    body:
      `<rect width="672" height="348" fill="${colors.paper}"/><rect width="672" height="6" fill="${colors.blue}"/>` +
      arcTicket(36, 24, 158) +
      write(206, 44, text.title, {
        color: colors.muted,
        spacing: 3,
        width: 235,
      }) +
      write(636, 44, `${text.flight} ${facts.callsign}`, {
        size: 14,
        color: colors.blue,
        spacing: 2,
        end: true,
        width: 190,
      }) +
      route(facts, {
        left: 36,
        right: 636,
        base: 166,
        size: 66,
        city: 190,
        arc: 'M206 126 Q336 30 456 120',
        plane: '456 120) rotate(37',
      }) +
      stamps(facts, [336, 166, -8], [264, 166, -8], [408, 172, 6]) +
      `<path d="M36 218H636" stroke="${colors.line}"/>` +
      rows
        .map(([x, key, width, accent]) => field(x, 244, text[key], facts[key], width, accent, key))
        .join('') +
      more
        .map(([x, key, width]) => field(x, 298, text[key], facts[key], width, undefined, key))
        .join('') +
      `<path d="M671 6V348" stroke="${colors.muted}" stroke-dasharray="3 6"/>`,
    stub:
      `<rect x="672" width="228" height="348" fill="${colors.stub}"/><rect x="672" width="228" height="6" fill="${colors.blue}"/>` +
      write(694, 42, text.pass, {
        size: 16,
        color: colors.blue,
        font: SERIF,
        italic: true,
      }) +
      flightPlate(facts, 686, 54, 192, id) +
      stubField(694, 124, text.to, facts.arrival, 90) +
      stubField(800, 124, text.seat, facts.seat, 80, 'seat') +
      stubField(694, 180, text.gate, facts.gate, 90) +
      stubField(800, 180, text.cabin, facts.cabin, 80, 'cabin') +
      barcode(facts.number, 694, 226, 180, 58) +
      write(694, 306, `${text.ticket} ${facts.number}`, {
        color: colors.ink,
        width: 184,
      }) +
      write(694, 326, 'denis7kom.github.io', { size: 12, color: colors.muted }),
  };
}

function tall(facts, id) {
  const { text } = facts;
  // The name takes a whole line; the rest goes in two columns.
  const cell = (index) => [index % 2 ? 20 : 210, 206 + Math.ceil(index / 2) * 54];
  const keys = ['passenger', 'cabin', 'seat', 'gate', 'aircraft', 'date', 'time'];
  return {
    width: 380,
    height: 672,
    body:
      `<rect width="380" height="512" fill="${colors.paper}"/><rect width="380" height="6" fill="${colors.blue}"/>` +
      arcTicket(20, 10, 148) +
      write(20, 52, text.title, { color: colors.muted, spacing: 2, width: 190 }) +
      write(360, 38, `${text.flight} ${facts.callsign}`, {
        color: colors.blue,
        spacing: 1,
        end: true,
        width: 148,
      }) +
      route(facts, {
        left: 20,
        right: 360,
        base: 126,
        size: 50,
        city: 160,
        arc: 'M146 96 Q188 44 226 84',
        plane: '226 84) rotate(46',
      }) +
      `<path d="M20 176H360" stroke="${colors.line}"/>` +
      keys
        .map((key, index) => {
          const [x, y] = index ? cell(index) : [20, 206];
          return field(
            x,
            y,
            text[key],
            key === 'date' ? facts.shortDate : facts[key],
            index ? 150 : 340,
            key === 'gate' ? colors.blue : undefined,
            key,
          );
        })
        .join('') +
      stamps(facts, [190, 458, -8], [104, 456, -8], [270, 458, 6]) +
      `<path d="M0 511H380" stroke="${colors.muted}" stroke-dasharray="3 6"/>`,
    stub:
      `<rect y="512" width="380" height="160" fill="${colors.stub}"/>` +
      write(20, 540, text.pass, {
        size: 16,
        color: colors.blue,
        font: SERIF,
        italic: true,
      }) +
      flightPlate(facts, 12, 552, 168, id) +
      stubField(20, 624, text.to, facts.arrival, 80) +
      stubField(116, 624, text.seat, facts.seat, 60, 'seat') +
      barcode(facts.number, 200, 536, 162, 76) +
      write(200, 634, `${text.ticket} ${facts.number}`, { color: colors.ink, width: 162 }) +
      write(200, 654, 'denis7kom.github.io', { size: 12, color: colors.muted }),
  };
}

let count = 0;

export function passSvg(facts, { layout = 'wide', scale = 1, outline = false } = {}) {
  const id = 'pass' + ++count;
  const { width, height, body, stub } = (layout === 'tall' ? tall : wide)(facts, id);
  const clip = `clip-path="url(#${id}card)"`;
  const torn = facts.cancelled ? ` transform="${tornAt(TORN[layout])}"` : '';
  const mark = facts.cancelled
    ? voidStamp(...(layout === 'tall' ? [190, 290, -14] : [420, 196, -9]), facts.cancelled)
    : '';
  // The stub lies under the ticket, so it can come out from behind it.
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="pass-${layout}${facts.cancelled ? ' pass-cancelled' : ''}" viewBox="0 0 ${width} ${height}" width="${width * scale}" height="${height * scale}" role="img" aria-label="${escape(caption(facts))}">` +
    `<defs><clipPath id="${id}card"><rect width="${width}" height="${height}" rx="16"/></clipPath></defs>` +
    `<g ${facts.cancelled ? '' : clip}><g class="pass-stub"${torn}><g ${clip}>${stub}</g></g>` +
    `<g class="pass-body"><g ${clip}>${body}</g></g>${mark}</g>` +
    // Light paper on a white sheet needs an edge.
    (outline
      ? `<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" rx="16" fill="none" stroke="${colors.muted}" stroke-opacity=".5"/>`
      : '') +
    `</svg>`
  );
}

function svgElement(markup) {
  const parsed = new DOMParser().parseFromString(markup, 'image/svg+xml');
  return document.importNode(parsed.documentElement, true);
}

const picture = (name, width, height, body) =>
  svgElement(
    `<svg xmlns="http://www.w3.org/2000/svg" class="${name}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${body}</svg>`,
  );

// Parts of the pass for the ticket that is still being filled in (DA-FR-159).
export const formArc = () =>
  picture(
    'air-ticket-arc',
    272,
    110,
    `<path class="pass-arc" d="M4 98 Q134 2 254 92" fill="none" stroke="${colors.muted}" stroke-width="2" stroke-dasharray="4 7"/>` +
      `<g class="pass-fly" transform="translate(254 92) rotate(37)"><path class="pass-plane" d="${PLANE}" fill="${colors.blue}"/></g>`,
  );
export const formPlate = (callsign) =>
  picture(
    'air-ticket-plate',
    192,
    46,
    flightPlate({ plate: callsign }, 0, 0, 192, 'pass' + ++count),
  );
export const formBars = (value) =>
  picture('air-ticket-bars', 180, 52, barcode(value, 0, 0, 180, 52));

// Both layouts are in the page; the style sheet shows the one that fits.
export function passElement(facts) {
  const box = document.createElement('div');
  box.className = 'pass-card';
  for (const layout of ['wide', 'tall']) box.append(svgElement(passSvg(facts, { layout })));
  return box;
}

const A4 = [595.28, 841.89];
const MARGIN = 28.35;

// A one-page A4 file with the picture at the top of the sheet.
export function pdfWithPicture(jpeg, width, height) {
  const shown = A4[0] - 2 * MARGIN;
  const tallness = (shown * height) / width;
  const content = `q ${shown.toFixed(2)} 0 0 ${tallness.toFixed(2)} ${MARGIN} ${(A4[1] - MARGIN - tallness).toFixed(2)} cm /T Do Q`;
  const objects = [
    ['<</Type/Catalog/Pages 2 0 R>>'],
    ['<</Type/Pages/Kids[3 0 R]/Count 1>>'],
    [
      `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${A4.join(' ')}]/Resources<</XObject<</T 4 0 R>>>>/Contents 5 0 R>>`,
    ],
    [
      `<</Type/XObject/Subtype/Image/Width ${width}/Height ${height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>\nstream\n`,
      jpeg,
      '\nendstream',
    ],
    [`<</Length ${content.length}>>\nstream\n${content}\nendstream`],
  ];
  const encoder = new TextEncoder();
  const parts = [];
  let length = 0;
  const add = (part) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  };
  add('%PDF-1.4\n');
  const offsets = objects.map((chunks, index) => {
    const offset = length;
    add(`${index + 1} 0 obj\n`);
    chunks.forEach(add);
    add('\nendobj\n');
    return String(offset).padStart(10, '0') + ' 00000 n \n';
  });
  const table = length;
  const size = objects.length + 1;
  add(`xref\n0 ${size}\n0000000000 65535 f \n${offsets.join('')}`);
  add(`trailer\n<</Size ${size}/Root 1 0 R>>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

async function jpegOf(facts) {
  const image = new Image();
  image.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(passSvg(facts, { scale: 3, outline: true }));
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94));
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    width: canvas.width,
    height: canvas.height,
  };
}

// Saves the ticket as a file; nothing leaves the passenger's device.
export async function downloadPass(facts) {
  const { bytes, width, height } = await jpegOf(facts);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(pdfWithPicture(bytes, width, height));
  link.download = `Denis-Aviation-${facts.departure}-${facts.arrival}-${facts.seat}.pdf`.replace(
    /[^\w.-]+/g,
    '-',
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
