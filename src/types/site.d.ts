// What page-shell.js gives to every page.
interface Window {
  DKAviation: {
    read(key: string): string | null;
    save(key: string, value: string): void;
    setLang(lang: string): void;
    setMotion(on: boolean): void;
    readonly motion: boolean;
  };
}

declare module '*.css' {
  const text: string;
  export default text;
}
