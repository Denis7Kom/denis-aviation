const MINUTE = 60_000;
const WEATHER_MAX_AGE = 90 * MINUTE;

function observationTime(code, now) {
  const day = Number(code.slice(0, 2));
  const hour = Number(code.slice(2, 4));
  const minute = Number(code.slice(4, 6));
  if (day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const utc = new Date(now);
  // A report near the start of the month may belong to the previous month.
  for (const month of [utc.getUTCMonth(), utc.getUTCMonth() - 1]) {
    const time = Date.UTC(utc.getUTCFullYear(), month, day, hour, minute);
    if (new Date(time).getUTCDate() === day && time <= now + 5 * MINUTE) return time;
  }
  return null;
}

const KNOT = 0.514444;
const METRES_PER_SECOND = { KT: KNOT, MPS: 1, KMH: 1 / 3.6 };

function windOf(groups) {
  const parts = groups
    .map((group) => group.match(/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)$/))
    .find(Boolean);
  if (!parts) return null;
  const metres = (value) => Math.round(Number(value) * METRES_PER_SECOND[parts[4]]);
  return {
    // Where the wind comes from, in degrees; null for a variable wind.
    from: parts[1] === 'VRB' ? null : Number(parts[1]) % 360,
    speed: metres(parts[2]),
    gust: parts[3] ? metres(parts[3]) : null,
  };
}

// Metres; 10000 stands for ten kilometres and more.
function visibilityOf(groups) {
  if (groups.includes('CAVOK')) return 10_000;
  const metric = groups.find((group) => /^\d{4}(?:NDV)?$/.test(group));
  if (metric) return metric.startsWith('9999') ? 10_000 : Number(metric.slice(0, 4));
  const index = groups.findIndex((group) => /^[PM]?\d+(?:\/\d+)?SM$/.test(group));
  if (index < 0) return null;
  const [top, bottom = 1] = groups[index].replace(/[PMS]/g, '').split('/').map(Number);
  const whole = bottom > 1 && /^\d$/.test(groups[index - 1]) ? Number(groups[index - 1]) : 0;
  return Math.min(10_000, Math.round((whole + top / bottom) * 1609.344));
}

// Height of the lowest cloud over the airport, in metres.
function cloudBaseOf(groups) {
  const heights = groups
    .map((group) => group.match(/^(?:FEW|SCT|BKN|OVC|VV)(\d{3})/))
    .filter(Boolean)
    .map((parts) => Number(parts[1]) * 30.48);
  return heights.length ? Math.round(Math.min(...heights)) : null;
}

function pressureOf(groups) {
  const parts = groups.map((group) => group.match(/^([QA])(\d{4})$/)).find(Boolean);
  if (!parts) return null;
  return parts[1] === 'Q' ? Number(parts[2]) : Math.round((Number(parts[2]) / 100) * 33.8639);
}

export function decodeMetar(raw, expectedAirport, now) {
  if (typeof raw !== 'string') return { status: 'unavailable' };
  const cleaned = raw
    .toUpperCase()
    .trim()
    .split(/\s+(?:RMK|TEMPO|BECMG|NOSIG)\b/, 1)[0];
  // VATSIM names the airport beside the report, not always inside it.
  const prefix = cleaned.match(/^(?:(?:METAR|SPECI|COR)\s+)*(?:([A-Z]{4})\s+)?(\d{6})Z(?:\s+|$)/);
  if (!prefix || (prefix[1] && prefix[1] !== expectedAirport) || /\bNIL\b/.test(cleaned))
    return { status: 'unavailable' };
  const time = observationTime(prefix[2], now);
  if (time === null) return { status: 'unavailable' };
  if (now - time > WEATHER_MAX_AGE) return { status: 'stale', time };

  const groups = cleaned.slice(prefix[0].length).split(/\s+/);
  const has = (regexp) => groups.some((group) => regexp.test(group));
  const temperatureGroup = groups.find((group) =>
    /^(?:M?\d{2}|\/\/)\/(?:M?\d{2}|\/\/)?$/.test(group),
  );
  const rawTemperature = temperatureGroup?.match(/^(M?\d{2})\//)?.[1];
  const temperature = rawTemperature ? Number(rawTemperature.replace(/^M/, '-')) : null;
  const precipitation = groups.filter((group) =>
    /^[+-]?(?:MI|PR|BC|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP)+$/.test(group),
  );
  const precipitationKind = precipitation.some((group) => /SN|SG|IC|PL/.test(group))
    ? 'snow'
    : precipitation.some((group) => /GR|GS/.test(group))
      ? 'hail'
      : precipitation.some((group) => /RA|DZ/.test(group))
        ? 'rain'
        : precipitation.length
          ? 'precipitation'
          : null;
  let condition = null;
  if (has(/^(?:[+-]?TS[A-Z]*|VCTS)$/)) condition = 'storm';
  else if (precipitationKind) condition = precipitationKind;
  else if (has(/^(?:MI|BC|PR|BL|FZ)?(?:FG|BR)$/)) condition = 'fog';
  else if (has(/^(?:BKN|OVC|VV)\d{3}/)) condition = 'cloudy';
  else if (has(/^(?:FEW|SCT)\d{3}/)) condition = 'partlyCloudy';
  else if (has(/^(?:CAVOK|CLR|SKC|NSC|NCD)$/)) condition = 'clear';

  return {
    status: 'current',
    time,
    temperature,
    condition,
    precipitation: precipitationKind,
    wind: windOf(groups),
    visibility: visibilityOf(groups),
    cloudBase: cloudBaseOf(groups),
    pressure: pressureOf(groups),
  };
}
