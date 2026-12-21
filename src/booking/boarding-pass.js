import { airportCity } from '../live-flight/city.js';

// The ticket drawn as the owner's boarding pass (DA-FR-146). One builder gives the wide pass,
// the phone pass and the light one for the PDF file, so the three never disagree.
const labels = {
  ru: {
    title: 'ПОСАДОЧНЫЙ ТАЛОН',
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
    arrived: 'ПРИБЫЛ',
    economy: 'Эконом',
    comfort: 'Комфорт',
    business: 'Бизнес',
    first: 'Первый',
    hour: 'ч',
    minute: 'мин',
  },
  en: {
    title: 'BOARDING PASS',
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
    arrived: 'ARRIVED',
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'First',
    hour: 'h',
    minute: 'min',
  },
  it: {
    title: 'CARTA D’IMBARCO',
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
    arrived: 'ARRIVATO',
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'Prima',
    hour: 'h',
    minute: 'min',
  },
};
const themes = {
  dark: {
    paper: '#0E0B0C',
    ink: '#F4ECE2',
    muted: '#A99D93',
    red: '#E5203A',
    teal: '#2FE6D6',
    clay: '#E07A50',
    line: '#2A2224',
    stub: '#ECE6DC',
  },
  light: {
    paper: '#FBF7F1',
    ink: '#1B1416',
    muted: '#5E534C',
    red: '#C8102E',
    teal: '#0A6F69',
    clay: '#A84A26',
    line: '#E2D6C6',
    stub: '#EFE3D3',
  },
};
const stubInk = { ink: '#1B1416', muted: '#5E534C', clay: '#A84A26' };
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

function barcode(value, x, y, width, height) {
  const { bars, length } = code128(value);
  const unit = width / length;
  const path = bars
    .map(
      ([at, size]) =>
        `M${(x + at * unit).toFixed(2)} ${y}h${(size * unit).toFixed(2)}v${height}h-${(size * unit).toFixed(2)}z`,
    )
    .join('');
  return `<path d="${path}" fill="${stubInk.ink}" shape-rendering="crispEdges"/>`;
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
    result += `<path d="${path}" fill="none" stroke="#A84A26" stroke-width=".6" stroke-opacity=".24"/>`;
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

function duration(minutes, text) {
  if (!Number.isInteger(minutes)) return '—';
  const hours = Math.floor(minutes / 60);
  return (hours ? `${hours} ${text.hour} ` : '') + `${minutes % 60} ${text.minute}`;
}

export function passFacts(ticket, language, { gate = '', arrived = false } = {}) {
  const text = labels[language] ?? labels.ru;
  const locale = labels[language] ? language : 'ru';
  const money = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });
  return {
    text,
    arrived,
    departure: ticket.departure,
    arrival: ticket.arrival,
    from: airportCity(ticket.departure, locale),
    to: airportCity(ticket.arrival, locale),
    callsign: ticket.callsign,
    passenger: ticket.passenger,
    cabin: text[ticket.cabin] ?? ticket.cabin,
    seat: ticket.seat,
    gate: gate || '—',
    // Registration is open only at the gate before departure, so this is the day of the flight.
    date: ticket.confirmedAt
      ? new Intl.DateTimeFormat(locale, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
          .format(ticket.confirmedAt)
          .replace(/\s*г\.$/, '')
      : '—',
    aircraft: ticket.aircraft,
    time: duration(ticket.filedMinutes, text),
    fare: money.format((ticket.totalCents ?? 0) / 100),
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
    facts.arrived ? text.arrived : text.confirmed,
  ].join('. ');
}

function route(facts, colors, box) {
  const { left, right, base, size, city, arc, plane } = box;
  return (
    write(left, base, facts.departure, { size, color: colors.ink, bold: true }) +
    write(right, base, facts.arrival, { size, color: colors.ink, bold: true, end: true }) +
    write(left + 1, base + 26, facts.from.toUpperCase(), {
      color: colors.teal,
      spacing: 2,
      width: city,
    }) +
    write(right, base + 26, facts.to, {
      size: 16,
      color: colors.clay,
      font: SERIF,
      italic: true,
      end: true,
      width: city,
    }) +
    `<path d="${arc}" fill="none" stroke="${colors.muted}" stroke-width="2" stroke-dasharray="4 7"/>` +
    `<g transform="translate(${plane})"><path class="pass-plane" d="${PLANE}" fill="${colors.red}"/></g>`
  );
}

function field(x, y, label, value, width, colors, accent) {
  return (
    write(x, y, label, { color: colors.muted, spacing: 2, width }) +
    write(x, y + 22, value, { size: 16, color: accent ?? colors.ink, width })
  );
}

function flightPlate(facts, x, y, width, id) {
  const { value, size } = fit(facts.callsign, width - 16, 34, 16, 0.68);
  return (
    `<defs><linearGradient id="${id}foil" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#8A6A00"/><stop offset=".5" stop-color="#0E7C74"/><stop offset="1" stop-color="#1B1416"/></linearGradient>` +
    `<clipPath id="${id}plate"><rect x="${x}" y="${y}" width="${width}" height="46" rx="4"/></clipPath></defs>` +
    `<g clip-path="url(#${id}plate)"><rect x="${x}" y="${y}" width="${width}" height="46" fill="#A84A26" fill-opacity=".08"/>${waves(x, y, width, 46)}</g>` +
    `<text x="${x + 8}" y="${y + 35}" font-family="${SERIF}" font-size="${size}" fill="url(#${id}foil)">${escape(value)}</text>`
  );
}

const stubField = (x, y, label, value, width) =>
  write(x, y, label, { color: stubInk.muted, spacing: 2, width }) +
  write(x, y + 26, value, { size: 22, color: stubInk.ink, font: SERIF, width });

function wide(facts, colors, id) {
  const { text } = facts;
  const rows = [
    [36, 'passenger', 204],
    [256, 'cabin', 112],
    [384, 'gate', 104, colors.teal],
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
      `<rect width="900" height="348" fill="${colors.paper}"/><rect width="672" height="6" fill="${colors.red}"/>` +
      write(36, 44, `${text.title} · DENIS AVIATION`, {
        color: colors.muted,
        spacing: 3,
        width: 400,
      }) +
      write(636, 44, `${text.flight} ${facts.callsign}`, {
        size: 14,
        color: colors.teal,
        spacing: 2,
        end: true,
        width: 190,
      }) +
      route(facts, colors, {
        left: 36,
        right: 636,
        base: 166,
        size: 66,
        city: 190,
        arc: 'M206 126 Q336 30 456 120',
        plane: '456 120) rotate(37',
      }) +
      (facts.arrived
        ? stamp(276, 168, -8, colors.red, [facts.departure, facts.callsign, text.confirmed], 0) +
          stamp(398, 172, 6, colors.teal, [facts.arrival, facts.callsign, text.arrived], 1)
        : stamp(336, 166, -8, colors.red, [facts.departure, facts.callsign, text.confirmed], 0)) +
      `<path d="M36 218H636" stroke="${colors.line}"/>` +
      rows
        .map(([x, key, width, accent]) =>
          field(x, 244, text[key], facts[key], width, colors, accent),
        )
        .join('') +
      more.map(([x, key, width]) => field(x, 298, text[key], facts[key], width, colors)).join('') +
      `<path d="M668 0V348" stroke="${colors.muted}" stroke-dasharray="3 6"/>` +
      `<rect x="672" width="228" height="348" fill="${colors.stub}"/><rect x="672" width="228" height="6" fill="${stubInk.clay}"/>` +
      write(694, 42, 'Carta d’imbarco', {
        size: 16,
        color: stubInk.clay,
        font: SERIF,
        italic: true,
      }) +
      flightPlate(facts, 686, 54, 192, id) +
      stubField(694, 124, text.to, facts.arrival, 90) +
      stubField(800, 124, text.seat, facts.seat, 80) +
      stubField(694, 180, text.gate, facts.gate, 90) +
      stubField(800, 180, text.cabin, facts.cabin, 80) +
      barcode(facts.number, 694, 226, 180, 58) +
      write(694, 306, `${text.ticket} ${facts.number}`, {
        color: stubInk.ink,
        width: 184,
      }) +
      write(694, 326, 'denis7kom.github.io', { size: 12, color: stubInk.muted }),
  };
}

function tall(facts, colors, id) {
  const { text } = facts;
  // The name takes a whole line; the rest goes in two columns.
  const cell = (index) => [index % 2 ? 20 : 210, 206 + Math.ceil(index / 2) * 54];
  const keys = ['passenger', 'cabin', 'seat', 'gate', 'aircraft', 'date', 'time'];
  return {
    width: 380,
    height: 672,
    body:
      `<rect width="380" height="672" fill="${colors.paper}"/><rect width="380" height="6" fill="${colors.red}"/>` +
      write(20, 38, text.title, { color: colors.muted, spacing: 2, width: 190 }) +
      write(360, 38, `${text.flight} ${facts.callsign}`, {
        color: colors.teal,
        spacing: 1,
        end: true,
        width: 148,
      }) +
      route(facts, colors, {
        left: 20,
        right: 360,
        base: 126,
        size: 50,
        city: 160,
        arc: 'M146 96 Q194 44 236 88',
        plane: '236 88) rotate(46',
      }) +
      `<path d="M20 176H360" stroke="${colors.line}"/>` +
      keys
        .map((key, index) => {
          const [x, y] = index ? cell(index) : [20, 206];
          return field(
            x,
            y,
            text[key],
            facts[key],
            index ? 150 : 340,
            colors,
            key === 'gate' ? colors.teal : undefined,
          );
        })
        .join('') +
      (facts.arrived
        ? stamp(104, 458, -8, colors.red, [facts.departure, facts.callsign, text.confirmed], 0) +
          stamp(268, 460, 6, colors.teal, [facts.arrival, facts.callsign, text.arrived], 1)
        : stamp(190, 458, -8, colors.red, [facts.departure, facts.callsign, text.confirmed], 0)) +
      `<path d="M0 508H380" stroke="${colors.muted}" stroke-dasharray="3 6"/>` +
      `<rect y="512" width="380" height="160" fill="${colors.stub}"/>` +
      write(20, 540, 'Carta d’imbarco', {
        size: 16,
        color: stubInk.clay,
        font: SERIF,
        italic: true,
      }) +
      flightPlate(facts, 12, 552, 168, id) +
      stubField(20, 624, text.to, facts.arrival, 80) +
      stubField(116, 624, text.seat, facts.seat, 60) +
      barcode(facts.number, 200, 536, 162, 76) +
      write(200, 634, `${text.ticket} ${facts.number}`, { color: stubInk.ink, width: 162 }) +
      write(200, 654, 'denis7kom.github.io', { size: 12, color: stubInk.muted }),
  };
}

let count = 0;

export function passSvg(facts, { layout = 'wide', theme = 'dark', scale = 1 } = {}) {
  const id = 'pass' + ++count;
  const { width, height, body } = (layout === 'tall' ? tall : wide)(facts, themes[theme], id);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="pass-${layout}" viewBox="0 0 ${width} ${height}" width="${width * scale}" height="${height * scale}" role="img" aria-label="${escape(caption(facts))}">` +
    `<defs><clipPath id="${id}card"><rect width="${width}" height="${height}" rx="16"/></clipPath></defs>` +
    `<g clip-path="url(#${id}card)">${body}</g></svg>`
  );
}

// Both layouts are in the page; the style sheet shows the one that fits.
export function passElement(facts) {
  const box = document.createElement('div');
  box.className = 'pass-card';
  for (const layout of ['wide', 'tall']) {
    const parsed = new DOMParser().parseFromString(passSvg(facts, { layout }), 'image/svg+xml');
    box.append(document.importNode(parsed.documentElement, true));
  }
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
    encodeURIComponent(passSvg(facts, { theme: 'light', scale: 3 }));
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
  link.download = `Denis-Aviation-${facts.callsign}-${facts.seat}.pdf`.replace(/[^\w.-]+/g, '-');
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
