// A decoded report in words that need no knowledge of METAR (DA-FR-106).
const words = {
  ru: {
    title: 'Погода',
    sky: 'Небо',
    temperature: 'Температура',
    wind: 'Ветер',
    visibility: 'Видимость',
    cloudBase: 'Облака начинаются на высоте',
    pressure: 'Давление',
    observed: 'Обновлено',
    condition: {
      clear: 'Ясно',
      partlyCloudy: 'Переменная облачность',
      cloudy: 'Облачно',
      fog: 'Туман',
      rain: 'Дождь',
      snow: 'Снег',
      hail: 'Град',
      storm: 'Гроза',
      precipitation: 'Осадки',
    },
    calm: 'Штиль',
    variable: 'направление меняется',
    gust: 'порывы до',
    from: [
      'северный',
      'северо-восточный',
      'восточный',
      'юго-восточный',
      'южный',
      'юго-западный',
      'западный',
      'северо-западный',
    ],
    speed: 'м/с',
    metres: 'м',
    kilometres: 'км',
    far: 'Больше 10 км',
    pressureUnit: 'мм рт. ст.',
  },
  en: {
    title: 'Weather',
    sky: 'Sky',
    temperature: 'Temperature',
    wind: 'Wind',
    visibility: 'Visibility',
    cloudBase: 'Clouds start at',
    pressure: 'Pressure',
    observed: 'Updated',
    condition: {
      clear: 'Clear',
      partlyCloudy: 'Partly cloudy',
      cloudy: 'Cloudy',
      fog: 'Fog',
      rain: 'Rain',
      snow: 'Snow',
      hail: 'Hail',
      storm: 'Thunderstorm',
      precipitation: 'Precipitation',
    },
    calm: 'Calm',
    variable: 'changing direction',
    gust: 'gusts up to',
    from: [
      'from the north',
      'from the north-east',
      'from the east',
      'from the south-east',
      'from the south',
      'from the south-west',
      'from the west',
      'from the north-west',
    ],
    speed: 'm/s',
    metres: 'm',
    kilometres: 'km',
    far: 'More than 10 km',
    pressureUnit: 'hPa',
  },
  it: {
    title: 'Meteo',
    sky: 'Cielo',
    temperature: 'Temperatura',
    wind: 'Vento',
    visibility: 'Visibilità',
    cloudBase: 'Le nuvole iniziano a',
    pressure: 'Pressione',
    observed: 'Aggiornato',
    condition: {
      clear: 'Sereno',
      partlyCloudy: 'Parzialmente nuvoloso',
      cloudy: 'Nuvoloso',
      fog: 'Nebbia',
      rain: 'Pioggia',
      snow: 'Neve',
      hail: 'Grandine',
      storm: 'Temporale',
      precipitation: 'Precipitazioni',
    },
    calm: 'Calmo',
    variable: 'direzione variabile',
    gust: 'raffiche fino a',
    from: [
      'da nord',
      'da nord-est',
      'da est',
      'da sud-est',
      'da sud',
      'da sud-ovest',
      'da ovest',
      'da nord-ovest',
    ],
    speed: 'm/s',
    metres: 'm',
    kilometres: 'km',
    far: 'Più di 10 km',
    pressureUnit: 'hPa',
  },
};
const MERCURY = 0.750062;

function degrees(value) {
  return (value < 0 ? '−' + -value : value) + ' °C';
}

function wind({ from, speed, gust }, text) {
  if (speed === 0 && !gust) return text.calm;
  const side = from === null ? text.variable : text.from[Math.round(from / 45) % 8];
  const gusts = gust ? `, ${text.gust} ${gust} ${text.speed}` : '';
  return `${speed} ${text.speed}, ${side}${gusts}`;
}

function distance(metres, text, format) {
  if (metres >= 10_000) return text.far;
  return metres >= 1000
    ? `${format.format(metres / 1000)} ${text.kilometres}`
    : `${metres} ${text.metres}`;
}

// The closed line and the rows of the opened entry, or null without a fresh report.
export function weatherWords(weather, locale) {
  if (weather?.status !== 'current') return null;
  const text = words[locale] ?? words.ru;
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const temperature = weather.temperature === null ? '' : degrees(weather.temperature);
  const sky = [weather.condition, weather.precipitation]
    .filter((id, index, all) => id && all.indexOf(id) === index)
    .map((id, index) => (index ? text.condition[id].toLowerCase() : text.condition[id]))
    .join(', ');
  const pressure =
    weather.pressure === null
      ? ''
      : Math.round(weather.pressure * (locale === 'ru' ? MERCURY : 1)) + ' ' + text.pressureUnit;
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: 'UTC' });
  const rows = [
    [text.sky, sky],
    [text.temperature, temperature],
    [text.wind, weather.wind ? wind(weather.wind, text) : ''],
    [
      text.visibility,
      weather.visibility === null ? '' : distance(weather.visibility, text, format),
    ],
    [
      text.cloudBase,
      weather.cloudBase === null
        ? ''
        : new Intl.NumberFormat(locale).format(
            Math.max(30, Math.round(weather.cloudBase / 10) * 10),
          ) +
          ' ' +
          text.metres,
    ],
    [text.pressure, pressure],
    [text.observed, time.format(weather.time) + ' UTC'],
  ].filter(([, value]) => value);
  const icon = weather.condition ?? weather.precipitation;
  return { icon, title: text.title, brief: [sky, temperature].filter(Boolean).join(', '), rows };
}
