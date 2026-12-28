// The last flight plan of a pilot in SimBrief, read by the Pilot ID without a key (DA-FR-206).
const FETCHER = 'https://www.simbrief.com/api/xml.fetcher.php';
const TIMEOUT_MS = 10_000;
const MAX_MINUTES = 1_440;

// `user`: SimBrief does not know the pilot; `down`: no answer; `unreadable`: not a flight plan.
export class SimbriefError extends Error {}

// A plan is up to a megabyte, and a free Worker has 10 ms of processor time per run. Only the
// needed sections are parsed. A quote inside a text is escaped, so a name in a text never matches.
export function section(text, name) {
  const start = new RegExp(`"${name}"\\s*:\\s*(?=[{[])`).exec(text);
  if (!start) return null;
  const from = start.index + start[0].length;
  let depth = 0;
  for (let at = from; at < text.length; at++) {
    const char = text[at];
    if (char === '"') {
      do at = text.indexOf('"', at + 1);
      while (at > 0 && escaped(text, at));
      if (at < 0) return null;
    } else if (char === '{' || char === '[') depth++;
    else if ((char === '}' || char === ']') && --depth === 0)
      return JSON.parse(text.slice(from, at + 1));
  }
  return null;
}

function escaped(text, at) {
  let slashes = 0;
  while (text[at - 1 - slashes] === '\\') slashes++;
  return slashes % 2 === 1;
}

// An empty value of SimBrief is an empty object.
const word = (value, pattern) =>
  typeof value === 'string' && pattern.test(value.trim()) ? value.trim() : '';
const amount = (value) => {
  const number = typeof value === 'string' && value.trim() ? Number(value) : NaN;
  return Number.isFinite(number) && number >= 0 ? number : null;
};
const seconds = (value) => (amount(value) ? amount(value) * 1000 : null);
const AIRPORT = /^[A-Z0-9]{4}$/;

function documentLink(files) {
  const name = word(files?.pdf?.link, /^[\w.-]+\.pdf$/i);
  if (!name || typeof files.directory !== 'string' || !URL.canParse(name, files.directory))
    return '';
  const url = new URL(name, files.directory);
  return url.protocol === 'https:' && url.hostname === 'www.simbrief.com' ? url.href : '';
}

export function readPlan(text) {
  const [params, general, origin, destination, alternate, times, fuel, weights, aircraft] = [
    ...['params', 'general', 'origin', 'destination', 'alternate', 'times', 'fuel', 'weights'],
    'aircraft',
  ].map((name) => section(text, name) ?? {});
  const departsAt = seconds(times.sched_out);
  const block =
    amount(times.sched_block) || amount(times.est_block) || amount(times.sched_time_enroute) || 0;
  const plan = {
    generatedAt: seconds(params.time_generated),
    units: params.units === 'lbs' ? 'lbs' : 'kgs',
    departure: word(origin.icao_code, AIRPORT),
    arrival: word(destination.icao_code, AIRPORT),
    alternate: word([alternate].flat()[0]?.icao_code, AIRPORT),
    aircraft: word(aircraft.icaocode ?? aircraft.icao_code, /^[A-Z0-9]{2,8}$/),
    registration: word(aircraft.reg, /^[A-Z0-9-]{2,11}$/i).toUpperCase(),
    route: word(general.route, /^[\w /.+-]{1,2000}$/),
    altitude: amount(general.initial_altitude),
    costIndex: amount(general.costindex),
    distance: amount(general.route_distance),
    departsAt,
    blockMinutes: Math.round(block / 60),
    passengers: amount(weights.pax_count),
    fuel: { ramp: amount(fuel.plan_ramp), burn: amount(fuel.enroute_burn) },
    weights: {
      zfw: [amount(weights.est_zfw), amount(weights.max_zfw)],
      tow: [amount(weights.est_tow), amount(weights.max_tow)],
      ldw: [amount(weights.est_ldw), amount(weights.max_ldw)],
    },
    pdf: documentLink(section(text, 'files')),
  };
  const { departure, arrival, generatedAt, blockMinutes } = plan;
  const timed = blockMinutes >= 1 && blockMinutes <= MAX_MINUTES;
  if (!departure || !arrival || !generatedAt || !timed) throw new SimbriefError('unreadable');
  return plan;
}

export async function lastPlan(pilot) {
  const query = new URLSearchParams({ [/^\d+$/.test(pilot) ? 'userid' : 'username']: pilot });
  let response;
  let text;
  try {
    response = await fetch(`${FETCHER}?${query}&json=1`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    text = await response.text();
  } catch {
    throw new SimbriefError('down');
  }
  // SimBrief answers 400 for a pilot that it does not know or that has no plan yet.
  if (response.status === 400) throw new SimbriefError('user');
  if (!response.ok) throw new SimbriefError('down');
  try {
    return readPlan(text);
  } catch {
    throw new SimbriefError('unreadable');
  }
}
