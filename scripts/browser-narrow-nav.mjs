// Actual generated common headers, real local fonts, no app backend or account data.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { json } from 'node:stream/consumers';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const pages = [
  'index.html',
  'flights/index.html',
  'fleet/index.html',
  'destinations/index.html',
  'game/index.html',
  'about/index.html',
  'account/index.html',
  'admin/index.html',
  'privacy/index.html',
  'requests.html',
];
const headers = await Promise.all(
  pages.map(async (file) => {
    const html = await readFile(file, 'utf8');
    return html.slice(html.indexOf('<header>'), html.indexOf('</header>') + 9);
  }),
);
const test = String.raw`
const check=(v,m)=>{if(!v)throw Error(m)};
(async()=>{try{
 const p=new URLSearchParams(location.search),page=Number(p.get('page')||0),diagnostic=p.has('diagnostic');
 const prior=JSON.parse(sessionStorage.getItem('nav-fixture-results')||'[]');
 const metrics=()=>{
  const nav=document.querySelector('#navigation');
  const targets=[...nav.querySelectorAll('.nav-links a,.nav-cabinet')].filter(el=>el.getBoundingClientRect().width>0);
  return targets.map(el=>{
   const label=el.querySelector('span[data-en],.cabinet-label'),range=document.createRange();range.selectNodeContents(label);
   const r=el.getBoundingClientRect(),ink=range.getBoundingClientRect();const icon=[...el.querySelectorAll('.nav-icon,.cabinet-avatar')].map(node=>node.getBoundingClientRect()).find(box=>box.width>0)||{width:0,height:0};
   return {name:label.textContent,place:el.dataset.place||'cabinet',box:[r.left,r.top,r.right,r.bottom],ink:[ink.left,ink.top,ink.right,ink.bottom],icon:[icon.width,icon.height],font:getComputedStyle(el).fontSize,hit:el.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2))};
  });
 };
 for(const lang of ['ru','en','it']){
  window.DKAviation.setLang(lang,false);await document.fonts.ready;await new Promise(r=>requestAnimationFrame(r));
  for(const signed of (diagnostic?[false]:[false,true])) for(const fallback of [false,true]){
   const cabinet=document.querySelector('.nav-cabinet');cabinet.toggleAttribute('data-signed',signed);cabinet.querySelector('.cabinet-avatar')?.remove();
   if(signed){const avatar=document.createElement('span');avatar.className='cabinet-avatar';avatar.textContent='AA';cabinet.prepend(avatar);}
   const links=[...document.querySelectorAll('#navigation .nav-links a,#navigation .nav-cabinet')];links.forEach(el=>el.style.fontFamily=fallback?'Arial, sans-serif':'');document.body.style.minHeight=fallback?'120vh':'100vh';
   await new Promise(r=>requestAnimationFrame(r));const items=metrics();const mobile=innerWidth<=950;
   const gap=Math.min(...items.slice(1).map((item,i)=>item.ink[0]-items[i].ink[2]));
   const overflow=items.map(x=>Math.max(0,x.box[0]-x.ink[0],x.ink[2]-x.box[2]));
   if(diagnostic){prior.push({lang,fallback,signed,items,gap,overflow});continue;}
   check(items.length===(mobile?5:6),page+' '+lang+' all controls');
   check(document.documentElement.scrollWidth<=innerWidth+1,'no page overflow '+page+' '+lang);
   if(mobile){
    check(items.every(x=>x.box[2]-x.box[0]>=44&&x.box[3]-x.box[1]>=44),page+' '+lang+' target size '+JSON.stringify(items));
    check(items.every(x=>{const size=signed&&x.place==='cabinet'?24:22;return x.icon[0]===size&&x.icon[1]===size}),page+' '+lang+' original icons/avatar');
    check(items.every(x=>x.hit),page+' '+lang+' tap target remains hittable');
    check(overflow.every(x=>x<=0.5)&&items.every(x=>x.ink[1]>=x.box[1]-.5&&x.ink[3]<=x.box[3]+.5),page+' '+lang+' glyphs within own targets '+JSON.stringify({items,overflow}));
    check(gap>=3.9,page+' '+lang+' labels are separated '+JSON.stringify({gap,items}));
   }else{
    check(items.filter(x=>x.place!=='cabinet').every(x=>x.box[3]-x.box[1]>=40),page+' '+lang+' desktop controls');
   }
   prior.push({page,lang,fallback,signed,gap:Math.round(gap*10)/10,minWidth:Math.min(...items.map(x=>x.box[2]-x.box[0])),maxOverflow:Math.max(...overflow)});
  }
 }
 sessionStorage.setItem('nav-fixture-results',JSON.stringify(prior));
 if(!diagnostic&&page+1<PAGES){location.href='/?page='+(page+1);return;}
 await fetch('/result',{method:'POST',body:JSON.stringify({pass:true,width:innerWidth,diagnostic,results:prior})});
}catch(error){await fetch('/result',{method:'POST',body:JSON.stringify({error:error.message})});}})();`.replace(
  'PAGES',
  String(pages.length),
);
let report;
const server = createServer(async (req, res) => {
  if (req.url === '/result' && req.method === 'POST') {
    const result = await json(req);
    res.writeHead(204).end();
    report?.(result);
    return;
  }
  if (req.url === '/test.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(test);
  }
  if (req.url?.startsWith('/?')) {
    const page = Number(new URL(req.url, 'http://localhost').searchParams.get('page') || 0);
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return res.end(
      `<!doctype html><html lang="ru"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{min-height:100vh}</style><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/touch.css"><link rel="stylesheet" href="/glass.css"></head><body data-site-root="./">${headers[page]}<main id="main"></main><script defer src="/page-shell.js"></script><script defer src="/test.js"></script></body></html>`,
    );
  }
  const path = req.url.split('?')[0];
  if (
    /^(?:\/style\.css|\/touch\.css|\/glass\.css|\/page-shell\.js|\/vendor\/fonts\/[\w-]+\.woff2)$/.test(
      path,
    )
  ) {
    try {
      res.setHeader(
        'content-type',
        path.endsWith('.woff2')
          ? 'font/woff2'
          : path.endsWith('.css')
            ? 'text/css'
            : 'text/javascript',
      );
      return res.end(await readFile(path.slice(1)));
    } catch {}
  }
  res.writeHead(404).end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
try {
  for (const width of process.env.NAV_DIAGNOSTIC ? [320] : [320, 360, 390, 1440]) {
    const profile = await mkdtemp(join(tmpdir(), 'aviation-narrow-nav-'));
    try {
      const child = spawn(process.env.CHROME_BIN || 'google-chrome', [
        '--headless',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--disable-background-networking',
        '--force-prefers-reduced-motion',
        '--user-data-dir=' + profile,
        '--window-size=' + width + ',900',
        `http://127.0.0.1:${server.address().port}/?page=0${process.env.NAV_DIAGNOSTIC ? '&diagnostic' : ''}`,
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
            (_, reject) =>
              (timer = setTimeout(() => reject(Error('narrow nav browser timeout')), 30000)),
          ),
          closed.then(([code]) => {
            throw Error('Browser exit ' + code + ': ' + err);
          }),
        ]);
        assert.equal(result.pass, true, `Nav ${width}: ${result.error}`);
        if (result.diagnostic) console.log(JSON.stringify(result.results));
        else {
          assert.equal(result.results.length, pages.length * 3 * 2 * 2);
          console.log(
            `PASS: mobile navigation ${width}px, ${result.results.length} page/language/font/account-state cases, min label gap ${Math.min(...result.results.map((x) => x.gap))}px, min target width ${Math.min(...result.results.map((x) => x.minWidth)).toFixed(1)}px`,
          );
        }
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
