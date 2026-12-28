import { placeName } from './airframe-words.js';
import { airportCountry } from './icao-countries.js';

// Words and numbers of the vote, for «Полёты» and «Админка» (DA-FR-220, 221).
export const voteWords = {
  ru: {
    votes: (count) => `Голосов: ${count}`,
    until: (day) => `Голосование идёт до ${day} включительно.`,
    ended: 'Голосование завершено.',
    winner: 'Выбор пассажиров',
  },
  en: {
    votes: (count) => `Votes: ${count}`,
    until: (day) => `Voting is open until the end of ${day}.`,
    ended: 'Voting has ended.',
    winner: 'Passengers’ choice',
  },
  it: {
    votes: (count) => `Voti: ${count}`,
    until: (day) => `Si vota fino al ${day} compreso.`,
    ended: 'La votazione è terminata.',
    winner: 'Scelta dei passeggeri',
  },
};

// An airport without a city in our lists is named by its country.
function destination(airport, locale) {
  const place = placeName(airport, locale);
  const country = airportCountry(airport);
  if (place !== airport || !country) return place;
  return `${new Intl.DisplayNames([locale], { type: 'region' }).of(country)} (${airport})`;
}

export function voteRows({ options, closed }, locale) {
  const total = options.reduce((sum, { votes }) => sum + votes, 0);
  const most = Math.max(...options.map(({ votes }) => votes));
  return options.map(({ airport, votes }) => ({
    airport,
    votes,
    place: destination(airport, locale),
    percent: total ? Math.round((votes / total) * 100) : 0,
    winner: closed && votes > 0 && votes === most,
  }));
}

export function voteState({ options, endsAt, closed }, locale) {
  const words = voteWords[locale];
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const total = options.reduce((sum, { votes }) => sum + votes, 0);
  return `${words.votes(total)}. ${closed ? words.ended : words.until(day.format(endsAt))}`;
}
