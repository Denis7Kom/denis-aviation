// Actual generated common header, local-only responses, independent new browser profiles.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { json } from 'node:stream/consumers';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const generated = await readFile('index.html', 'utf8');
const head = generated.slice(generated.indexOf('<header>'), generated.indexOf('</header>') + 9);
const identity = generated.match(/<p class="air-ticket-band">[\s\S]*?<\/p>/)[0];
const styles = await Promise.all(
  ['style.css', 'glass.css', 'touch.css'].map((f) => readFile(f, 'utf8')),
);
const shell = await readFile('page-shell.js', 'utf8');
const test = `
const check=(v,m)=>{if(!v)throw Error(m)};
const report=result=>fetch('/result',{method:'POST',body:JSON.stringify(result)});
const wait=t=>new Promise(r=>setTimeout(r,t));
(async()=>{try{
 const p=new URLSearchParams(location.search),mode=p.get('mode'),second=p.has('second');
 const logo=document.querySelector('.arc-header'), brand=logo.closest('a'), root=document.documentElement;
 const foil=logo.querySelector('.arc-foil'), word=logo.querySelector('.arc-denis');
 const active=()=>getComputedStyle(word).animationName!=='none';
 const standard=(mode==='normal' && !second)||mode==='cancel';
 if(mode==='reduced')check(matchMedia('(prefers-reduced-motion: reduce)').matches,'real reduced motion emulation');
 if(mode==='contrast')check(matchMedia('(forced-colors: active)').matches,'real forced colors emulation');
 check(active()===standard,'first-entry animation vs static '+mode+' '+second);
 check(brand.getAttribute('aria-label').includes('Denis Aviation'),'accessible home link');
 check(logo.getAttribute('aria-hidden')==='true','no duplicate SVG reading');
 const box=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
 const same=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<.5);
 const bounds=()=>{
  const r=logo.getBoundingClientRect(),c=document.querySelector('.controls').getBoundingClientRect(), n=document.querySelector('.nav-links').getBoundingClientRect();
  check(r.width>100&&r.height>12&&r.left>=0&&r.right<=innerWidth+.5,'logo fits '+innerWidth+' '+JSON.stringify(box(logo)));
  check(r.right<=c.left+1,'logo must not overlap controls '+JSON.stringify([box(logo),box(document.querySelector('.controls'))]));
  if(innerWidth>=951)check(r.right<=n.left+1,'logo must not overlap central nav');
  check(document.documentElement.scrollWidth<=innerWidth+1,'page horizontal overflow');
  const draft=document.querySelector('.air-ticket-identity');check(draft.scrollWidth<=draft.clientWidth+1,'draft identity fits');
 };
 // Typography is immutable outlined paths; languages cannot replace them.
 if(mode==='noshell'){check(!window.DKAviation && getComputedStyle(foil).opacity==='1'&&getComputedStyle(word).opacity==='1','static without application JavaScript');bounds();await report({pass:true,width:innerWidth,logo:box(logo)});return;}
 for (const lang of ['ru','en','it']){window.DKAviation.setLang(lang,false);bounds();check(brand.getAttribute('aria-label').includes('Denis Aviation'),'locale '+lang);}
 const before=box(logo), controls=box(document.querySelector('.controls'));
 if(standard){
  check(getComputedStyle(word).animationDuration==='1.22s','2.2 second signature timing');
  if(mode==='cancel'){await wait(250);window.DKAviation.setMotion(false,false);check(!active()&&getComputedStyle(word).opacity==='1','motion opt-out immediately finishes');window.DKAviation.setMotion(true,false);check(!active(),'re-enable never replays');bounds();await report({pass:true,width:innerWidth,logo:box(logo)});return;}
  await wait(850);
  check(same(before,box(logo))&&same(controls,box(document.querySelector('.controls'))),'no layout shift during motion');
  await wait(1550);
  check(!root.classList.contains('arc-entry')&&!active(),'finite signature settles');
  check(getComputedStyle(foil).opacity==='1'&&getComputedStyle(word).opacity==='1','exact static final');
  check(same(before,box(logo))&&same(controls,box(document.querySelector('.controls'))),'no layout shift after motion');
  bounds();
  location.href='/?mode=normal&second';return;
 }
 check(getComputedStyle(foil).opacity==='1'&&getComputedStyle(word).opacity==='1','immediate full artwork');
 window.DKAviation.setMotion(false,false);window.DKAviation.setMotion(true,false);check(!active(),'motion preference toggle must not replay');
 if(mode==='contrast')check(getComputedStyle(foil).fill===getComputedStyle(word).fill,'forced colors ink');
 await report({pass:true,width:innerWidth,logo:box(logo),controls:box(document.querySelector('.controls'))});
}catch(e){await report({error:e.message})}})();`;
let report;
const server = createServer(async (req, res) => {
  if (req.url === '/result' && req.method === 'POST') {
    const result = await json(req);
    res.writeHead(204).end();
    report?.(result);
    return;
  }
  if (req.url === '/pref.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end('localStorage.setItem(\"dk-aviation-motion\",\"off\")');
  }
  if (req.url === '/shell.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(shell);
  }
  if (req.url === '/test.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(test);
  }
  if (req.url.startsWith('/?')) {
    const mode = new URL(req.url, 'http://localhost').searchParams.get('mode');
    const off = mode === 'off' ? '<script src="/pref.js"></script>' : '';
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return res.end(
      `<!doctype html><html lang="ru"><head><meta http-equiv="Content-Security-Policy" content="script-src 'self'; object-src 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${styles.join('\n')}</style></head><body>${off}${head}<main id="main"><form class="air-ticket"><div class="air-ticket-body">${identity}</div></form></main>${mode === 'noshell' ? '' : '<script src="/shell.js"></script>'}<script src="/test.js"></script></body></html>`,
    );
  }
  res.writeHead(404).end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
try {
  for (const [width, mode, flag] of [
    [320, 'normal'],
    [390, 'normal'],
    [768, 'normal'],
    [1440, 'normal'],
    [390, 'off'],
    [390, 'cancel'],
    [390, 'noshell'],
    [390, 'reduced', '--force-prefers-reduced-motion'],
    [390, 'contrast', '--force-high-contrast'],
  ]) {
    const profile = await mkdtemp(join(tmpdir(), 'aviation-arc-'));
    try {
      const child = spawn(process.env.CHROME_BIN || 'google-chrome', [
        '--headless',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--disable-background-networking',
        '--user-data-dir=' + profile,
        '--window-size=' + width + ',900',
        ...(flag ? [flag] : []),
        `http://127.0.0.1:${server.address().port}/?mode=${mode}`,
      ]);
      const closed = once(child, 'close');
      let timer,
        err = '';
      child.stderr.on('data', (data) => (err = (err + data).slice(-1200)));
      child.stdout.resume();
      try {
        const result = await Promise.race([
          new Promise((r) => (report = r)),
          new Promise(
            (_, reject) => (timer = setTimeout(() => reject(Error('ARC browser timeout')), 20000)),
          ),
          closed.then(([code]) => {
            throw Error('Browser exit ' + code + ': ' + err);
          }),
        ]);
        assert.equal(result.pass, true, `ARC browser ${width} ${mode}: ${result.error}`);
        console.log(`PASS: ARC real browser ${width}px ${mode}, ${JSON.stringify(result.logo)}`);
      } finally {
        clearTimeout(timer);
        report = undefined;
        child.kill();
        await closed.catch(() => {});
      }
    } finally {
      await rm(profile, { recursive: true, force: true });
    }
  }
} finally {
  await new Promise((r) => server.close(r));
}
