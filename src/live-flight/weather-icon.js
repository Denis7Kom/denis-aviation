// The sign of the sky beside each closed weather line (DA-FR-161). The words stay the source of meaning.
const sun =
  '<circle cx="12" cy="12" r="4.5" class="wx-sun"/><path class="wx-sun-rays" d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>';
const cloud = (y = 0) =>
  `<path class="wx-cloud" transform="translate(0 ${y})" d="M7 18a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17.2 9 4.5 4.5 0 0 1 17 18z"/>`;
const signs = {
  clear: sun,
  partlyCloudy: `<g transform="translate(-3 -4) scale(.8)">${sun}</g>${cloud(2)}`,
  cloudy: cloud(),
  fog: `${cloud(-4)}<path class="wx-mist" d="M4 17h16M6 21h12"/>`,
  rain: `${cloud(-3)}<path class="wx-rain" d="m8 17-1.5 4M13 17l-1.5 4M18 17l-1.5 4"/>`,
  snow: `${cloud(-3)}<path class="wx-snow" d="M8 18h.01M12 21h.01M16 18h.01"/>`,
  hail: `${cloud(-3)}<path class="wx-snow" d="M8 19h.01M12 17.5h.01M16 19h.01M10 22h.01M14 22h.01"/>`,
  storm: `${cloud(-3)}<path class="wx-bolt" d="m13 14-3 5h3l-1.5 4 4.5-6h-3l1.5-3z"/>`,
  precipitation: `${cloud(-3)}<path class="wx-rain" d="M8 18v2M12 19v2M16 18v2"/>`,
};

export function weatherIcon(condition) {
  return signs[condition]
    ? `<svg class="weather-icon" data-sky="${condition}" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${signs[condition]}</svg>`
    : '';
}
