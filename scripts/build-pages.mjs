import { assetRevisions, stampAssets } from './asset-revisions.mjs';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { runInNewContext } from 'node:vm';
import { pageFiles, parts as pieces, requestPath, routes } from '../src/pages/routes.mjs';
import { flights } from '../src/data/flights.js';
import { hangarTypes } from '../src/data/hangar-types.js';
import { airports } from '../src/data/airports.js';
import { resources, resourcesNote, resourcesTitle } from '../src/data/resources.mjs';

const origin = 'https://denis7kom.github.io/denis-aviation/';
const read = async (path) => (await readFile(path, 'utf8')).replace(/\r\n/g, '\n');
const { pilotMinutes } = JSON.parse(await read('src/live-flight/pilot-hours.json'));
// The hours of the last refresh; the page asks for newer ones itself (DA-FR-296).
const template = async (name) =>
  (await read(`src/pages/${name}.html`)).replaceAll(
    '{{vatsim-hours}}',
    String(Math.floor(pilotMinutes / 60)),
  );
const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const local = ([ru, en, it], attrs = '') =>
  `data-en="${escape(en)}" data-it="${escape(it)}"${attrs}>${escape(ru)}`;
const text = {
  cabinet: ['Кабинет', 'Cabinet', 'Area personale'],
  newTab: ['Откроется в новой вкладке', 'Opens in a new tab', 'Si apre in una nuova scheda'],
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
// Three standard aircraft from above, as on a flight tracker (DA-FR-261): the right half of each and
// its mirror image. The large one has long wings, the small one has no engines drawn.
const planeIcon = {
  large: {
    size: 46,
    half: 'M15.9 1H16C17.4 1 18.1 3 18.1 5.4V10.6L20.2 12.3V10.9Q20.2 9.9 21.3 9.9T22.4 10.9V14.1L31.2 21.3V23.4L18.1 19.2L17.6 26.2L22.4 29.4V31L16 29.6H15.9Z',
  },
  medium: {
    size: 36,
    half: 'M15.9 1.6H16C17.3 1.6 17.9 3.4 17.9 5.4V11.8L19.8 13.1V11.7Q19.8 10.6 20.9 10.6T22 11.7V14.6L29 19.4V21.4L17.9 18.5L17.4 25.6L22 28.4V30.2L16 28.8H15.9Z',
  },
  small: {
    size: 27,
    half: 'M15.9 2H16C17.7 2 18.5 3.8 18.5 6V11.8L29 18V20.8L18.5 18.8L17.9 25.4L22.8 28.2V30.6L16 29.2H15.9Z',
  },
};
function hangarTile() {
  const icon = (kind) => {
    const { size, half } = planeIcon[kind];
    return `<svg class="plane-icon" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><path d="${half}" /><path d="${half}" transform="matrix(-1 0 0 1 32 0)" /></svg>`;
  };
  return `<ul class="hangar-types">${hangarTypes.map(([name, kind]) => `<li>${icon(kind)}${name}</li>`).join('')}</ul>`;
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
  const n = hangarTypes.length;
  const fleetTile = `<h3 ${local([
    `${n} ${plural(n, ['тип', 'типа', 'типов'])} самолётов`,
    `${n} aircraft types`,
    `${n} tipi di aereo`,
  ])}</h3>${hangarTile()}`;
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
// The links at the end of a section (DA-FR-325): one group, or several under a common title.
function resourceLinks(page) {
  const groups = resources[page];
  if (!groups) return '';
  const cards = ({ links }) =>
    `<div class="resource-grid">${links
      .map(
        ([name, address, about]) =>
          `<a class="resource-card" href="${address}" target="_blank" rel="noopener noreferrer"><span class="resource-copy"><strong>${name}</strong><span ${local(about)}</span><span class="sr-only" ${local(text.newTab)}</span></span><span class="resource-arrow" aria-hidden="true">↗</span></a>`,
      )
      .join('')}</div>`;
  const [only] = groups;
  const several = groups.length > 1;
  const id = several ? 'resources' : only.id;
  const body = several
    ? groups
        .map(
          (group) =>
            `<section class="resource-group" id="${group.id}" aria-labelledby="${group.id}-title"><h3 id="${group.id}-title" ${local(group.title)}</h3>${cards(group)}</section>`,
        )
        .join('')
    : `<div class="resource-group">${cards(only)}</div>`;
  return `
<div class="wrap resources-page"><section class="aviation-resources" id="${id}" aria-labelledby="${id}-title"><h2 id="${id}-title" ${local(several ? resourcesTitle : only.title)}</h2><div class="resource-groups">${body}</div><aside class="resource-note">${resourcesNote.map((note) => `<p ${local(note)}</p>`).join('')}</aside></section></div>`;
}
const ids = (markup) => [...markup.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);

export async function buildPages({ version, check = false }) {
  const revisions = await assetRevisions();
  const names = [
    ...Object.keys(routes).filter((page) => !['tickets', 'resources'].includes(page)),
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
  // Former parts of the help page that stand on the home page now (DA-FR-255).
  const nowHome = new Set(ids(fragments.pilot + fragments.contact));
  Object.assign(fragments, Object.fromEntries(joined));
  for (const page of Object.keys(resources)) fragments[page] += resourceLinks(page);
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
        .filter(
          ([id, page]) => (page !== 'home' || nowHome.has(id)) && page !== here && !own.has(id),
        )
        .map(([id, page]) => [
          id,
          (root === './' ? '' : root) + (page === 'home' ? '' : routes[page].path),
        ]),
    );
  };
  const save = async (file, source) => {
    const html = stampAssets(lighterPhotos(source).replace('{{csp}}', csp), revisions);
    if (check) {
      if ((await read(file)) !== html) throw new Error(`${file} is stale. Run npm run build.`);
    } else {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, html);
    }
  };

  // Four equal sections (DA-FR-254). «Главная» is the logo, on a phone also the first button;
  // «Справка» is a link at the bottom of the page.
  const sectionOf = (page) => (['account', 'requests'].includes(page) ? 'cabinet' : page);
  const icons = {
    fleet:
      '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />',
    ticket:
      '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM14 6v12" />',
    home: '<path d="M4 11.5 12 4.5l8 7M6 10v9.5h4.5V14h3v5.5H18V10" />',
    routes: '<path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5zM9 4v13M15 6.5v13" />',
    game: '<circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><path d="M12 12l6-6" />',
    cabinet:
      '<circle cx="12" cy="12" r="9" /><circle cx="12" cy="10" r="3" /><path d="M6.5 18c1.2-2.2 3-3 5.5-3s4.3.8 5.5 3" />',
  };
  const icon = (name) =>
    `<svg class="nav-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

  // The menu of the profile (DA-FR-323): each item leads to its own page. request-status.js shows
  // the items of the signed-in person and asks for the nearest ticket.
  function profileMenu(root, current) {
    const item = (path, words, attrs = '') =>
      `<a href="${root}${path}"${attrs} ${local(words)}</a>`;
    return `<details class="profile"><summary class="nav-cabinet"${current}>${icon('cabinet')}<span class="cabinet-label" ${local(text.cabinet)}</span><svg class="cabinet-arrow" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg></summary><div class="profile-menu">
    <div data-profile-signed hidden><div class="profile-person"><span data-profile-face></span><p><b data-profile-name></b><span data-profile-tier></span></p></div>
    <div class="profile-ticket" data-profile-ticket aria-live="polite"></div>
    ${item('account/', ['Мой кабинет', 'My cabinet', 'La mia area'])}
    ${item('requests.html#list-panel', ['Мои заявки', 'My requests', 'Le mie richieste'])}
    ${item('admin/', ['Админка', 'Admin', 'Admin'], ' data-profile-admin hidden')}
    <button type="button" data-profile-signout ${local(['Выйти', 'Sign out', 'Esci'])}</button></div>
    <div data-profile-guest><p ${local([
      'Войдите, и здесь появится ваш ближайший билет.',
      'Sign in, and your nearest ticket will be here.',
      'Accedi, e qui vedrai il tuo prossimo biglietto.',
    ])}</p>
    ${item('account/', ['Войти', 'Sign in', 'Accedi'], ' class="profile-enter"')}</div>
    </div></details>`;
  }

  // One control, one place (DA-FR-302): the sections and «Кабинет», «Главная» in the middle. The logo is
  // the second way home, as on every site.
  function navigation(page, root) {
    const here = sectionOf(page);
    const current = (name) => (here === name ? ' aria-current="page"' : '');
    const section = (name, image = name) =>
      `<a data-place="${name}" href="${name === 'home' ? root : root + routes[name].path}"${current(name)}>${icon(image)}<span ${local(routes[name].label)}</span></a>`;
    // The mark is in the page from the first frame, so that it can flow between pages (#483).
    const mark = '<span class="glass-drop" aria-hidden="true"></span>';
    return `<nav id="navigation" aria-label="Навигация" data-aria-ru="Навигация" data-aria-en="Navigation" data-aria-it="Navigazione">
    ${mark}<div class="nav-links">${mark}${section('flights', 'ticket')}
    ${section('fleet')}
    ${section('home')}
    ${section('destinations', 'routes')}
    ${section('game')}</div>
    ${profileMenu(root, current('cabinet'))}
    </nav>`;
  }

  // The language is in the header at every width (DA-FR-304).
  const languageMenu = `<details class="language"><summary aria-label="Язык: RU" data-aria-ru="Язык: RU" data-aria-en="Language: EN" data-aria-it="Lingua: IT"><span data-en="EN" data-it="IT">RU</span></summary><div class="languages" role="group" aria-label="Язык" data-aria-ru="Язык" data-aria-en="Language" data-aria-it="Lingua"><button type="button" data-lang="ru" lang="ru" aria-pressed="true">Русский</button><button type="button" data-lang="en" lang="en" aria-pressed="false">English</button><button type="button" data-lang="it" lang="it" aria-pressed="false">Italiano</button></div></details>`;

  const siteHeader = (
    page,
    root,
  ) => `<div class="progress" aria-hidden="true"></div><a class="skip" href="#main" data-en="Skip to content" data-it="Vai al contenuto">К содержанию</a>
<header><div class="wrap header-inner"><a class="brand" href="${root}" aria-label="Denis Komarov Virtual Aviation — на главную" data-aria-ru="Denis Komarov Virtual Aviation — на главную" data-aria-en="Denis Komarov Virtual Aviation home" data-aria-it="Denis Komarov Virtual Aviation, pagina iniziale"><img src="${root}favicon.svg" width="38" height="38" alt=""><div><strong>DENIS KOMAROV</strong> <small>VIRTUAL AVIATION</small></div></a>
${navigation(page, root)}
<div class="controls"><button type="button" id="search-open" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" aria-label="Поиск по сайту" data-aria-ru="Поиск по сайту" data-aria-en="Search the site" data-aria-it="Cerca nel sito"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg><kbd aria-hidden="true">Ctrl K</kbd></button>${languageMenu}</div>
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
          /\b(href|src|content)="((?:assets\/|vendor\/|favicon\.svg|manifest\.webmanifest|[\w-]+\.css|requests\.html)[^"]*)"/g,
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
        page === 'account' || page === 'admin'
          ? 'style.css?v=skyclub-account-578'
          : page === 'home' || page === 'flights'
            ? 'style.css?v=skyclub-booking-578'
            : 'style.css?v=skyclub-shared-578',
      );
    const parts = partsOf(page);
    if (!resources[page])
      pageHead = pageHead.replace(/<link[^>]*aviation-resources\.css[^>]*>/, '');
    if (page === 'home') pageHead += `<link rel="stylesheet" href="./home.css?v=505">`;
    if (page === 'admin')
      pageHead += `<link rel="stylesheet" href="${root}admin.css?v=route-stamp">`;
    pageHead += `<link rel="stylesheet" href="${root}glass.css?v=506">`;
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
      'page-shell.js?v=565',
      'glass.js?v=506',
      'site-guide.js?v=505',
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
${assets.map((src) => script(src)).join('')}${script('request-status.js?v=565', true)}</body></html>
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
