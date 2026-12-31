// Two letters fit on a seat: of the first two words or of the only one.
export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const letters = words[1]
    ? words.slice(0, 2).map((word) => Array.from(word)[0])
    : Array.from(name);
  return letters.slice(0, 2).join('').toUpperCase();
}
