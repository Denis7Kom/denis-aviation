// Controllers and ATIS of one airport from the VATSIM feed (DA-FR-171).
const POSITIONS = ['DEL', 'GND', 'TWR', 'DEP', 'APP'];
const FACILITIES = { DEL: 2, GND: 3, TWR: 4, DEP: 5, APP: 5 };
const ATIS_LIMIT = 1500;

// The network lets local callsigns drop the country letters: JFK_TWR for KJFK, SY_TWR for YSSY.
function prefixes(airport) {
  if (/^[KC]/.test(airport)) return [airport, airport.slice(1)];
  if (airport.startsWith('Y')) return [airport, airport.slice(2)];
  return [airport];
}

function ofAirport(entry, names) {
  return typeof entry?.callsign === 'string' && names.includes(entry.callsign.split('_')[0]);
}

// 199.998 is the frequency of a station that does not serve anybody.
function serves(frequency) {
  return /^1[1-3]\d\.\d{3}$/.test(frequency ?? '');
}

export function airportControllers(feed, airport) {
  if (!airport || !Array.isArray(feed?.controllers)) return [];
  const names = prefixes(airport);
  const found = feed.controllers
    .filter((entry) => ofAirport(entry, names) && serves(entry.frequency))
    .map(({ callsign, frequency, facility }) => ({
      position: callsign.split('_').at(-1),
      frequency,
      facility,
    }))
    .filter(({ position, facility }) => FACILITIES[position] === facility)
    .map(({ position, frequency }) => ({ position, frequency }));
  return found
    .filter(
      (one, index) =>
        found.findIndex(
          (other) => other.position === one.position && other.frequency === one.frequency,
        ) === index,
    )
    .sort(
      (a, b) =>
        POSITIONS.indexOf(a.position) - POSITIONS.indexOf(b.position) ||
        a.frequency.localeCompare(b.frequency),
    );
}

// Large airports have two broadcasts: _D_ for departures and _A_ for arrivals.
export function airportAtis(feed, airport, arriving) {
  if (!airport || !Array.isArray(feed?.atis)) return null;
  const names = prefixes(airport);
  const rank = ({ callsign }) => {
    const middle = callsign.split('_').slice(1, -1).join('_');
    return middle === (arriving ? 'A' : 'D') ? 0 : middle ? 2 : 1;
  };
  const [entry] = feed.atis
    .filter(
      (one) =>
        ofAirport(one, names) &&
        serves(one.frequency) &&
        Array.isArray(one.text_atis) &&
        one.text_atis.some((line) => typeof line === 'string' && line.trim()),
    )
    .sort((a, b) => rank(a) - rank(b));
  if (!entry) return null;
  return {
    code: /^[A-Z]$/.test(entry.atis_code ?? '') ? entry.atis_code : '',
    frequency: entry.frequency,
    text: entry.text_atis
      .filter((line) => typeof line === 'string')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, ATIS_LIMIT),
  };
}
