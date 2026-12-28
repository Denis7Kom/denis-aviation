export type Language = 'ru' | 'en' | 'it';
export type Words = readonly [ru: string, en: string, it: string];

export const language = (): Language => {
  const { lang } = document.documentElement;
  return lang === 'en' || lang === 'it' ? lang : 'ru';
};

export const pick = ([ru, en, it]: Words, lang: Language): string => ({ ru, en, it })[lang];
