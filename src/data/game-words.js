// What the pilot does to reach a target of the game: the side and how much is left (DA-FR-298).
const words = {
  ru: {
    heading: ['ПРАВЕЕ НА', 'ЛЕВЕЕ НА'],
    altitude: ['ВЫШЕ НА', 'НИЖЕ НА'],
    speed: ['БЫСТРЕЕ НА', 'МЕДЛЕННЕЕ НА'],
  },
  en: {
    heading: ['RIGHT', 'LEFT'],
    altitude: ['CLIMB', 'DESCEND'],
    speed: ['FASTER', 'SLOWER'],
  },
  it: {
    heading: ['A DESTRA', 'A SINISTRA'],
    altitude: ['SALI DI', 'SCENDI DI'],
    speed: ['PIÙ VELOCE', 'PIÙ LENTO'],
  },
};
// Rounded to what the hand can set, so that the numbers do not flicker.
const units = { heading: ['°', 1], altitude: [' FT', 50], speed: [' KT', 1] };

export function correction(key, off, locale) {
  const [unit, step] = units[key];
  const left = Math.max(step, Math.round(Math.abs(off) / step) * step);
  return `${words[locale][key][off > 0 ? 0 : 1]} ${left}${unit}`;
}
