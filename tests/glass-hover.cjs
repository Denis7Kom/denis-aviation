const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

(async () => {
  const { drop } = await import('../src/glass/drop.ts');
  const handlers = {};
  const values = {};
  const a = { offsetLeft: 10, offsetTop: 0, offsetWidth: 100, offsetHeight: 40 };
  const b = { offsetLeft: 120, offsetTop: 0, offsetWidth: 140, offsetHeight: 50 };
  for (const item of [a, b]) {
    item.closest = () => item;
    item.matches = () => true;
  }
  let animations = 0;
  let writes = 0;
  const marker = {
    dataset: {},
    style: {
      setProperty(key, value) {
        values[key] = value;
        writes++;
      },
    },
    animate() {
      animations++;
    },
  };
  const bar = {
    querySelector: () => marker,
    querySelectorAll: () => [a, b],
    contains: (element) => [a, b].includes(element),
    addEventListener: (name, handler) => {
      handlers[name] = handler;
    },
  };
  a.offsetParent = b.offsetParent = bar;
  global.window = { DKAviation: { motion: true } };
  global.requestAnimationFrame = (fn) => fn();
  let resize;
  global.ResizeObserver = class {
    constructor(fn) {
      resize = fn;
    }
    observe() {}
  };
  const refresh = drop(bar, { items: 'a', chosen: () => a, hover: true });
  refresh();
  assert.equal(values['--x'], '10px');
  handlers.pointerover({ target: b, pointerType: 'mouse' });
  assert.equal(values['--x'], '120px');
  const previous = writes;
  handlers.pointerover({ target: { closest: () => b }, pointerType: 'mouse' });
  assert.equal(writes, previous, 'nested elements must not restart hover');
  b.offsetLeft = 125;
  resize();
  assert.equal(values['--x'], '125px', 'resize keeps hovered item');
  handlers.pointerleave();
  assert.equal(values['--x'], '10px');
  handlers.focusin({ target: b });
  assert.equal(values['--x'], '125px');
  handlers.focusout({ relatedTarget: null });
  assert.equal(values['--x'], '10px');
  assert.equal(animations, 0, 'desktop hover does not stretch');
  const css = readFileSync('style.css', 'utf8');
  assert.match(
    css,
    /\.air-ticket \.air-ticket-stub \.button\s*\{[^}]*background: var\(--blue\);[^}]*opacity: 1/,
  );
  assert.match(
    css,
    /\.air-ticket \.air-ticket-stub \.button:disabled\s*\{[^}]*background: rgb\(var\(--slate-45\)\)/,
  );
  assert.match(
    readFileSync('glass.css', 'utf8'),
    /\.nav-links > \.glass-drop\[data-ready\]\s*\{[^}]*transform 0\.24s cubic-bezier\(0\.2, 0\.8, 0\.2, 1\)/,
  );
  console.log('PASS: desktop hover, nested labels, focus, resize and opaque ticket CSS');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
