// The line that is being typed in the terminal (DA-FR-244). Pure, without the library.
export type Line = { text: string; at: number };
export type Action =
  { do: 'edit'; line: Line } | { do: 'run' | 'cancel' | 'clear' | 'complete' | 'older' | 'newer' };

const LIMIT = 120;
const edit = (text: string, at: number): Action => ({ do: 'edit', line: { text, at } });

// What the keys of a terminal mean; null is a key without a meaning here.
export function press(data: string, { text, at }: Line): Action | null {
  switch (data) {
    case '\r':
      return { do: 'run' };
    case '\x03':
    case '\x1b':
      return { do: 'cancel' };
    case '\x0c':
      return { do: 'clear' };
    case '\t':
      return { do: 'complete' };
    case '\x1b[A':
    case '\x1bOA':
      return { do: 'older' };
    case '\x1b[B':
    case '\x1bOB':
      return { do: 'newer' };
    case '\x1b[C':
    case '\x1bOC':
      return edit(text, Math.min(text.length, at + 1));
    case '\x1b[D':
    case '\x1bOD':
      return edit(text, Math.max(0, at - 1));
    case '\x1b[H':
    case '\x1bOH':
    case '\x01':
      return edit(text, 0);
    case '\x1b[F':
    case '\x1bOF':
    case '\x05':
      return edit(text, text.length);
    case '\x7f':
      return edit(text.slice(0, Math.max(0, at - 1)) + text.slice(at), Math.max(0, at - 1));
    case '\x1b[3~':
      return edit(text.slice(0, at) + text.slice(at + 1), at);
  }
  if (data.startsWith('\x1b')) return null;
  // A pasted text becomes one line and is run only with Enter.
  // eslint-disable-next-line no-control-regex
  const typed = data.replace(/[\r\n\t]+/g, ' ').replace(/[\x00-\x1f\x7f-\x9f]/g, '');
  const added = typed.slice(0, LIMIT - text.length);
  return added ? edit(text.slice(0, at) + added + text.slice(at), at + added.length) : null;
}

// Whole words on a line; a longer word is cut.
export function wrap(text: string, columns: number): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const lines = [''];
    for (const word of paragraph.split(' ')) {
      let rest = word;
      const last = lines.at(-1)!;
      if (last && last.length + 1 + rest.length > columns) lines.push('');
      else if (last) {
        lines[lines.length - 1] = `${last} ${rest}`;
        continue;
      }
      while (rest.length > columns) {
        lines[lines.length - 1] = rest.slice(0, columns);
        lines.push('');
        rest = rest.slice(columns);
      }
      lines[lines.length - 1] = rest;
    }
    return lines;
  });
}
