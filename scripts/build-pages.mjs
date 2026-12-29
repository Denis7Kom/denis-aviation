import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { runInNewContext } from 'node:vm';
import { pageFiles, parts as pieces, requestPath, routes } from '../src/pages/routes.mjs';
import { flights } from '../src/data/flights.js';
import { fleet } from '../src/data/aircraft.js';
import { airports } from '../src/data/airports.js';

const origin = 'https://denis7kom.github.io/denis-aviation/';
const read = async (path) => (await readFile(path, 'utf8')).replace(/\r\n/g, '\n');
const template = (name) => read(`src/pages/${name}.html`);
const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const local = ([ru, en, it], attrs = '') =>
  `data-en="${escape(en)}" data-it="${escape(it)}"${attrs}>${escape(ru)}`;
const requestLabel = ['Мои заявки', 'My requests', 'Le mie richieste'];
const text = {
  cabinet: ['Кабинет', 'Cabinet', 'Area personale'],
  overview: ['Обзор', 'Overview', 'Panoramica'],
  tickets: ['Мои билеты', 'My tickets', 'I miei biglietti'],
  profile: ['Настройки', 'Settings', 'Impostazioni'],
  language: ['Язык', 'Language', 'Lingua'],
  animation: ['Анимация', 'Animation', 'Animazione'],
  search: ['Поиск', 'Search', 'Cerca'],
  guide: ['Путеводитель', 'Site guide', 'Guida al sito'],
  guideStops: ['шесть остановок', 'six stops', 'sei tappe'],
  overviewHint: ['Мои рейсы и уровень', 'My flights and tier', 'I miei voli e il livello'],
  ticketsHint: ['Посадочные талоны', 'Boarding passes', 'Carte d’imbarco'],
  profileHint: ['Уведомления и данные', 'Notices and data', 'Avvisi e dati'],
  noRequests: ['Заявок пока нет', 'No requests yet', 'Nessuna richiesta per ora'],
};
const topPassengers =
  '<section data-top-passengers class="booking-ticket" aria-live="polite" hidden></section>';
// Home page tiles as in mockup H (#165), drawn at build time from the flight log, fleet and airports.
const hoursMinutes = (duration) => {
  const [hours, minutes] = duration.split(':').map(Number);
  return [`${hours} ч ${minutes} м`, `${hours} h ${minutes} m`, `${hours} h ${minutes} min`];
};
const plural = (n, [one, few, many]) =>
  n % 10 === 1 && n % 100 !== 11
    ? one
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)
      ? few
      : many;
// The fleet from above, all aircraft to one scale (DA-FR-261): length, span and the width of the
// body come from src/data/aircraft.js, one unit is one metre.
function fleetToScale() {
  let x = 0;
  const one = ({ len, span, r }, index) => {
    const middle = x + span / 2;
    x += span + 7;
    const at = (side, along) => `${(side * 1).toFixed(1)} ${(along * len).toFixed(1)}`;
    const half = span / 2;
    const tail = span * 0.17;
    const engine = half * 0.34;
    const side = (s) =>
      `M${at(s * r, 0.36)}L${at(s * half, 0.6)}V${(0.635 * len).toFixed(1)}L${at(s * r, 0.56)}ZM${at(s * r * 0.6, 0.87)}L${at(s * tail, 0.955)}V${(0.985 * len).toFixed(1)}L${at(s * r * 0.4, 0.95)}ZM${at(s * engine - r * 0.45, 0.4)}h${(r * 0.9).toFixed(1)}v${(r * 2.4).toFixed(1)}h${(-r * 0.9).toFixed(1)}Z`;
    const body = `M0 0C${at(r, 0.02)} ${at(r, 0.08)} ${at(r, 0.12)}V${(0.72 * len).toFixed(1)}C${at(r, 0.85)} ${at(r * 0.4, 0.97)} 0 ${len}C${at(-r * 0.4, 0.97)} ${at(-r, 0.85)} ${at(-r, 0.72)}V${(0.12 * len).toFixed(1)}C${at(-r, 0.08)} ${at(-r, 0.02)} 0 0Z`;
    return `<g transform="translate(${middle.toFixed(1)} ${(76 - len).toFixed(1)})"><path style="--order: ${index}" d="${side(1)}${side(-1)}${body}" /></g>`;
  };
  const drawn = fleet.map(one).join('');
  return `<svg class="fleet-scale" viewBox="0 0 ${(x - 7).toFixed(1)} 78" aria-hidden="true">${drawn}</svg>`;
}
// Scripts run only from the site and from Google, which serves Firebase and its sign-in (DA-FR-267).
const csp = [
  "script-src 'self' https://www.gstatic.com https://apis.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

// Photos of the pages have a copy 960 px wide for phones and small tiles (DA-FR-266).
function lighterPhotos(html) {
  return html.replace(
    /src="((?:\.\.?\/)?)(assets\/(?:gallery\/)?([\w-]+)\.(?:webp|jpg))"/g,
    (source, root, path, name) => {
      const small = `assets/small/${name}.webp`;
      if (!existsSync(small)) return source;
      return `${source} srcset="${root}${small} 960w, ${root}${path} 1600w" sizes="(max-width: 640px) 320px, ${/gallery\/moment-(?:0\d|38|81)|refueling|nov-2026-36|msfs-2026-120/.test(path) ? '33vw' : '100vw'}"`;
    },
  );
}
function homeExplore(fragment, gallery, land) {
  const log = `<ul class="explore-list">${flights
    .slice(0, 3)
    .map(
      ({ from, to, aircraft, duration }, index) =>
        `<li><a href="destinations/?route=${index}#logbook"><b>${from} → ${to}</b><span>${escape(aircraft)} · <span ${local(hoursMinutes(duration))}</span></span></a></li>`,
    )
    .join('')}</ul>`;
  const n = fleet.length;
  const fleetTile = `<h3 ${local([
    `${n} ${plural(n, ['самолёт', 'самолёта', 'самолётов'])} в ангаре`,
    `${n} aircraft in the hangar`,
    `${n} aerei nell’hangar`,
  ])}</h3>${fleetToScale()}<ul class="explore-chips">${fleet.map(({ code }) => `<li>${code}</li>`).join('')}</ul>`;
  // Land from earth-data.js, thinned out for a map of a few hundred pixels: a point is kept when
  // it is at least one degree away from the one before, a ring when four points are left.
  const coast = land
    .flat()
    .map((ring) =>
      ring
        .map(([longitude, latitude]) => [longitude + 180, 90 - latitude])
        .reduce((kept, point) => {
          const last = kept.at(-1);
          if (!last || Math.hypot(point[0] - last[0], point[1] - last[1]) >= 1) kept.push(point);
          return kept;
        }, []),
    )
    .filter((ring) => ring.length > 3 && ring.some(([, y]) => y < 148))
    .map((ring) => `M${ring.map((point) => point.map((v) => +v.toFixed(1)).join(' ')).join('L')}Z`)
    .join('');
  const pins = airports
    .map(
      ([icao, , ru, en, , , latitude, longitude]) =>
        `<circle cx="${(longitude + 180).toFixed(1)}" cy="${(90 - latitude).toFixed(1)}" r="1.5"><title>${escape(`${icao} · ${ru} · ${en}`)}</title></circle>`,
    )
    .join('');
  // The three latest flights of the log, drawn from the first airport to the last (DA-FR-234).
  // A line over the date line leaves the map on one side and comes back on the other.
  const routes = flights
    .slice(0, 3)
    .map(({ a, via, b }) => {
      const points = [a, ...via, b].map(([latitude, longitude]) => [
        longitude + 180,
        90 - latitude,
      ]);
      const d = points
        .map(([x, y], i) => {
          const jump = i && Math.abs(x - points[i - 1][0]) > 180;
          return `${i && !jump ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join('');
      return `<path pathLength="1" d="${d}" />`;
    })
    .join('');
  const countries = new Set(airports.map((airport) => airport[8])).size;
  const map = `<svg class="explore-mini-map" viewBox="0 12 360 136" role="img" aria-label="${airports.length} airports"><path class="mini-map-land" d="${coast}" /><g class="mini-map-routes" aria-hidden="true">${routes}</g><g>${pins}</g></svg><p class="mini-map-count" ${local(
    [
      `${airports.length} ${plural(airports.length, ['аэропорт', 'аэропорта', 'аэропортов'])}, ${countries} ${plural(countries, ['страна или территория', 'страны и территории', 'стран и территорий'])}`,
      `${airports.length} airports, ${countries} countries and territories`,
      `${airports.length} aeroporti, ${countries} paesi e territori`,
    ],
  )}</p>`;
  // Thirty-six ticks around the scope, every third one is longer.
  const ticks = Array.from({ length: 36 }, (_, i) => {
    const [sin, cos] = [Math.sin((i * Math.PI) / 18), Math.cos((i * Math.PI) / 18)];
    const inner = i % 3 ? 100 : 96;
    return `M${(sin * 104).toFixed(1)} ${(cos * 104).toFixed(1)}L${(sin * inner).toFixed(1)} ${(cos * inner).toFixed(1)}`;
  }).join('');
  const photos = `<ul class="explore-photos">${gallery
    .slice(0, 6)
    .map((src) => `<li><img src="${src}" alt="" loading="lazy" decoding="async" /></li>`)
    .join('')}</ul>`;
  return fragment
    .replace('<!--home-log-->', log)
    .replace('<!--home-fleet-->', fleetTile)
    .replace('<!--home-map-->', map)
    .replace('{{radar-ticks}}', ticks)
    .replace('<!--home-gallery-->', photos);
}
const ids = (markup) => [...markup.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);

export async function buildPages({ version, check = false }) {
  const names = [
    ...Object.keys(routes).filter((page) => page !== 'tickets'),
    ...Object.keys(pieces),
  ];
  const [head, footer, guide, request, bookingArticle, ...sections] = await Promise.all(
    ['head', 'footer', 'guide', 'requests', 'booking-article', ...names].map(template),
  );
  const fragments = Object.fromEntries(
    names.map((page, i) => [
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
  // The tiers continue «Мои рейсы» inside the cabinet (DA-FR-175).
  fragments.account = fragments.account.replace('<!--skyclub-->', fragments.skyclub.trim());
  const { DK_LAND: land } = runInNewContext(`${await read('earth-data.js')};window`, {
    window: {},
  });
  const gallery = [
    ...(await read('gallery-data.js')).matchAll(/src: '(assets\/gallery\/[^']+\.webp)'/g),
  ].map(([, src]) => src);
  fragments.home = homeExplore(fragments.home, gallery, land);
  // Sections are long pages (#162): a page with `parts` joins their fragments after its own;
  // a part with `redirect` keeps its old address as a small redirect page.
  const partsOf = (page) => {
    const { parts = [] } = routes[page];
    return parts.includes(page) ? parts : [page, ...parts];
  };
  const joined = Object.entries(routes)
    .filter(([, { parts }]) => parts)
    .map(([page]) => [
      page,
      partsOf(page)
        .map((part) => fragments[part])
        .join('\n'),
    ]);
  Object.assign(fragments, Object.fromEntries(joined));
  const isRedirect = (page) => !routes[page] || Boolean(routes[page].redirect);
  const anchors = new Map(
    Object.entries(fragments)
      .filter(([page]) => !isRedirect(page))
      .flatMap(([page, markup]) => ids(markup).map((id) => [id, page])),
  );
  // Parts that moved to another page are found by their old address with a hash (DA-FR-254).
  const moved = ['home', 'flights', 'about'];
  const legacy = (here, root) => {
    const own = new Set(ids(fragments[here]));
    return Object.fromEntries(
      [...anchors]
        .filter(([id, page]) => page !== 'home' && page !== here && !own.has(id))
        .map(([id, page]) => [id, (root === './' ? '' : root) + routes[page].path]),
    );
  };
  const save = async (file, source) => {
    const html = lighterPhotos(source).replace('{{csp}}', csp);
    if (check) {
      if ((await read(file)) !== html) throw new Error(`${file} is stale. Run npm run build.`);
    } else {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, html);
    }
  };

  // Four equal sections (DA-FR-254). «Главная» is the logo, on a phone also the first button;
  // the game leaves the phone bar, «Справка» is the «?» button.
  const sectionOf = (page) =>
    page === 'about' ? 'help' : ['account', 'requests'].includes(page) ? 'cabinet' : page;
  const icons = {
    home: '<path d="M3 11l9-8 9 8M5 10v10h14V10" />',
    fleet:
      '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />',
    ticket:
      '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM14 6v12" />',
    routes: '<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5zM9 4v13M15 6.5v13" />',
    game: '<circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12l6-6" />',
    cabinet:
      '<circle cx="12" cy="12" r="9" /><circle cx="12" cy="10" r="3" /><path d="M6.5 18c1.2-2.2 3-3 5.5-3s4.3.8 5.5 3" />',
    overview:
      '<rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" />',
    requests: '<rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" />',
    settings:
      '<path d="M4 8h9M19 8h1M4 16h1M11 16h9" /><circle cx="16" cy="8" r="2.6" /><circle cx="8" cy="16" r="2.6" />',
    guide:
      '<circle cx="12" cy="12" r="9" /><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2.9-1.2 1.8M12 16.8v.1" />',
    next: '<path d="m9 5 7 7-7 7" />',
  };
  const icon = (name) =>
    `<svg class="nav-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

  function navigation(page, root) {
    const here = sectionOf(page);
    const section = (name, image = name) => {
      const current = here === name ? ' aria-current="page"' : '';
      const place = name === 'home' ? root : root + routes[name].path;
      return `<a data-place="${name}" href="${place}"${current}>${icon(image)}<span ${local(routes[name].label)}</span></a>`;
    };
    const tile = (name, label, href, hint, attrs = '') =>
      `<a${attrs} href="${root}${href}">${icon(name)}<b ${local(label)}</b>${hint}</a>`;
    const hint = (label) => `<small ${local(label)}</small>`;
    const account = routes.account.path;
    const tiles = [
      tile('overview', text.overview, account, hint(text.overviewHint)),
      tile('ticket', text.tickets, `${account}#tickets`, hint(text.ticketsHint)),
      tile(
        'requests',
        requestLabel,
        `${requestPath}#new-request`,
        `<small id="request-status-text">${text.noRequests[0]}</small>`,
        ' id="request-status-link" data-status="none"',
      ),
      tile('settings', text.profile, `${account}#profile`, hint(text.profileHint)),
    ].join('');
    const guideRow = `<button class="menu-link" id="guide-open" type="button" hidden>${icon('guide')}<b ${local(text.guide)}</b><small ${local(text.guideStops)}</small>${icon('next')}</button>`;
    const controls = `<div class="menu-row"><span ${local(text.language)}</span><div class="languages" role="group" aria-label="Язык" data-aria-ru="Язык" data-aria-en="Language" data-aria-it="Lingua"><button data-lang="ru" aria-pressed="true">RU</button><button data-lang="en" aria-pressed="false">EN</button><button data-lang="it" aria-pressed="false">IT</button></div></div><div class="menu-row"><span id="motion-label" ${local(text.animation)}</span><button type="button" class="switch" id="motion" role="switch" aria-checked="true" aria-labelledby="motion-label"></button></div>`;
    const cabinetCurrent = here === 'cabinet' ? ' aria-current="page"' : '';
    const cabinet = `<details class="nav-cabinet"${cabinetCurrent}><summary>${icon('cabinet')}<span class="cabinet-label" ${local(text.cabinet)}</span></summary><div class="cabinet-menu"><div class="cabinet-tiles">${tiles}</div>${guideRow}${controls}</div></details>`;
    return `<nav id="navigation" aria-label="Навигация" data-aria-ru="Навигация" data-aria-en="Navigation" data-aria-it="Navigazione">
    <div class="nav-links">${section('home')}
    ${section('flights', 'ticket')}
    ${section('fleet')}
    ${section('destinations', 'routes')}
    ${section('game')}</div>
    ${cabinet}
    </nav>`;
  }

  const siteHeader = (
    page,
    root,
  ) => `<div class="progress" aria-hidden="true"></div><a class="skip" href="#main" data-en="Skip to content" data-it="Vai al contenuto">К содержанию</a>
<header><div class="wrap header-inner"><a class="brand" href="${root}" aria-label="Denis Komarov Virtual Aviation — на главную" data-aria-ru="Denis Komarov Virtual Aviation — на главную" data-aria-en="Denis Komarov Virtual Aviation home" data-aria-it="Denis Komarov Virtual Aviation, pagina iniziale"><img src="${root}favicon.svg" width="38" height="38" alt=""><div><strong>DENIS KOMAROV</strong> <small>VIRTUAL AVIATION</small></div></a>
${navigation(page, root)}
<div class="controls"><button type="button" id="search-open" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" aria-label="Поиск по сайту" data-aria-ru="Поиск по сайту" data-aria-en="Search the site" data-aria-it="Cerca nel sito"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg><span aria-hidden="true" ${local(text.search)}</span><kbd aria-hidden="true">Ctrl K</kbd></button><a id="help-open" href="${root}${routes.about.path}"${sectionOf(page) === 'help' ? ' aria-current="page"' : ''} aria-label="Справка" data-aria-ru="Справка" data-aria-en="Help" data-aria-it="Aiuto">${icon('guide')}</a></div>
</div></header>`;

  const redirectPage = (route) => {
    const target = `../${route.redirect}`;
    const [ru, en] = route.label;
    return `<!doctype html>
<!-- Generated by npm run build from src/pages/routes.mjs. -->
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escape(en)} — Denis Aviation</title><link rel="canonical" href="${origin}${route.redirect.split('#')[0]}"><meta http-equiv="refresh" content="0; url=${target}"><script>(()=>{const m=document.querySelector('meta[http-equiv=refresh]');const t=new URL(m.content.split('url=')[1],location.href);t.search=location.search;if(location.hash)t.hash=location.hash;location.replace(t);})();</script></head>
<body data-page="redirect"><p><a href="${target}">${escape(ru)} — Denis Aviation</a></p></body></html>
`;
  };

  for (const [i, [page, route]] of Object.entries(routes).entries()) {
    if (route.redirect) {
      await save(pageFiles[i], redirectPage(route));
      continue;
    }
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
          ? 'style.css?v=account-362'
          : page === 'home' || page === 'flights'
            ? 'style.css?v=booking-362'
            : 'style.css?v=live-362',
      );
    const parts = partsOf(page);
    if (!parts.includes('resources'))
      pageHead = pageHead.replace(/<link[^>]*aviation-resources\.css[^>]*>/, '');
    if (page === 'home') pageHead += `<link rel="stylesheet" href="./home.css?v=362">`;
    if (page === 'admin') pageHead += `<link rel="stylesheet" href="${root}admin.css?v=362">`;
    pageHead += `<link rel="stylesheet" href="${root}glass.css?v=362">`;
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
      'page-shell.js?v=362',
      'glass.js?v=362',
      'site-guide.js?v=362',
      ...parts.flatMap((part) => (routes[part] ?? pieces[part]).scripts ?? []),
      'pwa.js?v=67',
    ].filter(
      (src, index, list) =>
        list.findIndex((other) => other.split('?')[0] === src.split('?')[0]) === index,
    );
    const routeData = moved.includes(page)
      ? `<script id="legacy-links" type="application/json">${JSON.stringify(legacy(page, root))}</script><script src="${root}legacy-navigation.js?v=67"></script>`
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
    const publicFooter = footer.trim().replace('{{version}}', version).replaceAll('{{root}}', root);
    await save(
      pageFiles[i],
      `<!doctype html>
<!-- Generated by npm run build from src/pages. -->
<html lang="ru"><head>${pageHead}${routeData}</head>
<body data-page="${page}" data-parts="${parts.join(' ')}" data-site-root="${root}"${titleData}>
${siteHeader(page, root)}
<main id="main" tabindex="-1">${heading}${main.trim().replaceAll('{{root}}', root)}</main>
${publicFooter}${guide.trim()}
${assets.map((src) => script(src)).join('')}${script('request-status.js?v=362', true)}</body></html>
`,
    );
  }

  await save(
    requestPath,
    request
      .replace(
        '<!doctype html>',
        '<!doctype html>\n<!-- Generated by npm run build from src/pages/requests.html. -->',
      )
      .replace('<!-- site-header -->', siteHeader('requests', './'))
      .replace('<!-- site-footer -->', footer.trim().replace('{{version}}', version))
      .replaceAll('{{root}}', './'),
  );
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/build-pages.mjs')) {
  const { version } = JSON.parse(await read('package.json'));
  await buildPages({ version, check: process.argv.includes('--check') });
}
