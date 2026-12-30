// Isolated real-browser fixture. No Firebase, production network, user data or external dependency.
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import assert from 'node:assert/strict';

const { outputFiles } = await build({
  stdin: {
    contents: `import { drop } from './src/glass/drop.ts';
window.DKAviation = { motion: true };
const bar = document.querySelector('.nav-links'), a = document.querySelector('#a'), b = document.querySelector('#b');
const marker = bar.querySelector('.glass-drop');
const refresh = drop(bar, {items:'a',chosen:()=>a,hover:true});
refresh();
const check = (v, message) => { if (!v) throw new Error(message); };
const color = node => getComputedStyle(node).backgroundColor;
setTimeout(() => {
  try {
    const btn = document.querySelector('#ticket'), disabled = document.querySelector('#disabled');
    check(color(btn) === 'rgb(26, 85, 176)', 'ticket background');
    check(getComputedStyle(btn).color === 'rgb(255, 255, 255)', 'ticket foreground');
    check(getComputedStyle(btn).backgroundImage === 'none', 'opaque ticket');
    check(color(disabled) === 'rgb(92, 107, 130)', 'disabled ticket background');
    check(disabled.disabled, 'disabled semantic');
    if (innerWidth > 950) {
      b.dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
      const x = marker.style.getPropertyValue('--x');
      check(x === b.offsetLeft + 'px', 'hover target');
      b.querySelector('span').dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}));
      refresh();
      check(marker.style.getPropertyValue('--x') === x, 'nested hover and refresh');
      check(!marker.getAnimations().some(animation => animation.constructor.name === 'Animation'), 'no WAAPI stretch');
      check(getComputedStyle(marker).transitionDuration.startsWith('0.24s'), 'hover duration');
      bar.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));
      check(marker.style.getPropertyValue('--x') === a.offsetLeft + 'px', 'restore selection');
    }
    document.body.dataset.result = 'pass';
  } catch (error) {
    document.body.dataset.result = 'fail';
    document.body.dataset.error = error.message;
  }
}, 350);`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'iife',
});
const styles = await Promise.all(['style.css', 'glass.css'].map((f) => readFile(f, 'utf8')));
const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${styles.join('\n')}</style><style>.nav-links{position:relative;display:flex;width:450px;isolation:isolate}.nav-links a{position:relative;width:120px;height:40px}.nav-links a:nth-of-type(2){width:160px}</style></head><body>
<nav id="navigation"><div class="nav-links"><span class="glass-drop" aria-hidden="true"></span><a id="a" aria-current="page" href="#a">Рейсы</a><a id="b" href="#b"><span>Ангар</span></a></div></nav>
<form class="air-ticket"><div class="air-ticket-stub"><button id="ticket" class="button" type="button">Получить билет</button><button id="disabled" class="button" type="button" disabled>Оформляем…</button></div></form>
<script src="/fixture.js"></script></body></html>`;
const server = createServer((req, res) => {
  if (req.url === '/fixture.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(outputFiles[0].text);
  }
  if (req.url === '/') {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return res.end(html);
  }
  res.writeHead(404);
  res.end();
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
try {
  for (const width of [1440, 390]) {
    const profile = await mkdtemp(join(tmpdir(), 'aviation-browser-'));
    try {
      const result = await new Promise((resolve, reject) => {
        const child = spawn(process.env.CHROME_BIN || 'google-chrome', [
          '--headless',
          '--disable-dev-shm-usage',
          '--no-first-run',
          '--disable-background-networking',
          `--user-data-dir=${profile}`,
          `--window-size=${width},900`,
          '--virtual-time-budget=3000',
          '--dump-dom',
          url,
        ]);
        let out = '',
          err = '';
        child.stdout.on('data', (data) => (out += data));
        child.stderr.on('data', (data) => (err += data));
        const timer = setTimeout(() => {
          child.kill();
          reject(new Error('Browser timeout'));
        }, 30000);
        child.on('error', (error) => {
          clearTimeout(timer);
          reject(error);
        });
        child.on('close', (code) => {
          clearTimeout(timer);
          if (code !== 0) reject(new Error('Chrome exit ' + code + ': ' + err.slice(-1200)));
          else resolve(out);
        });
      });
      assert.match(
        result,
        /<body[^>]*data-result="pass"/,
        `browser ${width}px: ${result.match(/<body[^>]*>/)?.[0]}`,
      );
      console.log(`PASS: real Chromium fixture, ${width}px`);
    } finally {
      await rm(profile, { recursive: true, force: true });
    }
  }
} finally {
  await new Promise((resolve) => server.close(resolve));
}
