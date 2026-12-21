import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pageFiles, requestPath, routes } from '../src/pages/routes.mjs';

const origin = 'https://denis7kom.github.io/denis-aviation/';
const read = async (path) => (await readFile(path, 'utf8')).replace(/\r\n/g, '\n');
const template = (name) => read(`src/pages/${name}.html`);
const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const local = ([ru, en, it], attrs = '') =>
  `data-en="${escape(en)}" data-it="${escape(it)}"${attrs}>${escape(ru)}`;
const requestLabel = ['Заявки', 'Requests', 'Richieste'];
const text = {
  flights: ['Полёты', 'Flights', 'Voli'],
  journal: ['Журнал', 'Log', 'Registro'],
  simulation: ['Симуляция', 'Simulation', 'Simulazione'],
  club: ['Клуб', 'Club', 'Club'],
  cabinet: ['Кабинет', 'Cabinet', 'Area personale'],
  overview: ['Обзор и билеты', 'Overview and tickets', 'Panoramica e biglietti'],
};
const topPassengers =
  '<section data-top-passengers class="booking-ticket" aria-live="polite" hidden></section>';
const ids = (markup) => [...markup.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);

export async function buildPages({ version, check = false }) {
  const [head, footer, guide, request, bookingArticle, ...sections] = await Promise.all(
    ['head', 'footer', 'guide', 'requests', 'booking-article', ...Object.keys(routes)].map(
      template,
    ),
  );
  const fragments = Object.fromEntries(
    Object.keys(routes).map((page, i) => [
      page,
      sections[i]
        .replace(
          '<!--booking-article-->',
          bookingArticle
            .trim()
            .replace('<!--top-passengers-->', page === 'home' ? '' : topPassengers),
        )
        .replace('<!--top-passengers-->', page === 'home' ? topPassengers : ''),
    ]),
  );
  const anchors = new Map(
    Object.entries(fragments).flatMap(([page, markup]) => ids(markup).map((id) => [id, page])),
  );
  const legacy = Object.fromEntries(
    [...anchors].filter(([, page]) => page !== 'home').map(([id, page]) => [id, routes[page].path]),
  );
  const save = async (file, html) => {
    if (check) {
      if ((await read(file)) !== html) throw new Error(`${file} is stale. Run npm run build.`);
    } else {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, html);
    }
  };

  function link(page, root, current, request = false) {
    const { path, label } = routes[page];
    const currentAttr = page === current ? ' aria-current="page"' : '';
    const requestLocale = request ? ` data-ru="${escape(label[0])}"` : '';
    return `<a href="${root}${page === 'home' ? '' : path}"${currentAttr} ${local(label, requestLocale)}</a>`;
  }

  function navigation(page, root) {
    const item = (name, label = routes[name].label, hash = '') => {
      const { path } = routes[name];
      const current = page === name && !hash ? ' aria-current="page"' : '';
      return `<a href="${root}${name === 'home' ? '' : path}${hash}"${current} ${local(label)}</a>`;
    };
    const group = (label, items, extra = '') =>
      `<details class="nav-explore${extra}"><summary ${local(label)}</summary><div>${items}</div></details>`;
    const controls = `<div class="languages" role="group" aria-label="Язык" data-aria-ru="Язык" data-aria-en="Language" data-aria-it="Lingua"><button data-lang="ru" aria-pressed="true">RU</button><button data-lang="en" aria-pressed="false">EN</button><button data-lang="it" aria-pressed="false">IT</button></div><button class="motion" id="motion" aria-pressed="true" aria-label="Выключить анимацию"><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span><span id="motion-text">MOTION ON</span></button>`;
    const requests = `<a id="request-status-link" href="${root}${requestPath}#new-request" data-status="none" aria-describedby="request-status-tooltip"><span ${local(requestLabel)}</span><span id="request-status-tooltip" class="request-status-tooltip" role="tooltip">Заявок пока нет</span></a>`;
    return `<nav id="navigation" aria-label="Навигация" data-aria-ru="Навигация" data-aria-en="Navigation" data-aria-it="Navigazione">
    ${item('home')}
    ${group(text.flights, item('flights', text.journal) + item('flights', text.simulation, '#simulation') + ['fleet', 'destinations', 'gallery'].map((name) => item(name)).join(''))}
    ${group(routes.skyclub.label, item('booking') + item('skyclub', text.club))}
    ${group(routes.about.label, ['about', 'resources', 'contact'].map((name) => item(name)).join(''))}
    ${group(text.cabinet, item('account', text.overview) + requests + controls, ' nav-cabinet')}
    </nav>`;
  }

  for (const [i, [page, route]] of Object.entries(routes).entries()) {
    const root = page === 'home' ? './' : '../';
    const target = (id) => {
      const owner = anchors.get(id);
      if (!owner || owner === page) return `#${id}`;
      return `${root}${owner === 'home' ? '' : routes[owner].path}#${id}`;
    };
    const relativeAsset = (path) => root + path;
    const relativeAttributes = (html) =>
      html
        .replace(
          /\b(href|src|content)="((?:assets\/|favicon\.svg|manifest\.webmanifest|[\w-]+\.css|requests\.html)[^"]*)"/g,
          (_, attr, url) => `${attr}="${relativeAsset(url)}"`,
        )
        .replace(
          /data-photo-slideshow="([^"]+)"/g,
          (_, urls) => `data-photo-slideshow="${urls.split(' ').map(relativeAsset).join(' ')}"`,
        );
    const main = relativeAttributes(fragments[page]).replace(
      /href="#([^"]+)"/g,
      (_, id) => `href="${target(id)}"`,
    );
    let pageHead = relativeAttributes(head)
      .trim()
      .replace(
        'style.css?v=cmel-links-96',
        page === 'account'
          ? 'style.css?v=account-134'
          : page === 'home' || page === 'booking'
            ? 'style.css?v=booking-134'
            : 'style.css?v=live-134',
      );
    if (page !== 'resources')
      pageHead = pageHead.replace(/<link[^>]*aviation-resources\.css[^>]*>/, '');
    if (page !== 'home') {
      const title = escape(route.label[1] + ' — Denis Aviation');
      pageHead = pageHead
        .replace(/<title>[^<]+<\/title\s*>/, `<title>${title}</title>`)
        .replace(
          /(<meta\s+(?:name="description"|property="og:description")\s+content=")[^"]+"/g,
          (_, start) => start + escape(route.description) + '"',
        )
        .replace(
          /(<meta\s+property="og:title"\s+content=")[^"]+"/,
          (_, start) => start + title + '"',
        )
        .replaceAll(`content="${origin}"`, `content="${origin}${route.path}"`)
        .replaceAll(`href="${origin}"`, `href="${origin}${route.path}"`);
    }
    const script = (src, module = false) =>
      `<script ${module ? 'type="module"' : 'defer'} src="${root}${src}"></script>`;
    const assets = [
      'page-shell.js?v=67',
      'site-guide.js?v=67',
      ...(route.scripts ?? []),
      'pwa.js?v=67',
    ];
    const targets = ['flying', 'logbook', 'airports', 'atc', 'booking', 'contact']
      .map((id) => `data-guide-${id}="${target(id)}"`)
      .join(' ');
    const guideMarkup = guide
      .trim()
      .replace('id="site-guide"', `id="site-guide" ${targets}`)
      .replace('href="#flying"', `href="${target('flying')}"`);
    const routeData =
      page === 'home'
        ? `<script id="legacy-links" type="application/json">${JSON.stringify(legacy)}</script><script src="./legacy-navigation.js?v=67"></script>`
        : '';
    // A semantic page heading gives direct arrivals a clear landmark.
    const heading = page === 'home' ? '' : `<h1 class="sr-only" ${local(route.label)}</h1>`;
    const titleRu = route.label[0] + ' — Denis Aviation';
    const titleEn = route.label[1] + ' — Denis Aviation';
    const titleIt = route.label[2] + ' — Denis Aviation';
    const titleData =
      page === 'home'
        ? ''
        : ` data-title-ru="${titleRu}" data-title-en="${titleEn}" data-title-it="${titleIt}"`;
    const publicFooter = footer.trim().replace('{{version}}', version);
    await save(
      pageFiles[i],
      `<!doctype html>
<!-- Generated by npm run build from src/pages. -->
<html lang="ru"><head>${pageHead}${routeData}</head>
<body data-page="${page}" data-site-root="${root}"${titleData}>
<div class="progress" aria-hidden="true"></div><a class="skip" href="#main" data-en="Skip to content" data-it="Vai al contenuto">К содержанию</a>
<header><div class="wrap header-inner"><a class="brand" href="${root}" aria-label="Денис Комаров — на главную" data-aria-ru="Денис Комаров — на главную" data-aria-en="Denis Komarov home" data-aria-it="Pagina iniziale di Denis Komarov"><img src="${root}favicon.svg" width="38" height="38" alt=""><div><strong>DENIS KOMAROV</strong><small>VIRTUAL AVIATION</small></div></a>
${navigation(page, root)}
<div class="controls"><button id="menu" aria-controls="navigation" aria-expanded="false" aria-label="Меню" data-aria-ru="Меню" data-aria-en="Menu" data-aria-it="Menu">☰</button></div>
</div></header>
<main id="main" tabindex="-1">${heading}${main.trim()}</main>
${publicFooter}${guideMarkup}
${assets.map((src) => script(src)).join('')}${script('request-status.js?v=2', true)}</body></html>
`,
    );
  }

  const requestNav = `<details class="request-site-nav"><summary ${local(['Разделы сайта', 'Site pages', 'Pagine del sito'], ' data-ru="Разделы сайта"')}</summary><nav aria-label="Denis Aviation">${Object.keys(
    routes,
  )
    .map((page) => link(page, './', null, true))
    .join('')}</nav></details>`;
  await save(
    requestPath,
    request
      .replace(
        '<!doctype html>',
        '<!doctype html>\n<!-- Generated by npm run build from src/pages/requests.html. -->',
      )
      .replace('<!-- site-navigation -->', requestNav)
      .replace('{{version}}', version),
  );
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/build-pages.mjs')) {
  const { version } = JSON.parse(await read('package.json'));
  await buildPages({ version, check: process.argv.includes('--check') });
}
