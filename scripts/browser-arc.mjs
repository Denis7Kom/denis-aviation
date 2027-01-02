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
const headerOf = (html) => html.slice(html.indexOf('<header>'), html.indexOf('</header>') + 9);
const head = headerOf(generated);
const flightHead = headerOf(await readFile('flights/index.html', 'utf8'));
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
 const p=new URLSearchParams(location.search),mode=p.get('mode'),type=performance.getEntriesByType('navigation')[0]?.type;
 const internal=location.pathname.endsWith('/flights/'),historyReturn=type==='back_forward';
 const logo=document.querySelector('.arc-header'), brand=logo.closest('a'), root=document.documentElement;
 const foil=logo.querySelector('.arc-foil'), word=logo.querySelector('.arc-denis');
 const active=()=>getComputedStyle(word).animationName!=='none';
 const standard=!internal&&!historyReturn&&['normal','late','cancel','restore','external','old-key','light'].includes(mode);
 if(mode==='reduced'||mode==='light-reduced')check(matchMedia('(prefers-reduced-motion: reduce)').matches,'real reduced motion emulation');
 if(mode==='contrast')check(matchMedia('(forced-colors: active)').matches,'real forced colors emulation');
 check(active()===standard,'entry/reload vs static '+mode+' '+type+' internal='+internal+' active='+active());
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
 const visible=()=>check(getComputedStyle(foil).opacity==='1'&&getComputedStyle(word).opacity==='1'&&getComputedStyle(foil).clipPath==='none'&&getComputedStyle(word).clipPath==='none','late/static artwork cannot rewind or fade');
 const finish=extra=>report({pass:true,width:innerWidth,logo:box(logo),...extra});
 if(mode==='noshell'){check(!window.DKAviation,'no application JavaScript');visible();bounds();await finish({mode});return;}
 for (const lang of ['ru','en','it']){window.DKAviation.setLang(lang,false);bounds();check(brand.getAttribute('aria-label').includes('Denis Aviation'),'locale '+lang);}
 const before=box(logo), controls=box(document.querySelector('.controls'));
 if(standard){
  check(getComputedStyle(word).animationDuration==='1.22s','2.2 second signature timing');
  const late=root.classList.contains('arc-visible');
  if(mode==='late'||mode==='light')check(late,'delayed shell or automatic light view uses visible variant');
  if(mode==='light')check(root.classList.contains('light'),'automatic light view must stay active');
  if(late){if(mode!=='light')check(performance.getEntriesByName('first-contentful-paint').length>0,'visible variant follows actual FCP');check(root.classList.contains('arc-visible')&&getComputedStyle(word).animationName==='arc-wordmark-settle','visible nonrewinding variant');visible();}
  else check(!root.classList.contains('arc-visible')&&getComputedStyle(word).animationName==='arc-wordmark','normal reveal before first paint');
  if(mode==='cancel'||mode==='restore'){
   await wait(250);
   if(mode==='cancel')window.DKAviation.setMotion(false,false);else window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
   check(!active()&&!root.classList.contains('arc-visible'),'opt-out/restore immediately finishes');visible();window.DKAviation.setMotion(true,false);check(!active(),'re-enable never replays');bounds();await finish({mode});return;
  }
  const motionSamples=[];
  if(late){
   const sample=()=>{try{visible();check(getComputedStyle(logo.querySelector('.arc-highlight')).animationName==='none'&&getComputedStyle(logo.querySelector('.arc-trajectory')).animationName==='none','lightweight path has no animated shine or trace');motionSamples.push([box(foil),box(word)]);if(active())requestAnimationFrame(sample);}catch(e){motionSamples.push(e.message)}};
   sample();
  }
  await wait(250);if(late)visible();
  await wait(600);if(late)visible();
  check(same(before,box(logo))&&same(controls,box(document.querySelector('.controls'))),'no layout shift during motion');
  await wait(750);if(late)visible();
  await wait(800);
  check(!root.classList.contains('arc-entry')&&!root.classList.contains('arc-visible')&&!active(),'finite signature settles');visible();
  check(getComputedStyle(foil).transform==='none'&&getComputedStyle(word).transform==='none','exact final geometry');
  check(same(before,box(logo))&&same(controls,box(document.querySelector('.controls'))),'no layout shift after motion');bounds();
  if(late){
   check(motionSamples.length>10&&motionSamples.every(x=>Array.isArray(x)),'sample lightweight rendered frames');
   const settled=[box(foil),box(word)];
   const peak=settled.map((r,i)=>Math.max(...motionSamples.map(s=>Math.hypot(s[i][0]-r[0],s[i][1]-r[1]))));
   check(peak.every(x=>x>=3),'visible foil and wordmark movement >=3 CSS px '+JSON.stringify(peak));
  }
  if(mode==='external'||mode==='old-key'){
   if(mode==='external')check(document.referrer.includes('/outside/'),'actual external project entry');
   if(mode==='old-key')check(sessionStorage.getItem('arc-fixture-old-key')==='1','old session key fixture');
   await finish({mode,type});return;
  }
  if(mode==='late'||mode==='light'){
   if(type!=='reload'){sessionStorage.setItem('arc-fixture-reload','1');location.reload();return;}
   check(sessionStorage.getItem('arc-fixture-reload')==='1','explicit reload was exercised');await finish({mode,type,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime});return;
  }
  if(innerWidth===390 && type!=='reload'){sessionStorage.setItem('arc-fixture-reload','1');location.reload();return;}
  if(innerWidth===390){check(type==='reload'&&sessionStorage.getItem('arc-fixture-reload')==='1','explicit reload was exercised');
   window.addEventListener('pageshow',async event=>{if(!event.persisted)return;try{check(!active()&&!root.classList.contains('arc-entry'),'BFCache restore stays static');visible();bounds();await finish({mode,type:'bfcache'});}catch(e){await report({error:e.message})}});
  }
  // Real header link, real same-project navigation.
  const link=document.querySelector('.nav-links a[data-place="flights"]'); const target=new URL(link.href);target.searchParams.set('mode','normal');link.href=target.href;link.click();return;
 }
 visible();
 if(historyReturn){check(!internal,'history returned to the original page');await finish({mode,type});return;}
 if(internal && innerWidth===390){check(document.referrer.includes('/denis-aviation/'),'real same-project referrer');history.back();return;}
 window.DKAviation.setMotion(false,false);window.DKAviation.setMotion(true,false);check(!active(),'motion preference toggle must not replay');
 if(mode==='contrast')check(getComputedStyle(foil).fill===getComputedStyle(word).fill,'forced colors ink');
 await finish({mode,type});
}catch(e){await report({error:e.message})}})();`;

let report;
const server = createServer(async (req, res) => {
  if (req.url === '/result' && req.method === 'POST') {
    const result = await json(req);
    res.writeHead(204).end();
    report?.(result);
    return;
  }
  if (req.url === '/outside/') {
    res.setHeader('content-type', 'text/html');
    res.setHeader('content-security-policy', "script-src 'self'");
    return res.end(
      '<!doctype html><a id="enter" href="/denis-aviation/?mode=external">Enter</a><script src="/enter.js"></script>',
    );
  }
  if (req.url === '/enter.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(`document.querySelector('#enter').click()`);
  }
  if (req.url === '/old-key.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(
      `sessionStorage.setItem('dk-aviation-arc','1');sessionStorage.setItem('arc-fixture-old-key','1')`,
    );
  }
  if (req.url === '/light.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end("sessionStorage.setItem('dk-aviation-light','on')");
  }
  if (req.url === '/pref.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end('localStorage.setItem(\"dk-aviation-motion\",\"off\")');
  }
  if (req.url.startsWith('/shell.js')) {
    res.setHeader('content-type', 'text/javascript');
    res.setHeader('cache-control', 'no-store');
    if (req.url.endsWith('?late')) await new Promise((resolve) => setTimeout(resolve, 700));
    return res.end(shell);
  }
  if (req.url === '/test.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(test);
  }
  if (req.url.startsWith('/denis-aviation/')) {
    const url = new URL(req.url, 'http://localhost');
    const mode = url.searchParams.get('mode');
    const internal = url.pathname.endsWith('/flights/');
    const off =
      mode === 'off' || mode === 'light-off'
        ? '<script src="/pref.js"></script>'
        : mode === 'old-key'
          ? '<script src="/old-key.js"></script>'
          : '';
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return res.end(
      `<!doctype html><html lang="ru"><head><meta http-equiv="Content-Security-Policy" content="script-src 'self'; object-src 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${styles.join('\n')}</style></head><body data-site-root="${internal ? '../' : './'}">${off}${mode?.startsWith('light') ? '<script src="/light.js"></script>' : ''}${internal ? flightHead : head}<main id="main"><form class="air-ticket"><div class="air-ticket-body">${identity}</div></form></main>${mode === 'noshell' ? '' : `<script defer src="/shell.js${mode === 'late' ? '?late' : ''}"></script>`}<script defer src="/test.js"></script></body></html>`,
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
    [390, 'restore'],
    [390, 'external'],
    [390, 'old-key'],
    [390, 'late'],
    [1440, 'late'],
    [320, 'light'],
    [390, 'light'],
    [1440, 'light'],
    [390, 'light-off'],
    [390, 'light-reduced', '--force-prefers-reduced-motion'],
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
        `http://127.0.0.1:${server.address().port}${mode === 'external' ? '/outside/' : '/denis-aviation/?mode=' + mode}`,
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
            (_, reject) => (timer = setTimeout(() => reject(Error('ARC browser timeout')), 30000)),
          ),
          closed.then(([code]) => {
            throw Error('Browser exit ' + code + ': ' + err);
          }),
        ]);
        assert.equal(result.pass, true, `ARC browser ${width} ${mode}: ${result.error}`);
        console.log(
          `PASS: ARC real browser ${width}px ${mode}, ${JSON.stringify(result.logo)} ${result.type ?? result.mode ?? ''}`,
        );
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
