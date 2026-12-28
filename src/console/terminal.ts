import { Terminal } from '@xterm/xterm';
import css from '@xterm/xterm/css/xterm.css';
import { press, wrap, type Line } from './line.ts';

type Options = {
  title: string;
  welcome: string;
  still: boolean;
  /** Runs a command; the replies come back through `print` and `clear`. */
  run: (text: string) => void;
  complete: (text: string) => string;
  history: string[];
};

const PROMPT = 'dk> ';
const FONT = 14;
const COLORS: Record<string, string> = {
  echo: '\x1b[96m',
  error: '\x1b[91m',
  suggestion: '\x1b[90m',
  reply: '',
};

const style = document.createElement('style');
style.textContent = css;
document.head.prepend(style);

// A terminal over the commands of the console (DA-FR-244).
function openTerminal(host: HTMLElement, { history, run, complete, ...options }: Options) {
  const family = getComputedStyle(host).fontFamily;
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = `${FONT}px ${family}`;
  const letter = measure.measureText('0'.repeat(50)).width / 50;
  // The bar for scrolling stands at the right edge.
  const columns = () => Math.max(24, Math.floor((host.clientWidth - 40) / letter));
  const terminal = new Terminal({
    ...{ cols: columns(), rows: 16, fontSize: FONT, fontFamily: family, lineHeight: 1.35 },
    cursorBlink: !options.still,
    screenReaderMode: true,
    scrollback: 400,
    theme: {
      ...{ background: '#080f18', foreground: '#d5e4f3', cursor: '#c2ff8a' },
      ...{ brightCyan: '#8dd5ff', brightRed: '#ffb9ac', brightBlack: '#9aaec8' },
      ...{ brightGreen: '#c2ff8a', selectionBackground: '#73baff55' },
    },
  });
  let line: Line = { text: '', at: 0 };
  let place = history.length;
  let draft = '';

  // The typed line may be longer than the terminal is wide: go to its start and draw it anew.
  let row = 0;
  function redraw(next: Line) {
    line = next;
    const width = terminal.cols;
    const end = PROMPT.length + line.text.length;
    const at = PROMPT.length + line.at;
    const up = Math.floor(end / width) - Math.floor(at / width);
    terminal.write(
      (row ? `\x1b[${row}A` : '') +
        `\r\x1b[J\x1b[92m${PROMPT}\x1b[0m${line.text}` +
        // A full last row leaves the cursor behind its edge.
        (end % width ? '' : ' ') +
        (up ? `\x1b[${up}A` : '') +
        '\r' +
        (at % width ? `\x1b[${at % width}C` : ''),
    );
    row = Math.floor(at / width);
  }
  const fresh = () => {
    row = 0;
    redraw({ text: '', at: 0 });
  };
  const leave = () => {
    redraw({ ...line, at: line.text.length });
    terminal.write('\r\n');
    row = 0;
  };
  const print = (text: string, kind = 'reply') =>
    terminal.write(
      wrap(text, terminal.cols - 1)
        .map((part) => `${COLORS[kind] ?? ''}${part}\x1b[0m\r\n`)
        .join(''),
    );
  const remember = (next: number) => {
    if (place === history.length) draft = line.text;
    place = Math.min(history.length, Math.max(0, next));
    const text = history[place] ?? draft;
    redraw({ text, at: text.length });
  };

  terminal.open(host);
  terminal.textarea?.setAttribute('aria-label', options.title);
  print(options.welcome, 'suggestion');
  fresh();
  // Tab completes a command; on an empty line and with Shift it leaves the terminal.
  terminal.attachCustomKeyEventHandler(
    (event) => event.key !== 'Tab' || (!event.shiftKey && line.text !== ''),
  );
  terminal.onData((data) => {
    const action = press(data, line);
    switch (action?.do) {
      case 'edit':
        return redraw(action.line);
      case 'run': {
        const { text } = line;
        leave();
        // The line is empty before the command: its reply stands above the next one.
        line = { text: '', at: 0 };
        run(text);
        place = history.length;
        draft = '';
        return fresh();
      }
      case 'cancel':
        place = history.length;
        return redraw({ text: '', at: 0 });
      case 'clear':
        return terminal.clear();
      case 'older':
        return remember(place - 1);
      case 'newer':
        return remember(place + 1);
      case 'complete': {
        const { text } = line;
        leave();
        const full = complete(text);
        // Without other choices the reply is the longer line itself.
        redraw({ text: full, at: full.length });
      }
    }
  });
  const sized = new ResizeObserver(() => {
    if (!host.clientWidth || columns() === terminal.cols) return;
    terminal.resize(columns(), terminal.rows);
  });
  sized.observe(host);
  terminal.focus();
  return {
    print,
    clear: () => terminal.reset(),
    /** A command from outside, such as a button under the terminal. */
    outside(text: string) {
      redraw({ text, at: text.length });
      leave();
      run(text);
      place = history.length;
      fresh();
      terminal.focus();
    },
    close() {
      sized.disconnect();
      terminal.dispose();
    },
  };
}

// The console reads this file when somebody asks for the terminal.
Object.assign(window, { DKTerminal: openTerminal });
