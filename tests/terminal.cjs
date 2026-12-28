const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { gzipSync } = require('node:zlib');

// TCS-TER-01: the line of the terminal, and its library.
(async () => {
  const { press, wrap } = await import('../src/console/line.ts');
  const line = { text: 'pilot', at: 2 };
  const after = (data, from = line) => {
    const { line: next } = press(data, from);
    return [next.text, next.at];
  };
  assert.deepEqual(after('X'), ['piXlot', 3]);
  assert.deepEqual(after('ы'), ['piыlot', 3]);
  assert.deepEqual(after('\x7f'), ['plot', 1]);
  assert.deepEqual(after('\x7f', { text: 'a', at: 0 }), ['a', 0]);
  assert.deepEqual(after('\x1b[3~'), ['piot', 2]);
  assert.deepEqual(after('\x1b[C'), ['pilot', 3]);
  assert.deepEqual(after('\x1b[D'), ['pilot', 1]);
  assert.deepEqual(after('\x1b[D', { text: 'a', at: 0 }), ['a', 0]);
  assert.deepEqual(after('\x1b[H'), ['pilot', 0]);
  assert.deepEqual(after('\x1b[F'), ['pilot', 5]);
  assert.deepEqual(
    ['\r', '\t', '\x1b', '\x03', '\x0c', '\x1b[A', '\x1b[B'].map((key) => press(key, line).do),
    ['run', 'complete', 'cancel', 'cancel', 'clear', 'older', 'newer'],
  );
  assert.equal(press('\x1b[15~', line), null, 'a key without a meaning');
  assert.deepEqual(after('help\r\nclear\r\n\x1b[2J', { text: '', at: 0 }), ['help clear [2J', 14]);
  assert.equal(after('x'.repeat(200))[0].length, 120);
  assert.equal(press('x', { text: 'x'.repeat(120), at: 3 }), null);

  assert.deepEqual(wrap('one two three', 8), ['one two', 'three']);
  assert.deepEqual(wrap('one\ntwo', 8), ['one', 'two']);
  assert.deepEqual(wrap('abcdefghij k', 4), ['abcd', 'efgh', 'ij k']);

  const bundle = readFileSync('console-terminal.js');
  assert(gzipSync(bundle).length < 110_000);
  for (const page of ['about/index.html', 'sw.js'])
    assert(!readFileSync(page, 'utf8').includes('console-terminal.js'), page);
  assert(readFileSync('vendor/LICENSES.md', 'utf8').includes('@xterm/xterm'));
  console.log('PASS: line of the terminal, library on demand and its licence');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
