import { normalize } from '../data/airport-labels.js';
import type { Entry, Kind } from './entries.ts';

const LATIN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`";
const RUSSIAN = 'йцукенгшщзхъфывапролджэячсмитьбюё';
const SHOWN: Record<Kind, number> = { page: 6, flight: 5, airport: 6, aircraft: 6, setting: 4 };

// The same keys in the other keyboard layout: «rt,k» is «кебл».
export function otherLayout(text: string): string {
  const [from, to] = /[а-яё]/i.test(text) ? [RUSSIAN, LATIN] : [LATIN, RUSSIAN];
  return [...text.toLowerCase()].map((sign) => to[from.indexOf(sign)] ?? sign).join('');
}

// Among equal results a place goes before the flights to it.
const ORDER: Kind[] = ['page', 'airport', 'aircraft', 'flight', 'setting'];

// 3 the title starts so, 2 a word of the title or a code, 1 another word, 0 nothing.
function weight(entry: Entry, needles: string[]): number {
  const title = normalize(entry.title);
  const words = entry.words.flatMap((text) => normalize(text).split(' '));
  if (!needles.every((needle) => words.some((word) => word.startsWith(needle)))) return 0;
  if (title.startsWith(needles.join(' '))) return 3;
  const strong = [...title.split(' '), ...normalize(entry.note).split(' ')];
  return needles.every((needle) => strong.some((word) => word.startsWith(needle))) ? 2 : 1;
}

function match(entries: Entry[], query: string): Entry[] {
  const needles = normalize(query).split(' ').filter(Boolean);
  if (!needles.length) return [];
  const found = entries
    .map((entry) => ({ entry, value: weight(entry, needles) }))
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value || ORDER.indexOf(a.entry.kind) - ORDER.indexOf(b.entry.kind));
  // Kinds stay together; the kind of the best result goes first.
  const kinds = [...new Set(found.map(({ entry }) => entry.kind))];
  return kinds.flatMap((kind) =>
    found
      .map(({ entry }) => entry)
      .filter((entry) => entry.kind === kind)
      .slice(0, SHOWN[kind]),
  );
}

// Without a query the window offers the main pages and the settings (DA-FR-232, 233).
export function search(entries: Entry[], query: string): Entry[] {
  if (!query.trim())
    return entries.filter(({ kind, note }) => kind === 'setting' || (kind === 'page' && !note));
  const found = match(entries, query);
  return found.length ? found : match(entries, otherLayout(query));
}
