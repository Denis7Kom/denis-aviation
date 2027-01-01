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

// Allocate whole display percentages by largest remainder. Equal remainders keep the original
// option order; this is presentation only, never a tie-breaking rule for actual votes.
function votePercentages(options) {
  const counts = options.map(({ votes }) => votes);
  if (!counts.every((votes) => Number.isSafeInteger(votes) && votes >= 0))
    return counts.map(() => 0);
  const weights = counts.map((votes) => BigInt(votes) * 100n);
  const total = counts.reduce((sum, votes) => sum + BigInt(votes), 0n);
  if (total === 0n) return counts.map(() => 0);

  const percent = weights.map((weight) => Number(weight / total));
  const order = weights
    .map((weight, index) => ({ index, remainder: weight % total }))
    .sort((a, b) =>
      a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1,
    );
  const remaining = 100 - percent.reduce((sum, value) => sum + value, 0);
  for (const { index } of order.slice(0, remaining)) percent[index]++;
  return percent;
}

export function voteRows({ options, closed }, locale) {
  const percent = votePercentages(options);
  const most = Math.max(...options.map(({ votes }) => votes));
  return options.map(({ airport, votes }, index) => ({
    airport,
    votes,
    place: destination(airport, locale),
    percent: percent[index],
    winner: closed && votes > 0 && votes === most,
  }));
}

export function voteState({ options, endsAt, closed }, locale) {
  const words = voteWords[locale];
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const total = options.reduce((sum, { votes }) => sum + votes, 0);
  return `${words.votes(total)}. ${closed ? words.ended : words.until(day.format(endsAt))}`;
}
