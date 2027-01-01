import { airports, isMainHub, airportRole } from './data/airports.js';
import {
  airportCity,
  airportName,
  airportLabel,
  matchesAirport,
  routeLabel,
} from './data/airport-labels.js';
import { fleet, hangarIndex } from './data/aircraft.js';
import { flights } from './data/flights.js';
import { runways } from './data/runways.js';
import { turnable } from './globe/turn.ts';
import { flightPath, SID_ENDS, STAR_BEGINS } from './routes/path.ts';
import { scrollBox } from './scroll-box.ts';
import { routeCharts } from './routes/charts.ts';
import { fleetLink, savedAircraft } from './pages/fleet-links.js';
import { correction } from './data/game-words.js';
import { radarBitmap, radarFonts } from './game/radar-display.js';
import { controlHint } from './data/hangar-words.js';
import { bindModelGestures } from './aircraft/model-gestures.js';
import { bindLargeModel } from './aircraft/large-model.js';
import {
  comparisonLayout,
  airframe,
  wingGeometry,
  fuselageSection,
  aircraftLightLayout,
  aircraftLightVisible,
  buildPlane,
  smoothStep,
  aircraftView,
  aircraftDetail,
  aircraftViews,
} from './aircraft/geometry.js';

(() => {
  'use strict';
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)],
    D = Math.PI / 180;

  const { read, save } = window.DKAviation;
  // Sections are long pages (#162): start every part that this page holds.
  const parts = (document.body.dataset.parts || document.body.dataset.page || '').split(' ');
  const hasFleet = parts.includes('fleet');
  const hasGame = parts.includes('game');
  const hasLog = parts.includes('logbook');
  const hasDestinations = parts.includes('destinations');
  const params = new URLSearchParams(location.search);
  let lang = document.documentElement.lang;
  let motion = window.DKAviation.motion;
  let aircraftIndex = 0,
    airportIndex = 0,
    tabIndex = 0,
    wire = false,
    angle = 26 * D,
    viewPitch = 0,
    visualPitch = 0.25,
    visualPerspective = 1,
    dragging = false;
  let phase = 0,
    raf = 0,
    last = 0,
    bank = 0,
    targetBank = 0,
    targetLon = null,
    targetLat = null;
  // Where the two globes look; the hand and the choice of a place change the same numbers.
  const airportView = { latitude: 40.3, longitude: 37.4125 },
    routeView = { latitude: 0, longitude: 0 };
  let flightIndex = 0,
    routeProgress = 0,
    routePlaying = false,
    routeInView = false,
    routeManualPause = false,
    routeArrivalHold = 0;
  let fanAngle = 0,
    fanSpeed = 0,
    systemsClock = 0,
    lightsOn = true;
  let gearDown = false,
    gearPosition = 0,
    flapTarget = 0,
    flapPosition = 0,
    speedbrakeTarget = 0,
    speedbrakePosition = 0,
    doorsOpen = false,
    doorPosition = 0,
    // The aircraft beside the chosen one, or null (DA-FR-382).
    otherIndex = null,
    otherFocus = [0, 0, 0],
    autoTurnResume = 0,
    detail = 'all',
    zoom = 1,
    visualZoom = 1,
    visualFocus = [0, 0, 0],
    visualAngle = 26 * D;
  let pitch = 0,
    targetPitch = 0,
    airspeed = 250,
    targetSpeed = 250,
    altitude = 12000,
    heading = 280,
    verticalSpeed = 0;
  let simRate = 1,
    ownEast = 0,
    ownNorth = 0,
    trailClock = 0,
    radarRange = 5;
  const radarTraffic = [
    { east: 1.6, north: 2.25, label: 'DLH430', heading: 115, speed: 220, altitude: 12500 },
    { east: -2.5, north: -0.75, label: 'UAE208', heading: 40, speed: 195, altitude: 11000 },
    { east: 1.8, north: -2, label: 'BAW315', heading: 310, speed: 240, altitude: 13000 },
  ].map((t) => ({ ...t, startEast: t.east, startNorth: t.north, trail: [[t.east, t.north]] }));
  let radarSelected = 'AFL246',
    radarHits = [],
    trafficTrailClock = 0;
  const ownTrail = [[0, 0]];
  const trafficRoutes = [
    [
      [4, 1],
      [-4, 1],
      [-4, 4],
      [4, 4],
    ],
    [
      [-1, 3],
      [4, 3],
      [4, -3],
      [-4, -3],
    ],
    [
      [-3, -2],
      [-3, 3],
      [3, 3],
      [3, -3],
    ],
  ];
  radarTraffic.forEach((t, i) => {
    t.route = trafficRoutes[i];
    t.waypoint = 0;
    t.startHeading = t.heading;
  });
  let flightEnded = false,
    failureReason = '',
    safetyPenalty = 0,
    conflictCount = 0,
    safetyLevels = new Map(),
    activeConflicts = new Set(),
    safetyAlert = { level: 'clear', target: '' };
  let gameState = 'idle',
    gamePaused = false,
    gameStep = 0,
    gameHold = 0,
    gameElapsed = 0,
    gameLegElapsed = 0,
    gamePaintClock = 0;
  const flightCommands = [
    { heading: 300, altitude: 12000, speed: 250 },
    { heading: 300, altitude: 12500, speed: 230 },
    { heading: 330, altitude: 12500, speed: 210 },
  ];
  // Compact airport browser; airport indices remain stable for the globe and console.
  const countryNames = {
    ru: ['Россия', 'Russia'],
    it: ['Италия', 'Italy'],
    us: ['США', 'United States'],
    es: ['Испания', 'Spain'],
    au: ['Австралия', 'Australia'],
    mt: ['Мальта', 'Malta'],
    at: ['Австрия', 'Austria'],
    gi: ['Гибралтар', 'Gibraltar'],
    mx: ['Мексика', 'Mexico'],
    ca: ['Канада', 'Canada'],
    jp: ['Япония', 'Japan'],
    hk: ['Гонконг', 'Hong Kong'],
    sg: ['Сингапур', 'Singapore'],
    br: ['Бразилия', 'Brazil'],
    fr: ['Франция', 'France'],
    pt: ['Португалия', 'Portugal'],
    gr: ['Греция', 'Greece'],
    cl: ['Чили', 'Chile'],
    ar: ['Аргентина', 'Argentina'],
    bo: ['Боливия', 'Bolivia'],
    do: ['Доминиканская Республика', 'Dominican Republic'],
    gb: ['Великобритания', 'United Kingdom'],
    ie: ['Ирландия', 'Ireland'],
  };
  let networkRole = 'main',
    networkQuery = '',
    networkCountry = '',
    networkExpanded = false;
  const networkButtons = (hasDestinations ? airports : []).map((a, i) => {
    const b = document.createElement('button');
    b.className = 'airport-btn';
    b.dataset.airport = i;
    b.dataset.role = airportRole(a);
    b.setAttribute('aria-controls', 'airport-detail');
    b.innerHTML = '<b>' + a[1] + '</b><span></span><small>' + a[0] + '</small>';
    b.addEventListener('click', () => selectAirport(i));
    $('#network-list').append(b);
    return b;
  });
  const italianRegions = new Intl.DisplayNames(['it'], { type: 'region' });
  function matchingAirports() {
    const query = networkQuery.trim();
    return airports
      .map((a, i) => ({ a, i }))
      .filter(
        ({ a }) =>
          (query || airportRole(a) === networkRole) &&
          (!networkCountry || a[8] === networkCountry) &&
          matchesAirport(a, query, [...countryNames[a[8]], italianRegions.of(a[8].toUpperCase())]),
      );
  }
  function renderNetwork() {
    const en = lang !== 'ru',
      results = matchingAirports(),
      searching = !!networkQuery.trim(),
      visible = networkExpanded || searching ? results : results.slice(0, 6),
      ids = new Set(visible.map((x) => x.i));
    networkButtons.forEach((b, i) => {
      b.hidden = !ids.has(i);
    });
    $$('[data-network-role]').forEach((b) => {
      const active = b.dataset.networkRole === networkRole;
      b.setAttribute('aria-selected', String(active));
      b.tabIndex = active ? 0 : -1;
    });
    $('#network-browser').dataset.role = searching ? 'search' : networkRole;
    $('#network-results').textContent = searching
      ? en
        ? lang === 'it'
          ? 'CERCA IN TUTTI GLI AEROPORTI'
          : 'SEARCH ALL AIRPORTS'
        : 'ПОИСК ПО ВСЕМ АЭРОПОРТАМ'
      : (en
          ? {
              main: lang === 'it' ? 'BASI DI VOLO PRINCIPALI' : 'PRIMARY FLIGHT BASES',
              favorite: lang === 'it' ? 'AEROPORTI PREFERITI' : 'FAVOURITE AIRPORTS',
              frequent: lang === 'it' ? 'DESTINAZIONI FREQUENTI' : 'FREQUENT DESTINATIONS',
            }
          : {
              main: 'ПОСТОЯННЫЕ БАЗЫ',
              favorite: 'ЛЮБИМЫЕ АЭРОПОРТЫ',
              frequent: 'ЧАСТЫЕ НАПРАВЛЕНИЯ',
            })[networkRole];
    $('#network-count').textContent = visible.length + ' / ' + results.length;
    $('#network-empty').hidden = results.length !== 0;
    $('#network-empty').textContent = en
      ? lang === 'it'
        ? 'Nessun aeroporto trovato. Prova un’altra città, codice o paese.'
        : 'No airports found. Try another city, code or country.'
      : 'Ничего не найдено. Попробуй другой город, код или страну.';
    const more = $('#network-more');
    more.hidden = searching || results.length <= 6;
    more.textContent = networkExpanded
      ? en
        ? lang === 'it'
          ? 'Mostra meno'
          : 'Show less'
        : 'Свернуть список'
      : en
        ? (lang === 'it' ? 'Mostra tutti ' : 'Show all ') + results.length
        : 'Показать все ' + results.length;
    more.setAttribute('aria-expanded', String(networkExpanded));
    $('#network-reset').hidden = !networkQuery && !networkCountry;
    $('#network-search').placeholder = en
      ? lang === 'it'
        ? 'Città o codice aeroporto'
        : 'City or airport code'
      : 'Город или код аэропорта';
    $('#network-search').setAttribute(
      'aria-label',
      en
        ? lang === 'it'
          ? `Cerca in tutti i ${airports.length} aeroporti`
          : `Search all ${airports.length} airports`
        : `Поиск по всем ${airports.length} аэропортам`,
    );
    $('#network-country').setAttribute(
      'aria-label',
      en
        ? lang === 'it'
          ? 'Paese o territorio'
          : 'Country or territory'
        : 'Страна или территория',
    );
    $('#network-country').options[0].textContent = en
      ? lang === 'it'
        ? 'Tutti i paesi'
        : 'All countries'
      : 'Все страны';
    Array.from($('#network-country').options)
      .slice(1)
      .forEach((o) => {
        o.textContent =
          lang === 'it'
            ? italianRegions.of(o.value.toUpperCase())
            : countryNames[o.value][en ? 1 : 0];
      });
    $$('[data-network-role]').forEach((b) => {
      const role = b.dataset.networkRole;
      const name = (
        en
          ? {
              main: lang === 'it' ? 'Hub' : 'Hubs',
              favorite: lang === 'it' ? 'Preferiti' : 'Favourites',
              frequent: lang === 'it' ? 'Destinazioni' : 'Destinations',
            }
          : { main: 'Хабы', favorite: 'Любимые', frequent: 'Направления' }
      )[role];
      b.querySelector('span').textContent = name;
      b.querySelector('small').textContent = airports.filter((a) => airportRole(a) === role).length;
    });
  }
  function resetNetworkFilters() {
    networkQuery = '';
    networkCountry = '';
    networkExpanded = false;
    $('#network-search').value = '';
    $('#network-country').value = '';
  }
  function chooseNetworkRole(role, focus = false) {
    networkRole = role;
    resetNetworkFilters();
    renderNetwork();
    if (focus)
      $$('[data-network-role]')
        .find((b) => b.dataset.networkRole === role)
        .focus();
  }
  if (hasDestinations)
    Object.keys(countryNames).forEach((code) => {
      const o = document.createElement('option');
      o.value = code;
      $('#network-country').append(o);
    });
  $$('[data-network-role]').forEach((b, i) => {
    b.addEventListener('click', () => chooseNetworkRole(b.dataset.networkRole));
    b.addEventListener('keydown', (e) => {
      const tabs = $$('[data-network-role]');
      let j = i;
      if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') j = (i + tabs.length - 1) % tabs.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = tabs.length - 1;
      else return;
      e.preventDefault();
      chooseNetworkRole(tabs[j].dataset.networkRole, true);
    });
  });
  $('#network-search')?.addEventListener('input', (e) => {
    networkQuery = e.target.value;
    networkExpanded = false;
    renderNetwork();
  });
  $('#network-country')?.addEventListener('change', (e) => {
    networkCountry = e.target.value;
    networkExpanded = false;
    renderNetwork();
  });
  $('#network-reset')?.addEventListener('click', () => {
    resetNetworkFilters();
    renderNetwork();
    $('#network-search').focus();
  });
  $('#network-more')?.addEventListener('click', () => {
    networkExpanded = !networkExpanded;
    renderNetwork();
    $('#network-box').scrollTop = 0;
  });
  if (hasDestinations) scrollBox($('#network-box'), $('#network-list'));
  function airportText() {
    const a = airports[airportIndex],
      en = lang !== 'ru',
      role = airportRole(a);
    $('#airport-role').textContent = {
      main: en ? (lang === 'it' ? 'HUB PRINCIPALE' : 'MAIN HUB') : 'ОСНОВНОЙ ХАБ',
      favorite: en
        ? lang === 'it'
          ? 'AEROPORTO PREFERITO'
          : 'FAVOURITE AIRPORT'
        : 'ЛЮБИМЫЙ АЭРОПОРТ',
      frequent: en
        ? lang === 'it'
          ? 'DESTINAZIONE FREQUENTE'
          : 'FREQUENT DESTINATION'
        : 'ЧАСТОЕ НАПРАВЛЕНИЕ',
    }[role];
    $('#airport-role').dataset.role = role;
    const countries = new Set(airports.map((a) => a[8])).size;
    const countriesRu = {
      one: ' СТРАНА И ТЕРРИТОРИЯ',
      few: ' СТРАНЫ И ТЕРРИТОРИИ',
      many: ' СТРАН И ТЕРРИТОРИЙ',
    };
    $('#network-totals').textContent =
      airports.length +
      (en ? (lang === 'it' ? ' AEROPORTI / ' : ' AIRPORTS / ') : ' АЭРОПОРТОВ / ') +
      countries +
      (en
        ? lang === 'it'
          ? ' PAESI E TERRITORI'
          : ' COUNTRIES & TERRITORIES'
        : countriesRu[new Intl.PluralRules('ru').select(countries)]);
    $('#airport-code').textContent = a[0] + ' / ' + a[1];
    $('#airport-city').textContent = airportCity(a, lang);
    $('#airport-name').textContent = airportName(a, lang);
    $('#coordinates').textContent =
      Math.abs(a[6]).toFixed(2) +
      '° ' +
      (a[6] < 0 ? 'S' : 'N') +
      ' / ' +
      Math.abs(a[7]).toFixed(2) +
      '° ' +
      (a[7] < 0 ? 'W' : 'E');
    // The network of the log and the votes name their airports by code, not by a place in this list.
    $$('#network-list [data-airport]').forEach((b) => {
      const i = Number(b.dataset.airport),
        x = airports[i];
      b.querySelector('span').textContent = airportLabel(x, lang);
      b.setAttribute('aria-pressed', String(i === airportIndex));
      b.setAttribute('title', airportLabel(x, lang) + ' / ' + x[0] + ' — ' + airportName(x, lang));
    });
    $('#globe').setAttribute(
      'aria-label',
      (en
        ? lang === 'it'
          ? 'Rete di volo. Selezionato: '
          : 'Flight network. Selected: '
        : 'География полётов. Выбран: ') +
        airportLabel(a, lang) +
        ' / ' +
        a[0],
    );
    renderNetwork();
  }
  function modelText() {
    const a = fleet[aircraftIndex],
      other = fleet[otherIndex];
    const signature = (a) =>
      lang === 'it'
        ? {
            B77W: 'Estremità alari allungate · Grandi gondole GE90 · Carrelli principali a 6 ruote',
            A339: 'Winglet raccordati · Trent 7000 · Carrelli principali a 4 ruote',
            A333: 'Winglet angolati · Gondole sottili · Carrelli principali a 4 ruote',
            A35K: 'Estremità alari curve · Maschera della cabina · Carrelli principali a 6 ruote',
            B737: 'Winglet · CFM56 · Carrello principale a 2 ruote',
            A332: 'Cinque metri più corto dell’A330-300 · Deriva più alta · Winglet angolati',
            B738: 'Fusoliera media · CFM56 · Winglet · Due uscite sull’ala per lato',
            E190: 'Quattro posti per fila · CF34-10E sotto l’ala · Winglet angolati',
            CRJ7: 'Motori CF34-8C in coda · Impennaggio a T · Winglet',
            A321: 'Fusoliera allungata · CFM56 · Quattro coppie di porte · Wingtip fence',
          }[a.code]
        : airframe(a)[lang];
    $('#airframe-signature').textContent = other
      ? [a, other].map((q) => shortName(q) + ': ' + signature(q)).join('\n')
      : signature(a);
    $('#model-description').textContent =
      a.name +
      ' · ' +
      (lang !== 'ru'
        ? lang === 'it'
          ? 'Aereo preferito'
          : 'Favourite aircraft'
        : 'Один из моих фаворитов');
    const number = $(`[data-aircraft="${aircraftIndex}"] > span`).textContent;
    $('#model-index').textContent = a.code + ' / ' + (other ? other.code : number);
    $('#aircraft').setAttribute(
      'aria-label',
      (lang !== 'ru'
        ? lang === 'it'
          ? 'Modello stilizzato: '
          : 'Stylized model: '
        : 'Стилизованная модель: ') + [a, ...(other ? [other] : [])].map((q) => q.name).join(' + '),
    );
    comparisonTable();
  }
  const shortName = ({ name }) => name.slice(name.indexOf(' ') + 1);
  function metres(value) {
    const digits = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
    return value.toLocaleString(lang, digits) + (lang === 'ru' ? ' м' : ' m');
  }
  /** Figures of the two aircraft beside each other, under the controls (DA-FR-382). */
  function comparisonTable() {
    const select = $('#compare-with'),
      pair = [fleet[aircraftIndex], fleet[otherIndex]];
    select.replaceChildren(
      new Option({ ru: 'Не сравнивать', en: 'No comparison', it: 'Nessun confronto' }[lang], ''),
      ...$$('[data-aircraft]')
        .map((b) => +b.dataset.aircraft)
        .filter((index) => index !== aircraftIndex)
        .map((index) => new Option(shortName(fleet[index]), String(index))),
    );
    select.value = otherIndex === null ? '' : String(otherIndex);
    const sheet = $('#comparison');
    sheet.hidden = otherIndex === null;
    if (sheet.hidden) return;
    const row = (tag, cells) => {
      const line = document.createElement('tr');
      line.append(
        ...cells.map((text, i) => {
          const cell = document.createElement(tag === 'th' || i === 0 ? 'th' : 'td');
          if (cell.tagName === 'TH') cell.scope = tag === 'th' ? 'col' : 'row';
          cell.textContent = text;
          return cell;
        }),
      );
      return line;
    };
    const words = {
      ru: ['Размеры', 'Разница', 'Длина', 'Размах крыла'],
      en: ['Dimensions', 'Difference', 'Length', 'Wingspan'],
      it: ['Dimensioni', 'Differenza', 'Lunghezza', 'Apertura alare'],
    }[lang];
    sheet
      .querySelector('thead')
      .replaceChildren(row('th', [words[0], ...pair.map(shortName), words[1]]));
    sheet.querySelector('tbody').replaceChildren(
      ...[
        [words[2], pair.map((q) => q.overall ?? q.len)],
        [words[3], pair.map((q) => q.span)],
      ].map(([title, values]) => {
        const [one, two] = values.map((v) => Math.round(v * 10) / 10);
        return row('td', [title, metres(one), metres(two), metres(Math.abs(one - two))]);
      }),
    );
  }
  let atcPanelAnimation = null,
    atcContentAnimation = null;
  function finishAtcTransition() {
    if (atcPanelAnimation) {
      atcPanelAnimation.cancel();
      atcPanelAnimation = null;
    }
    if (atcContentAnimation) {
      atcContentAnimation.cancel();
      atcContentAnimation = null;
    }
    $('#procedure-panel').classList.remove('is-transitioning');
  }
  function selectTab(i, focus = false) {
    const panel = $('#procedure-panel'),
      changed = i !== tabIndex,
      from = panel.getBoundingClientRect().height;
    finishAtcTransition();
    tabIndex = i;
    $$('[data-tab]').forEach((b, j) => {
      b.setAttribute('aria-selected', String(i === j));
      b.tabIndex = i === j ? 0 : -1;
      if (focus && i === j) b.focus();
    });
    const contents = $$('[data-atc-panel]');
    contents.forEach((p) => {
      p.hidden = Number(p.dataset.atcPanel) !== i;
    });
    panel.setAttribute('aria-labelledby', 'tab-' + i);
    const to = panel.getBoundingClientRect().height,
      incoming = contents.find((p) => !p.hidden);
    if (!changed || !motion || document.hidden || typeof panel.animate !== 'function') return;
    panel.classList.add('is-transitioning');
    const heightAnimation = panel.animate([{ height: from + 'px' }, { height: to + 'px' }], {
      duration: 320,
      easing: 'cubic-bezier(.22,1,.36,1)',
    });
    atcPanelAnimation = heightAnimation;
    heightAnimation.onfinish = () => {
      if (atcPanelAnimation === heightAnimation) {
        atcPanelAnimation = null;
        panel.classList.remove('is-transitioning');
      }
    };
    if (incoming) {
      const contentAnimation = incoming.animate(
        [
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)' },
      );
      atcContentAnimation = contentAnimation;
      contentAnimation.onfinish = () => {
        if (atcContentAnimation === contentAnimation) atcContentAnimation = null;
      };
    }
  }
  if (hasGame) addEventListener('resize', finishAtcTransition);
  function localizePage() {
    if (hasDestinations) airportText();
    if (hasFleet) {
      modelText();
      articulationText();
      hangarHint();
      fleetLog();
    }
    if (hasLog) {
      flightText();
      renderSampleFlights();
    }
    if (hasGame) {
      $('#atc-copy-status').textContent = '';
      selectTab(tabIndex);
      ownshipReadout();
      gameText();
      radarTargetDetails();
      safetyText();
    }
  }
  document.addEventListener('aviation:language', (event) => {
    lang = event.detail;
    localizePage();
    if (charts) charts.translate();
  });
  let atcCopyTimer = 0;
  $('#copy-atc-callsign')?.addEventListener('click', async () => {
    clearTimeout(atcCopyTimer);
    const status = $('#atc-copy-status');
    try {
      await navigator.clipboard.writeText('DENISKOM');
      status.textContent =
        lang !== 'ru'
          ? lang === 'it'
            ? 'Nome utente copiato'
            : 'Username copied'
          : 'Ник скопирован';
    } catch (_) {
      status.textContent =
        lang !== 'ru'
          ? lang === 'it'
            ? 'Seleziona e copia DENISKOM sopra'
            : 'Select and copy DENISKOM above'
          : 'Выдели и скопируй DENISKOM выше';
    }
    atcCopyTimer = setTimeout(() => {
      status.textContent = '';
    }, 4000);
  });
  $$('[data-tab]').forEach((b) => {
    b.addEventListener('click', () => selectTab(+b.dataset.tab));
    b.addEventListener('keydown', (e) => {
      let i = tabIndex;
      if (['ArrowRight', 'ArrowDown'].includes(e.key)) i = (i + 1) % 3;
      else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) i = (i + 2) % 3;
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = 2;
      else return;
      e.preventDefault();
      selectTab(i, true);
    });
  });
  const surfaces = {};
  let ready = false;
  function makeSurface(id) {
    const el = $('#' + id);
    if (!el) return null;
    const c = el.getContext('2d'),
      s = { el, c, w: 0, h: 0, d: 1, visible: true };
    surfaces[id] = s;
    function size() {
      const r = el.getBoundingClientRect();
      s.w = r.width;
      s.h = r.height;
      if (id === 'radar') {
        const bitmap = radarBitmap(s.w, s.h, devicePixelRatio, window.DKAviation.light);
        if (el.width !== bitmap.width) el.width = bitmap.width;
        if (el.height !== bitmap.height) el.height = bitmap.height;
      } else {
        s.d = Math.min(devicePixelRatio || 1, window.DKAviation.light ? 1.25 : 1.75);
        el.width = Math.max(1, Math.round(s.w * s.d));
        el.height = Math.max(1, Math.round(s.h * s.d));
      }
      if (ready) draw();
    }
    size();
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(el);
    else addEventListener('resize', size);
    if (id === 'radar' && typeof matchMedia === 'function') {
      // Moving to a different display can change the DPR without resizing the CSS box.
      let resolution;
      function watchResolution() {
        resolution?.removeEventListener('change', watchResolution);
        resolution = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
        resolution.addEventListener('change', watchResolution);
        size();
      }
      watchResolution();
    }
    document.addEventListener('aviation:light', size);
    if ('IntersectionObserver' in window)
      new IntersectionObserver(
        (es) => {
          s.visible = es[0].isIntersecting;
          if (s.visible && ready) draw();
        },
        { rootMargin: '70px' },
      ).observe(el);
    return s;
  }
  function begin(s) {
    if (!s?.c || !s.w || !s.h) return null;
    if (s.el.id === 'radar') {
      // The integer bitmap dimensions may round differently on each axis.
      s.c.setTransform(s.el.width / s.w, 0, 0, s.el.height / s.h, 0, 0);
    } else s.c.setTransform(s.d, 0, 0, s.d, 0, 0);
    s.c.clearRect(0, 0, s.w, s.h);
    return s.c;
  }
  function line(c, x, y, a, b) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(a, b);
    c.stroke();
  }
  function path(c, p, close = false) {
    c.beginPath();
    p.forEach((v, i) => (i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])));
    if (close) c.closePath();
  }
  const model = makeSurface('aircraft'),
    globe = makeSurface('globe'),
    horizon = makeSurface('horizon'),
    radar = makeSurface('radar');
  // Procedural display models. Dimensions follow each airframe; not engineering meshes.

  // The same positions drive the lamp housings and the inexpensive 2D halos.
  // Points are in aircraft coordinates; gear lamps carry the nose-gear pivot.

  // Animate rigid parts without rebuilding the airframe on every frame.

  // A slow roll cycle: ailerons follow roll rate, not bank angle.
  function flightMotion(time, enabled = true) {
    if (!enabled) return { bank: 0, aileron: 0, elevator: 0 };
    const phase = time / 4400,
      bank = 0.055 * Math.sin(phase),
      aileron = 0.12 * Math.cos(phase),
      elevator = -0.055 * Math.sin(phase) ** 2;
    return { bank, aileron, elevator };
  }

  function articulatedPoint(p, part, a, gear = gearPosition, flaps = flapPosition) {
    if (!part || part.kind === 'glazing') return p;
    if (part.kind === 'fan') {
      const x = p[0] - part.x,
        y = p[1] - part.y,
        co = Math.cos(fanAngle),
        si = Math.sin(fanAngle);
      return [part.x + x * co - y * si, part.y + x * si + y * co, p[2]];
    }
    const g = smoothStep(gear),
      f = smoothStep(part.kind === 'slat' ? Math.min(1, flaps * 1.18) : flaps);
    if (part.kind === 'mainGear') {
      const pivot = part.pivot,
        q = p.map((v, i) => v - pivot[i]),
        t = -part.sign * (1 - g) * Math.PI * 0.49;
      return [
        pivot[0] + q[0] * Math.cos(t) - q[1] * Math.sin(t),
        pivot[1] + q[0] * Math.sin(t) + q[1] * Math.cos(t),
        p[2],
      ];
    }
    if (part.kind === 'door') {
      const open = typeof doorPosition === 'undefined' ? 0 : doorPosition;
      if (part.move === 'slide') {
        // Out of the frame first, then forward along the side (DA-FR-381).
        const out = smoothStep(Math.min(1, open / 0.4)),
          along = smoothStep(Math.max(0, (open - 0.25) / 0.75));
        return [p[0] + part.sign * 0.44 * out, p[1], p[2] - part.reach * along];
      }
      const swing = { stairs: -140, upward: 105, inward: -78 }[part.move],
        t = part.sign * swing * smoothStep(open) * D,
        x = p[0] - part.pivot[0],
        y = p[1] - part.pivot[1];
      return [
        part.pivot[0] + x * Math.cos(t) - y * Math.sin(t),
        part.pivot[1] + x * Math.sin(t) + y * Math.cos(t),
        p[2],
      ];
    }
    if (part.kind === 'noseGear') {
      const z = part.pivot[2],
        y = part.pivot[1],
        qy = p[1] - y,
        qz = p[2] - z,
        t = -(1 - g) * Math.PI * 0.49;
      return [
        p[0],
        y + qy * Math.cos(t) - qz * Math.sin(t) + (1 - g) * 0.95,
        z + qy * Math.sin(t) + qz * Math.cos(t),
      ];
    }
    if (
      part.kind === 'flap' ||
      part.kind === 'slat' ||
      part.kind === 'spoiler' ||
      part.kind === 'aileron' ||
      part.kind === 'elevator'
    ) {
      const slat = part.kind === 'slat',
        chord = part.chord ?? (slat ? 0.075 : 0.72);
      const h = part.hinge,
        e = part.end,
        origin = slat
          ? wingGeometry(a).point(h, chord, part.sign, part.device === 'krueger' ? -1 : 0)
          : [part.sign * h[0], h[1], h[2] + h[3] * chord],
        end = slat
          ? wingGeometry(a).point(e, chord, part.sign, part.device === 'krueger' ? -1 : 0)
          : [part.sign * e[0], e[1], e[2] + e[3] * chord],
        axis = end.map((v, i) => v - origin[i]),
        n = Math.hypot(...axis),
        k = axis.map((v) => v / n),
        q = p.map((v, i) => v - origin[i]),
        control =
          part.kind === 'spoiler'
            ? typeof speedbrakePosition === 'undefined'
              ? 0
              : speedbrakePosition
            : part.kind === 'elevator'
              ? typeof motion !== 'undefined' && motion
                ? flightMotion(systemsClock).elevator
                : 0
              : part.kind === 'aileron'
                ? typeof motion !== 'undefined' && motion
                  ? flightMotion(systemsClock).aileron * part.sign
                  : 0
                : f,
        t =
          part.sign *
          control *
          (part.kind === 'spoiler'
            ? -45
            : part.kind === 'aileron' || part.kind === 'elevator'
              ? 50
              : (part.deflection ?? (slat ? -16 : 32))) *
          D,
        co = Math.cos(t),
        si = Math.sin(t),
        dot = k.reduce((v, x, i) => v + x * q[i], 0),
        cross = [k[1] * q[2] - k[2] * q[1], k[2] * q[0] - k[0] * q[2], k[0] * q[1] - k[1] * q[0]];
      return q.map(
        (v, i) =>
          origin[i] +
          v * co +
          cross[i] * si +
          k[i] * dot * (1 - co) +
          (part.kind === 'spoiler' || part.kind === 'aileron' || part.kind === 'elevator'
            ? 0
            : i === 2
              ? (part.extension ??
                  (slat ? -(a.r * 0.12 + 0.12) : airframe(a).narrow ? 0.62 : 0.9)) *
                f *
                (slat ? (e[0] - h[0]) / Math.hypot(e[0] - h[0], e[2] - h[2]) : 1)
              : i === 1
                ? (part.drop ?? (slat ? -0.1 : part.component === 'aft-element' ? -0.09 : 0)) * f
                : slat
                  ? ((-(part.extension || 0) * part.sign * (e[2] - h[2])) /
                      Math.hypot(e[0] - h[0], e[2] - h[2])) *
                    f
                  : 0),
      );
    }
    return p;
  }
  // Small local pulses: navigation lamps stay steady; strobes use a double flash.
  function aircraftLampLevels(time, code = 'A339') {
    const pulse = (start, width, t) => {
      const x = (t - start) / width;
      return x >= 0 && x <= 1 ? Math.sin(Math.PI * x) ** 2 : 0;
    };
    const strobeTime = time % 1550,
      beaconTime = time % 1350;
    return {
      strobe: Math.max(
        pulse(40, 75, strobeTime),
        code.startsWith('A') ? pulse(205, 75, strobeTime) : 0,
      ),
      beacon: pulse(30, 240, beaconTime),
      lowerBeacon: pulse(380, 240, beaconTime),
    };
  }
  function drawAircraftLights(c, project, ca, sa, pitch, scale, a = fleet[aircraftIndex]) {
    if (!lightsOn) return;
    const levels = motion
        ? aircraftLampLevels(systemsClock, a.code)
        : { strobe: 0, beacon: 0, lowerBeacon: 0 },
      eye = [sa * Math.cos(pitch), Math.sin(pitch), -ca * Math.cos(pitch)];
    const lamps = aircraftLightLayout(a);
    for (const light of lamps) {
      if (wire && !['navigation', 'strobe', 'beacon', 'lowerBeacon'].includes(light.group))
        continue;
      if (light.part && gearPosition < 0.9) continue;
      const point = light.part ? articulatedPoint(light.point, light.part, a) : light.point;
      if (!aircraftLightVisible(point, light.normal, a, eye)) continue;
      let level =
        light.group === 'strobe'
          ? levels.strobe
          : light.group === 'beacon' || light.group === 'lowerBeacon'
            ? 0.12 + 0.88 * levels[light.group]
            : light.group === 'scan'
              ? 0.36
              : light.group === 'landing'
                ? gearPosition > 0.9 || flapPosition > 0.5
                  ? 0.88
                  : 0.0
                : 0.72;
      if (level <= 0.01) continue;
      const p = project(point),
        axis = light.normal,
        facing = Math.max(
          0,
          axis.reduce((value, n, i) => value + n * eye[i], 0) / Math.hypot(...axis),
        ),
        directional = light.group === 'landing' || light.group === 'taxi',
        intensity = level * (directional ? 0.28 + 0.72 * facing ** 4 : 0.68 + 0.32 * facing),
        radius = light.size * Math.min(1.35, Math.max(0.65, scale / 10)),
        glowRadius = radius * (directional ? 10 : light.group === 'strobe' ? 4 : 3.2);
      c.save();
      // A compact optical halo keeps the wingtip readable. All projections use
      // the same mount as the physical lens and the existing occlusion test.
      const halo = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], glowRadius);
      halo.addColorStop(
        0,
        light.color +
          Math.round(intensity * 155)
            .toString(16)
            .padStart(2, '0'),
      );
      halo.addColorStop(
        0.28,
        light.color +
          Math.round(intensity * 48)
            .toString(16)
            .padStart(2, '0'),
      );
      halo.addColorStop(1, light.color + '00');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(p[0], p[1], glowRadius, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = Math.min(1, intensity * 1.25);
      c.fillStyle = light.color;
      c.beginPath();
      c.arc(p[0], p[1], radius * 0.7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.globalAlpha = intensity * (directional ? 0.96 : 0.72);
      c.beginPath();
      c.arc(p[0], p[1], radius * 0.24, 0, Math.PI * 2);
      c.fill();
      if (directional && facing > 0.65) {
        c.strokeStyle = light.color;
        c.globalAlpha = intensity * 0.55;
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(p[0] - radius * 6, p[1]);
        c.lineTo(p[0] + radius * 6, p[1]);
        c.stroke();
      }
      c.restore();
    }
  }
  const aircraftRenderer = window.createAircraftRenderer?.() || null,
    aircraftWireframe = window.createAircraftWireframe?.() || null;
  // Each aircraft of a comparison keeps its own buffers; the second drawing starts with the first one.
  let otherRenderer = null;
  const planeMeshes = new Map();
  function getPlaneMesh(a, wireframe = false) {
    const key = a.code + (wireframe ? ':wire' : ':solid');
    if (!planeMeshes.has(key)) planeMeshes.set(key, buildPlane(a, wireframe));
    return planeMeshes.get(key);
  }
  // The first model is built after the page is on the screen (DA-FR-344).
  let faces = null,
    hangarOpen = false,
    planeDrawRequest = 0;
  function requestPlaneDraw() {
    if (!planeDrawRequest)
      planeDrawRequest = requestAnimationFrame(() => {
        planeDrawRequest = 0;
        drawPlane();
      });
  }
  let cloudSprite = null;
  function drawPlane() {
    if (!faces) return;
    if (planeDrawRequest) {
      cancelAnimationFrame(planeDrawRequest);
      planeDrawRequest = 0;
    }
    const c = begin(model);
    if (!c) return;
    const w = model.w,
      h = model.h,
      rot = visualAngle,
      ca = Math.cos(rot),
      sa = Math.sin(rot),
      pitch = Math.max(-1.15, Math.min(Math.PI / 2, visualPitch + viewPitch)),
      scale = Math.min(w / 94, h / 51) * visualZoom;
    // Keep drag axes aligned with the screen instead of rolling the model automatically.
    const bank = 0;
    function bankPoint(point) {
      return [
        point[0] * Math.cos(bank) - point[1] * Math.sin(bank),
        point[0] * Math.sin(bank) + point[1] * Math.cos(bank),
        point[2],
      ];
    }
    function projectAt(point, focus) {
      const p = bankPoint(point).map((v, i) => v - focus[i]);
      const x = p[0] * ca + p[2] * sa,
        z = -p[0] * sa + p[2] * ca,
        depth = z * Math.cos(pitch) - p[1] * Math.sin(pitch),
        perspective = 155 / (155 + depth * visualPerspective);
      return [
        w / 2 + x * scale * perspective,
        h * 0.48 + (-p[1] * Math.cos(pitch) - z * Math.sin(pitch)) * scale * perspective,
        depth,
      ];
    }
    if (motion) {
      // Draw a cached cloud sprite in independent layers to give the background
      // shape and depth without recalculating dozens of gradients every frame.
      if (!cloudSprite) {
        cloudSprite = document.createElement('canvas');
        cloudSprite.width = 640;
        cloudSprite.height = 220;
        const cc = cloudSprite.getContext('2d');
        if (cc) {
          const puffs = [
            [85, 148, 100, 45],
            [175, 138, 128, 55],
            [267, 130, 146, 66],
            [365, 143, 139, 54],
            [476, 150, 137, 48],
            [122, 125, 67, 50],
            [205, 98, 69, 65],
            [275, 86, 78, 70],
            [343, 105, 77, 62],
            [424, 118, 88, 53],
          ];
          for (const [x, y, rx, ry] of puffs) {
            cc.save();
            cc.translate(x, y);
            cc.scale(1, ry / rx);
            const shade = cc.createRadialGradient(0, -rx * 0.15, 0, 0, 0, rx);
            shade.addColorStop(0, 'rgba(194,220,239,.27)');
            shade.addColorStop(0.42, 'rgba(143,185,214,.16)');
            shade.addColorStop(1, 'rgba(107,157,193,0)');
            cc.fillStyle = shade;
            cc.beginPath();
            cc.arc(0, 0, rx, 0, Math.PI * 2);
            cc.fill();
            cc.restore();
          }
        }
      }
      c.save();
      for (let i = 0; i < 4; i++) {
        const layer = i % 2,
          width = w * (layer ? 0.62 : 0.8),
          x =
            (((((i * 0.57 - systemsClock * (layer ? 0.000009 : 0.000015)) % 1.8) + 1.8) % 1.8) -
              0.4) *
            w,
          y = h * (0.1 + (i % 3) * 0.27);
        c.globalAlpha = layer ? 0.7 : 0.95;
        c.drawImage(cloudSprite, x, y, width, (width * 220) / 640);
      }
      c.globalAlpha = 1;
      // Tapered, gently curving streamlines make the airflow visible without
      // attaching the motion to the aircraft or drawing across its surface.
      for (let i = 0; i < 18; i++) {
        const speed = 0.000055 + (i % 3) * 0.000025,
          x = (((((i * 0.183 - systemsClock * speed) % 1.4) + 1.4) % 1.4) - 0.2) * w,
          y = h * (0.08 + ((i * 0.317) % 0.84)),
          length = w * (0.04 + (i % 4) * 0.016),
          rise = h * (0.006 + (i % 3) * 0.003);
        const flow = c.createLinearGradient(x, y, x + length, y);
        flow.addColorStop(0, 'rgba(167,219,249,0)');
        flow.addColorStop(0.45, 'rgba(167,219,249,.37)');
        flow.addColorStop(1, 'rgba(167,219,249,0)');
        c.strokeStyle = flow;
        c.lineWidth = i % 4 === 0 ? 1.3 : 0.85;
        c.beginPath();
        c.moveTo(x, y);
        c.bezierCurveTo(x + length * 0.3, y - rise, x + length * 0.7, y + rise, x + length, y);
        c.stroke();
      }
      c.restore();
    }
    c.strokeStyle = '#6baaff1a';
    c.lineWidth = 0.7;
    c.beginPath();
    c.ellipse(w / 2, h * 0.6, w * 0.35, h * 0.27, 0, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([2, 8]);
    c.beginPath();
    c.ellipse(w / 2, h * 0.6, w * 0.43, h * 0.34, 0, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    if (otherIndex === null) {
      drawAircraft(fleet[aircraftIndex], faces, visualFocus, aircraftRenderer);
      return;
    }
    otherRenderer ??= window.createAircraftRenderer?.() || null;
    const { centres } = modelTarget();
    [
      [fleet[aircraftIndex], faces, visualFocus, aircraftRenderer],
      [fleet[otherIndex], getPlaneMesh(fleet[otherIndex]), otherFocus, otherRenderer],
    ].forEach(([a, solid, focus, own], i) => {
      const [x, y] = centres[i];
      c.save();
      c.translate((x - 0.5) * w, (y - 0.48) * h);
      drawAircraft(a, solid, focus, own);
      c.restore();
      c.fillStyle = '#b9cbe0';
      c.font = '600 13px ' + getComputedStyle(document.body).fontFamily;
      c.textAlign = 'center';
      c.fillText(
        shortName(a) + ' · ' + metres(a.overall ?? a.len),
        x * w,
        i && y > 0.5 ? h * 0.54 : 24,
      );
      c.textAlign = 'left';
    });

    function drawAircraft(a, faces, focus, own) {
      const project = (point) => projectAt(point, focus);
      const renderer = wire ? aircraftWireframe : own,
        mesh = wire ? getPlaneMesh(a, true) : faces;
      const rendered = renderer?.draw(c, mesh, {
        width: w,
        height: h,
        dpr: model.d,
        angle: rot,
        pitch,
        roll: bank,
        scale,
        focus,
        perspective: visualPerspective,
        // The light view goes without the texture of the skin (DA-FR-415).
        plain: Boolean(window.DKAviation?.light),
        gear: gearPosition,
        pose: [gearPosition, flapPosition, speedbrakePosition, doorPosition].join(),
        transform: (p, part) => articulatedPoint(p, part, a),
      });
      model.el.dataset.renderer = rendered ? renderer.mode : 'canvas';
      if (!rendered) {
        const sorted = faces
          .filter((f) => !['mainGear', 'noseGear'].includes(f.part?.kind) || gearPosition > 0.005)
          .map((f) => {
            const p = f.p.map((p) => articulatedPoint(p, f.part, a));
            return { ...f, p, q: p.map(project) };
          });
        const glazing = sorted.filter(
          (f) =>
            ['glazing', 'window', 'decal'].includes(f.part?.kind) &&
            f.part.normal[0] * (-sa * Math.cos(pitch)) +
              f.part.normal[1] * -Math.sin(pitch) +
              f.part.normal[2] * ca * Math.cos(pitch) <
              0,
        );
        const opaque = sorted.filter((f) => !['glazing', 'window', 'decal'].includes(f.part?.kind));
        opaque.sort(
          (a, b) =>
            b.q.reduce((s, p) => s + p[2], 0) / b.q.length -
            a.q.reduce((s, p) => s + p[2], 0) / a.q.length,
        );
        for (const f of [...opaque, ...glazing]) {
          path(c, f.q, true);
          if (wire) {
            c.fillStyle = 'rgba(40,89,145,.025)';
            c.strokeStyle = f.edge ? '#8fcfff90' : '#6ca8d630';
            c.lineWidth = 0.65;
            c.fill();
            c.stroke();
          } else {
            const p = f.p,
              u = p[1].map((v, i) => v - p[0][i]),
              v = p[2].map((v, i) => v - p[0][i]),
              nx = u[1] * v[2] - u[2] * v[1],
              ny = u[2] * v[0] - u[0] * v[2],
              nz = u[0] * v[1] - u[1] * v[0],
              n = Math.hypot(nx, ny, nz) || 1,
              light = 0.68 + 0.32 * Math.abs((ny * 0.85 + nx * 0.25 + nz * 0.25) / n);
            c.fillStyle = 'rgb(' + f.color.map((x) => Math.round(x * light)).join(',') + ')';
            c.fill();
            if (f.edge) {
              c.strokeStyle = c.fillStyle;
              c.lineWidth = 0.35;
              c.stroke();
            }
          }
        }
      }

      drawAircraftLights(c, project, ca, sa, pitch, scale, a);
    }
  }

  $$('[data-aircraft]').forEach((b) =>
    b.addEventListener('click', () => {
      const before = aircraftIndex;
      aircraftIndex = +b.dataset.aircraft;
      // The aircraft that stood beside is chosen: the two change places.
      if (otherIndex === aircraftIndex) otherIndex = before === aircraftIndex ? null : before;
      save('dk-aviation-aircraft', String(aircraftIndex));
      if (hangarOpen) faces = getPlaneMesh(fleet[aircraftIndex]);
      $$('[data-aircraft]').forEach((n) => n.setAttribute('aria-pressed', String(n === b)));
      modelText();
      fleetLog();
      configureFlaps();
      articulationText();
      if (motion)
        model.el.animate?.(
          [
            { opacity: 0.15, filter: 'blur(5px)', transform: 'translateY(10px)' },
            { opacity: 1, filter: 'blur(0)', transform: 'none' },
          ],
          { duration: 500, easing: 'ease-out' },
        );
      if (!motion) snapModel();
      drawPlane();
    }),
  );
  $('#compare-with')?.addEventListener('change', ({ target }) => {
    otherIndex = target.value === '' ? null : Number(target.value);
    hangarHint(otherIndex === null ? 'pick' : 'compare');
    modelText();
    if (otherIndex !== null) otherFocus = [...modelTarget().otherFocus];
    if (!motion) snapModel();
    drawPlane();
  });
  $$('[data-view]').forEach((b) =>
    b.addEventListener('click', () => {
      wire = b.dataset.view === 'wire';
      save('dk-aviation-aircraft-view', b.dataset.view);
      $$('[data-view]').forEach((n) => n.setAttribute('aria-pressed', String(n === b)));
      drawPlane();
    }),
  );
  $('#rotation')?.addEventListener('input', (e) => {
    autoTurnResume = phase + 7000;
    leaveFixedView();
    angle = +e.target.value * D;
    visualAngle = angle;
    requestPlaneDraw();
  });
  if (model)
    bindModelGestures(model.el, {
      read: () => ({
        angle,
        // A gesture that begins in a fixed view goes on from its direction.
        pitch: fixedView() ? visualPitch - 0.25 : viewPitch,
        zoom,
      }),
      rotate: (nextAngle, nextPitch) => {
        leaveFixedView();
        angle = ((((nextAngle + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
        viewPitch = Math.max(-1.2, Math.min(Math.PI / 2 - 0.25, nextPitch));
        $('#rotation').value = Math.round(angle / D);
        visualAngle = angle;
        if (!motion) visualZoom = modelTarget().zoom * zoom;
        requestPlaneDraw();
      },
      zoom: (value) => {
        zoom = Math.max(0.8, Math.min(3, value));
        visualZoom = modelTarget().zoom * zoom;
        autoTurnResume = phase + 7000;
        requestPlaneDraw();
      },
      dragging: (active) => {
        dragging = active;
        autoTurnResume = active ? Infinity : phase + 7000;
      },
    });
  if (model && $('#hangar-large'))
    bindLargeModel({
      dialog: $('#hangar-large'),
      opener: $('#hangar-large-open'),
      onChange: () => {
        if (!motion) snapModel();
        requestPlaneDraw();
      },
    });
  // The page turns the aircraft while the hangar scrolls by (DA-FR-235).
  document.addEventListener('aviation:turn', ({ detail: degrees }) => {
    if (!model || dragging || detail !== 'all' || window.DKAviation.light) return;
    angle = ((angle + degrees * D + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    $('#rotation').value = Math.round(angle / D);
    requestPlaneDraw();
  });
  // A geographic texture is sampled on a sphere: no backside polygon chords or dateline seams.
  let earthPixels;
  const earthCache = new Map();
  function sampleEarthTexture() {
    const earthTexture = document.createElement('canvas');
    earthTexture.width = 1440;
    earthTexture.height = 720;
    const earthContext = earthTexture.getContext('2d', { willReadFrequently: true });
    earthContext.fillStyle = '#07182c';
    earthContext.fillRect(0, 0, 1440, 720);
    for (const poly of window.DK_LAND ?? []) {
      earthContext.beginPath();
      for (const ring of poly) {
        ring.forEach((q, i) => {
          const x = (q[0] + 180) * 4,
            y = (90 - q[1]) * 4;
          i ? earthContext.lineTo(x, y) : earthContext.moveTo(x, y);
        });
        earthContext.closePath();
      }
      earthContext.fillStyle = '#366b93';
      earthContext.fill('evenodd');
      earthContext.strokeStyle = '#82b5cf';
      earthContext.lineWidth = 1.1;
      earthContext.stroke();
    }
    return earthContext.getImageData(0, 0, 1440, 720).data;
  }
  // The Earth of Three.js is read when a globe comes near; until then, without WebGL and with a
  // request to save data the flat drawing below stays (DA-FR-238).
  let earthScene = null;
  function readEarthScene() {
    const script = document.createElement('script');
    script.src =
      document.body.dataset.siteRoot +
      ('globe-scene.js?v=367' +
        (document.body.dataset.runtimeRevision
          ? '&r=' + document.body.dataset.runtimeRevision
          : ''));
    script.addEventListener('load', () => {
      try {
        earthScene = window.DKEarth(window.DK_LAND ?? []);
      } catch {
        return;
      }
      if (ready) draw();
    });
    document.head.append(script);
  }
  const globePanels = $$('#globe, #route-globe');
  if (globePanels.length && 'IntersectionObserver' in window && !navigator.connection?.saveData) {
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
        near.disconnect();
        readEarthScene();
      },
      { rootMargin: '400px' },
    );
    globePanels.forEach((panel) => near.observe(panel));
  }
  function drawEarth(c, cx, cy, r, lat, lon, key) {
    // The map of airports shows day and night of this minute, a flight of the log does not.
    const view = { x: cx, y: cy, radius: r, latitude: lat, longitude: lon, now: key === 'bases' };
    if (earthScene?.(c, view)) return;
    earthPixels ??= sampleEarthTexture();
    let cache = earthCache.get(key);
    if (!cache) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 360;
      cache = { canvas, ctx: canvas.getContext('2d'), lat: Infinity, lon: Infinity };
      earthCache.set(key, cache);
    }
    if (Math.abs(cache.lat - lat) > 0.12 || Math.abs(cache.lon - lon) > 0.12) {
      cache.lat = lat;
      cache.lon = lon;
      const n = 360,
        image = cache.ctx.createImageData(n, n),
        data = image.data,
        sl = Math.sin(lat * D),
        cl = Math.cos(lat * D);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const x = (i + 0.5 - n / 2) / (n / 2),
            y = (n / 2 - j - 0.5) / (n / 2),
            rr = x * x + y * y;
          if (rr >= 1) continue;
          const z = Math.sqrt(1 - rr),
            phi = Math.asin(Math.max(-1, Math.min(1, y * cl + z * sl))),
            lambda = lon * D + Math.atan2(x, z * cl - y * sl),
            u = (((lambda / (2 * Math.PI) + 0.5) % 1) + 1) % 1,
            v = 0.5 - phi / Math.PI,
            src = (Math.min(719, Math.floor(v * 720)) * 1440 + Math.floor(u * 1440)) * 4,
            k = (j * n + i) * 4,
            light = 0.36 + 0.64 * Math.max(0, -x * 0.35 + y * 0.4 + z * 0.84),
            rim = Math.pow(1 - z, 3) * 30;
          for (let q = 0; q < 3; q++)
            data[k + q] = Math.min(
              255,
              earthPixels[src + q] * light + (q === 2 ? rim : q === 1 ? rim * 0.5 : 0),
            );
          data[k + 3] = Math.min(255, (1 - rr) * n * 255);
        }
      cache.ctx.putImageData(image, 0, 0);
    }
    c.save();
    c.shadowColor = '#328fe94d';
    c.shadowBlur = 22;
    c.drawImage(cache.canvas, cx - r, cy - r, r * 2, r * 2);
    c.shadowBlur = 0;
    c.strokeStyle = '#91cfff55';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
  function vector(lat, lon) {
    lat *= D;
    lon *= D;
    return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
  }
  function geo(v) {
    return [Math.asin(Math.max(-1, Math.min(1, v[1]))) / D, Math.atan2(v[2], v[0]) / D];
  }
  function arc(a, b, t) {
    const u = vector(a[6], a[7]),
      v = vector(b[6], b[7]),
      dot = Math.max(
        -1,
        Math.min(
          1,
          u.reduce((s, x, i) => s + x * v[i], 0),
        ),
      ),
      omega = Math.acos(dot);
    if (omega < 0.001) return [a[6], a[7]];
    const so = Math.sin(omega);
    return geo(u.map((x, i) => (x * Math.sin((1 - t) * omega) + v[i] * Math.sin(t * omega)) / so));
  }
  let airportHits = [];
  // Places as points of a unit sphere are counted once: a turn of the globe then only moves them.
  const meridians = [];
  for (let lat = -60; lat <= 60; lat += 30) {
    const row = [];
    for (let lon = -180; lon <= 180; lon += 4) row.push(vector(lat, lon));
    meridians.push(row);
  }
  for (let lon = -180; lon < 180; lon += 30) {
    const row = [];
    for (let lat = -90; lat <= 90; lat += 4) row.push(vector(lat, lon));
    meridians.push(row);
  }
  function camera(view, cx, cy, r) {
    const [sl, cl, so, co] = [
      Math.sin(view.latitude * D),
      Math.cos(view.latitude * D),
      Math.sin(view.longitude * D),
      Math.cos(view.longitude * D),
    ];
    return ([x, y, z], lift = 1) => {
      const near = x * co + z * so;
      return [
        cx + r * lift * (z * co - x * so),
        cy - r * lift * (y * cl - near * sl),
        y * sl + near * cl,
      ];
    };
  }
  function drawLine(c, proj, points, lift) {
    let prev = false;
    points.forEach((point, k) => {
      const p = proj(point, lift?.(k / (points.length - 1)));
      if (p[2] > 0.01) {
        if (prev) c.lineTo(p[0], p[1]);
        else c.moveTo(p[0], p[1]);
      }
      prev = p[2] > 0.01;
    });
  }
  function drawGrid(c, proj) {
    c.strokeStyle = '#75b8ff19';
    c.lineWidth = 0.6;
    c.beginPath();
    for (const row of meridians) drawLine(c, proj, row);
    c.stroke();
  }
  const STEPS = 40;
  const bow = (t) => 1 + Math.sin(t * Math.PI) * 0.13;
  let ways = { from: -1, lines: [] };
  function waysFrom(index) {
    if (ways.from !== index)
      ways = {
        from: index,
        lines: airports.map((a, i) =>
          i === index
            ? null
            : Array.from({ length: STEPS + 1 }, (_, k) =>
                vector(...arc(airports[index], a, k / STEPS)),
              ),
        ),
      };
    return ways.lines;
  }
  const airportPoints = airports.map((a) => vector(a[6], a[7]));
  const globeRadius = () => Math.min(globe.w * 0.405, globe.h * 0.375);
  function drawGlobe() {
    const c = begin(globe);
    if (!c) return;
    const w = globe.w,
      h = globe.h,
      r = globeRadius(),
      cx = w / 2,
      cy = h * 0.455,
      proj = camera(airportView, cx, cy, r);
    const glow = c.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.05, cx, cy, r * 1.1);
    glow.addColorStop(0, '#102644');
    glow.addColorStop(0.85, '#080f1d');
    glow.addColorStop(1, '#07101b');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#73baff50';
    c.lineWidth = 0.8;
    c.stroke();
    c.strokeStyle = '#73baff15';
    c.beginPath();
    c.arc(cx, cy, r + 8, 0, Math.PI * 2);
    c.stroke();
    drawEarth(c, cx, cy, r, airportView.latitude, airportView.longitude, 'bases');
    drawGrid(c, proj);
    waysFrom(airportIndex).forEach((line, i) => {
      if (!line) return;
      const a = airports[i];
      c.beginPath();
      drawLine(c, proj, line, bow);
      c.strokeStyle = isMainHub(a)
        ? '#c2ff8a66'
        : airportRole(a) === 'favorite'
          ? '#ffc57855'
          : '#73baff38';
      c.lineWidth = 0.8;
      c.stroke();
      const t = (phase * 0.000035 + i * 0.13) % 1,
        k = Math.floor(t * STEPS),
        part = t * STEPS - k,
        p = proj(
          line[k].map((n, axis) => n + (line[k + 1][axis] - n) * part),
          bow(t),
        );
      if (p[2] > 0.01) {
        c.fillStyle = '#c2ff8a';
        c.beginPath();
        c.arc(p[0], p[1], 1.6, 0, Math.PI * 2);
        c.fill();
      }
    });
    airportHits = [];
    const names = [];
    airports.forEach((a, i) => {
      const p = proj(airportPoints[i], 1.01);
      if (p[2] < 0) return;
      airportHits.push({ i, x: p[0], y: p[1] });
      const chosen = i === airportIndex,
        main = isMainHub(a),
        favorite = airportRole(a) === 'favorite',
        accent = main ? '#c2ff8a' : favorite ? '#ffc578' : '#93caff';
      c.fillStyle = chosen ? '#effaff' : accent;
      c.beginPath();
      c.arc(p[0], p[1], chosen ? 3.8 : main ? 3 : favorite ? 2.7 : 2, 0, Math.PI * 2);
      c.fill();
      if (main || favorite) {
        c.strokeStyle = accent + '88';
        c.lineWidth = 0.8;
        c.beginPath();
        c.arc(p[0], p[1], 6.2, 0, Math.PI * 2);
        c.stroke();
      }
      if (chosen) {
        c.strokeStyle = accent + '99';
        c.beginPath();
        c.arc(p[0], p[1], 10 + (motion ? (Math.sin(phase * 0.002) + 1) * 2 : 0), 0, Math.PI * 2);
        c.stroke();
      }
      if (chosen || main) {
        names[chosen ? 'unshift' : 'push']({ name: a[0], x: p[0], y: p[1], main });
      }
    });
    // Neighbours such as LIRF and LIRN: a name takes the first free place around its point.
    c.font = '10px monospace';
    const taken = [];
    for (const { name, x, y, main } of names) {
      const wide = c.measureText(name).width;
      const free = [
        [15, -12],
        [15, 14],
        [-15 - wide, -12],
        [-15 - wide, 14],
      ].find(([dx, dy]) =>
        taken.every(
          (box) =>
            Math.abs(box.y - y - dy) > 12 || x + dx > box.x + wide + 4 || x + dx + wide + 4 < box.x,
        ),
      );
      if (!free) continue;
      taken.push({ x: x + free[0], y: y + free[1] });
      c.fillStyle = main ? '#d8fbbf' : '#c4e4ff';
      c.fillText(name, x + free[0], y + free[1]);
    }
  }

  function selectAirport(i) {
    if (networkButtons[i].hidden) {
      networkRole = airportRole(airports[i]);
      resetNetworkFilters();
      const group = airports
        .map((a, j) => ({ a, i: j }))
        .filter((x) => airportRole(x.a) === networkRole);
      networkExpanded = group.findIndex((x) => x.i === i) >= 6;
    }
    airportIndex = i;
    targetLon = airports[i][7];
    targetLat = airports[i][6] * 0.72;
    airportHand?.stop();
    if (!motion) {
      airportView.longitude = targetLon;
      airportView.latitude = targetLat;
    }
    airportText();
    drawGlobe();
  }
  const airportHand =
    globe &&
    turnable(globe.el, {
      radius: globeRadius,
      centre: airportView,
      draw: drawGlobe,
      // The chosen airport no longer pulls the globe back.
      taken: () => {
        targetLon = targetLat = null;
        globe.el.dataset.turned = '';
      },
    });
  globe?.el.addEventListener('click', (e) => {
    if (airportHand.dragged()) return;
    const r = globe.el.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top;
    const hit = airportHits
      .filter((p) => Math.hypot(p.x - x, p.y - y) < 14)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (hit) selectAirport(hit.i);
  });
  function drawHorizon() {
    const c = begin(horizon);
    if (!c) return;
    const w = horizon.w,
      h = horizon.h,
      s = Math.min(w / 300, h / 330),
      cx = w / 2,
      cy = h * 0.48;
    c.save();
    c.translate(cx, cy);
    c.scale(s, s);
    c.save();
    c.beginPath();
    c.rect(-90, -102, 180, 204);
    c.clip();
    c.rotate(-bank * D);
    c.translate(0, pitch * 4.4);
    const g = c.createLinearGradient(0, -150, 0, 150);
    g.addColorStop(0, '#17496b');
    g.addColorStop(0.5, '#0b253b');
    g.addColorStop(0.501, '#243229');
    g.addColorStop(1, '#0b1718');
    c.fillStyle = g;
    c.fillRect(-350, -350, 700, 700);
    c.strokeStyle = '#99d9ff';
    c.lineWidth = 1;
    line(c, -300, 0, 300, 0);
    c.font = '9px monospace';
    c.textAlign = 'center';
    c.fillStyle = '#c5e9ff';
    for (let i = -40; i <= 40; i += 5) {
      if (!i) continue;
      const y = -i * 4.4,
        len = i % 10 ? 20 : 38;
      c.setLineDash(i < 0 ? [3, 3] : []);
      line(c, -len, y, -7, y);
      line(c, 7, y, len, y);
      if (i % 10 === 0) {
        c.fillText(Math.abs(i), -len - 12, y + 3);
        c.fillText(Math.abs(i), len + 12, y + 3);
      }
    }
    c.setLineDash([]);
    c.restore();
    // Fixed aircraft symbol and flight director.
    c.strokeStyle = '#ffc98c';
    c.lineWidth = 2;
    path(c, [
      [-43, 0],
      [-15, 0],
      [-8, 7],
      [0, 0],
      [8, 7],
      [15, 0],
      [43, 0],
    ]);
    c.stroke();
    c.strokeStyle = '#eeb5ff';
    c.lineWidth = 1.5;
    const fdX = Math.max(-35, Math.min(35, (targetBank - bank) * 1.5)),
      fdY = Math.max(-35, Math.min(35, (pitch - targetPitch) * 4.4));
    line(c, -35, fdY, 35, fdY);
    line(c, fdX, -27, fdX, 27);
    // Bank scale stays fixed; the pointer follows actual bank.
    c.strokeStyle = '#8ecaff';
    c.lineWidth = 0.8;
    for (const deg of [-60, -30, -20, -10, 0, 10, 20, 30, 60]) {
      const a = (deg - 90) * D,
        r = 110,
        len = deg % 30 === 0 ? 9 : 5;
      line(c, Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * (r - len), Math.sin(a) * (r - len));
    }
    c.save();
    c.rotate(-bank * D);
    c.fillStyle = '#c2ff8a';
    path(
      c,
      [
        [0, -101],
        [-4, -94],
        [4, -94],
      ],
      true,
    );
    c.fill();
    c.restore();
    // Moving tapes with fixed current-value windows.
    function tape(x, value, step, unit) {
      c.fillStyle = '#08141fe8';
      c.fillRect(x - 22, -98, 44, 196);
      c.save();
      c.beginPath();
      c.rect(x - 22, -98, 44, 196);
      c.clip();
      const base = Math.floor(value / step) * step;
      c.font = '8px monospace';
      c.textAlign = 'center';
      for (let k = -5; k <= 5; k++) {
        const n = base + k * step,
          y = ((value - n) * 22) / step;
        if (n < 0) continue;
        c.fillStyle = '#9dbcd9';
        c.fillText(n, x, y + 3);
        c.strokeStyle = '#6ca0c5';
        line(c, x + 17, y, x + 22, y);
      }
      c.restore();
      c.fillStyle = '#091b28';
      c.fillRect(x - 25, -11, 50, 22);
      c.strokeStyle = '#c2ff8a';
      c.strokeRect(x - 25, -11, 50, 22);
      c.fillStyle = '#d9f6cf';
      c.font = '10px monospace';
      c.textAlign = 'center';
      c.fillText(Math.round(value), x, 4);
      c.fillStyle = '#83a5c5';
      c.font = '7px monospace';
      c.fillText(unit, x, 115);
    }
    tape(-119, airspeed, 10, 'KT / IAS');
    tape(119, altitude, 100, 'FT / ALT');
    // Heading tape. Turn rate follows bank and selected airspeed.
    c.save();
    c.beginPath();
    c.rect(-92, 122, 184, 25);
    c.clip();
    c.fillStyle = '#08131e';
    c.fillRect(-92, 122, 184, 25);
    const base = Math.floor(heading / 10) * 10;
    c.font = '8px monospace';
    c.textAlign = 'center';
    for (let i = -4; i <= 4; i++) {
      const n = base + i * 10,
        x = (n - heading) * 4;
      c.strokeStyle = '#78aacd';
      line(c, x, 123, x, 128);
      c.fillStyle = '#b8d8f2';
      c.fillText(String((n + 360) % 360).padStart(3, '0'), x, 139);
    }
    c.restore();
    if (gameState === 'active') {
      const dx = (((flightCommands[gameStep].heading - heading + 540) % 360) - 180) * 4;
      if (Math.abs(dx) < 90) {
        c.fillStyle = '#edb4ff';
        path(
          c,
          [
            [dx, 122],
            [dx - 4, 129],
            [dx + 4, 129],
          ],
          true,
        );
        c.fill();
      }
    }
    c.fillStyle = '#c2ff8a';
    path(
      c,
      [
        [0, 120],
        [-4, 115],
        [4, 115],
      ],
      true,
    );
    c.fill();
    c.font = '8px monospace';
    c.textAlign = 'center';
    c.fillStyle = '#c2ff8a';
    c.fillText('HDG ' + String(Math.round(heading) % 360).padStart(3, '0') + '°', 0, -133);
    c.fillStyle = '#8cb0d0';
    c.fillText(
      'VS ' + (verticalSpeed >= 0 ? '+' : '') + Math.round(verticalSpeed) + ' FPM',
      0,
      157,
    );
    c.textAlign = 'left';
    c.restore();
  }

  function radarProject(east, north, cx, cy, r, range) {
    return [cx + (east / range) * r, cy - (north / range) * r];
  }
  function radarOrigin() {
    return [0, 0];
  }
  function radarNm(value) {
    return value.toLocaleString(lang === 'it' ? 'it-IT' : lang !== 'ru' ? 'en-US' : 'ru-RU', {
      maximumFractionDigits: 2,
    });
  }
  function radarTargets() {
    return [
      {
        label: 'AFL246',
        east: ownEast,
        north: ownNorth,
        heading,
        speed: airspeed,
        altitude,
        trail: ownTrail,
      },
      ...radarTraffic,
    ];
  }
  function updateRadarRange() {
    const [e, n] = radarOrigin(),
      extent = Math.max(...radarTargets().map((t) => Math.hypot(t.east - e, t.north - n)));
    radarRange = Math.max(5, Math.ceil((extent * 1.3) / 5) * 5);
  }
  function updateRadarTraffic(dt) {
    trafficTrailClock += dt;
    const record = trafficTrailClock >= 1000;
    if (record) trafficTrailClock %= 1000;
    for (const t of radarTraffic) {
      let [e, n] = t.route[t.waypoint];
      if (Math.hypot(e - t.east, n - t.north) < 0.45) {
        t.waypoint = (t.waypoint + 1) % t.route.length;
        [e, n] = t.route[t.waypoint];
      }
      const desired = (Math.atan2(e - t.east, n - t.north) / D + 360) % 360,
        delta = ((desired - t.heading + 540) % 360) - 180,
        turn = (3 * dt) / 1000;
      t.heading = (t.heading + Math.max(-turn, Math.min(turn, delta)) + 360) % 360;
      const distance = (t.speed * dt) / 3600000;
      t.east += Math.sin(t.heading * D) * distance;
      t.north += Math.cos(t.heading * D) * distance;
      if (record) {
        t.trail.push([t.east, t.north]);
        if (t.trail.length > 60) t.trail.shift();
      }
    }
  }
  // Game thresholds, not operational aviation separation standards.
  function trafficConflict(own, t) {
    const east = t.east - own.east,
      north = t.north - own.north,
      altGap = Math.abs(t.altitude - own.altitude),
      range = Math.hypot(east, north),
      ve = (Math.sin(t.heading * D) * t.speed - Math.sin(own.heading * D) * own.speed) / 3600,
      vn = (Math.cos(t.heading * D) * t.speed - Math.cos(own.heading * D) * own.speed) / 3600,
      v2 = ve * ve + vn * vn,
      seconds = v2 > 1e-10 ? Math.max(0, Math.min(60, -(east * ve + north * vn) / v2)) : 0,
      futureRange = Math.hypot(east + ve * seconds, north + vn * seconds),
      futureAlt = Math.abs(t.altitude - own.altitude - ((own.vs || 0) * seconds) / 60);
    return {
      range,
      altGap,
      seconds,
      level:
        range < 0.035 && altGap < 80
          ? 'collision'
          : range < 1 && altGap < 600
            ? 'danger'
            : (range < 2 && altGap < 900) || (seconds > 0 && futureRange < 2 && futureAlt < 900)
              ? 'caution'
              : 'clear',
    };
  }
  function flightScore() {
    return Math.max(0, Math.round(1000 - gameElapsed * 2 - safetyPenalty));
  }
  function endFlight(reason) {
    if (flightEnded) return;
    flightEnded = true;
    failureReason = reason;
    gameState = 'failed';
    gamePaused = false;
    gameHold = 0;
    gameText();
  }
  function updateFlightSafety() {
    safetyLevels = new Map();
    const own = {
      east: ownEast,
      north: ownNorth,
      altitude,
      heading,
      speed: airspeed,
      vs: verticalSpeed,
    };
    let alert = { level: 'clear', target: '' },
      priority = 0;
    for (const t of radarTraffic) {
      const result = trafficConflict(own, t);
      safetyLevels.set(t.label, result.level);
      if (result.level === 'collision') {
        endFlight('collision');
        alert = { ...result, target: t.label };
        priority = 4;
        break;
      }
      const danger = result.level === 'danger';
      if (danger && !activeConflicts.has(t.label)) {
        activeConflicts.add(t.label);
        if (gameState === 'active') {
          conflictCount++;
          safetyPenalty += 100;
          gameText();
        }
      } else if (!danger && result.range > 1.25) activeConflicts.delete(t.label);
      const rank = danger ? 3 : result.level === 'caution' ? 2 : 0;
      if (rank > priority) {
        priority = rank;
        alert = { ...result, target: t.label };
      }
    }
    if (altitude <= 0) {
      endFlight('ground');
      alert = { level: 'ground', target: '' };
    } else if (priority < 2 && altitude < 1500 && verticalSpeed < -300)
      alert = { level: 'terrain', target: '' };
    safetyAlert = alert;
    safetyText();
  }
  function safetyText() {
    const en = lang !== 'ru',
      level = safetyAlert.level,
      target = safetyAlert.target,
      labels = en
        ? {
            clear: lang === 'it' ? 'Nessun conflitto' : 'No conflicts',
            caution:
              (lang === 'it' ? 'Possibile avvicinamento · ' : 'Possible encounter · ') + target,
            danger:
              (lang === 'it' ? 'Separazione insufficiente · ' : 'Unsafe separation · ') + target,
            collision: (lang === 'it' ? 'Collisione · ' : 'Collision · ') + target,
            ground:
              lang === 'it' ? 'Volo terminato · Impatto al suolo' : 'Flight ended · Ground impact',
            terrain:
              lang === 'it'
                ? 'Quota bassa · Interrompi la discesa'
                : 'Low altitude · Stop descending',
          }
        : {
            clear: 'Конфликтов нет',
            caution: 'Возможное сближение · ' + target,
            danger: 'Опасное сближение · ' + target,
            collision: 'Столкновение · ' + target,
            ground: 'Полёт завершён · Удар о землю',
            terrain: 'Малая высота · Прекрати снижение',
          };
    const el = $('#flight-safety');
    el.dataset.level = level;
    const indicator = $('#safety-indicator'),
      icon =
        level === 'clear'
          ? 'clear'
          : level === 'caution' || level === 'terrain'
            ? 'warning'
            : 'danger';
    if (indicator.dataset.icon !== icon) {
      indicator.dataset.icon = icon;
      indicator.innerHTML = {
        clear:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 12l4 4 8-8"/></svg>',
        warning:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5L20 19H4Z"/></svg>',
        danger:
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6v8M12 18h.01"/></svg>',
      }[icon];
    }
    const title = $('#flight-safety-title');
    if (title.textContent !== labels[level]) title.textContent = labels[level];
    const detail = $('#flight-safety-detail');
    detail.textContent =
      target && Number.isFinite(safetyAlert.range)
        ? safetyAlert.range.toLocaleString(lang === 'it' ? 'it-IT' : en ? 'en-US' : 'ru-RU', {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          }) +
          ' NM / ' +
          Math.round(safetyAlert.altGap) +
          ' FT'
        : level === 'clear'
          ? en
            ? radarTraffic.length + (lang === 'it' ? ' aerei nelle vicinanze' : ' aircraft nearby')
            : radarTraffic.length + ' самолёта рядом'
          : level === 'terrain'
            ? en
              ? lang === 'it'
                ? 'Controlla quota e beccheggio'
                : 'Check altitude and pitch'
              : 'Проверь высоту и тангаж'
            : '';
    $('#flight-penalty').textContent = en
      ? (lang === 'it' ? 'Avvicinamenti pericolosi: ' : 'Unsafe encounters: ') +
        conflictCount +
        (lang === 'it' ? ' · Penalità: ' : ' · Penalty: ') +
        safetyPenalty
      : 'Опасных сближений: ' + conflictCount + ' · Штраф: ' + safetyPenalty;
  }

  function radarTargetDetails() {
    const t = radarTargets().find((t) => t.label === radarSelected),
      en = lang !== 'ru';
    if (!t) return;
    const e = t.east - ownEast,
      n = t.north - ownNorth,
      distance = Math.hypot(e, n),
      bearing = (Math.atan2(e, n) / D + 360) % 360,
      own = t.label === 'AFL246',
      hdg = String(Math.round(t.heading) % 360).padStart(3, '0'),
      brg = String(Math.round(bearing) % 360).padStart(3, '0');
    const metric = (label, value) =>
      '<div><span>' + label + '</span><strong>' + value + '</strong></div>';
    const markup =
      metric(en ? (lang === 'it' ? 'Prua' : 'Heading') : 'Курс', hdg + '°') +
      metric(
        en ? (lang === 'it' ? 'Quota' : 'Altitude') : 'Высота',
        Math.round(t.altitude).toLocaleString(lang === 'it' ? 'it-IT' : en ? 'en-US' : 'ru-RU') +
          ' <small>FT</small>',
      ) +
      metric(
        en ? (lang === 'it' ? 'Velocità' : 'Speed') : 'Скорость',
        Math.round(t.speed) + ' <small>KT</small>',
      ) +
      (own
        ? ''
        : metric(
            en ? (lang === 'it' ? 'Distanza da te' : 'Distance from you') : 'Расстояние от тебя',
            distance.toFixed(1) + ' <small>NM</small>',
          ) +
          metric(
            en ? (lang === 'it' ? 'Rilevamento da te' : 'Bearing from you') : 'Направление от тебя',
            brg + '°',
          ));
    const output = $('#radar-target-data');
    if (output.innerHTML !== markup) output.innerHTML = markup;
    const [originE, originN] = radarOrigin(),
      visible = radarTargets().filter(
        (q) => Math.hypot(q.east - originE, q.north - originN) <= radarRange,
      ).length;
    $('#radar-summary').textContent = en
      ? visible + (lang === 'it' ? ' di 4 aerei · Centro fisso' : ' of 4 aircraft · Fixed centre')
      : visible + ' из 4 самолётов · Неподвижный центр';
  }
  function drawRadar() {
    const c = begin(radar);
    if (!c) return;
    const w = radar.w,
      h = radar.h,
      r = Math.min(w * 0.38, Math.max(20, (h - 85) / 2)),
      cx = w / 2,
      cy = (h - 45) / 2,
      [originE, originN] = radarOrigin(),
      project = (e, n) => radarProject(e - originE, n - originN, cx, cy, r, radarRange),
      targets = radarTargets(),
      fonts = radarFonts(w, r),
      compact = w < 220,
      scaleLabels = [];
    function scaleLabel(text, x, y, centered = false) {
      c.textAlign = centered ? 'center' : 'left';
      c.fillText(text, x, y);
      const width = c.measureText(text).width;
      scaleLabels.push({
        x: x - (centered ? width / 2 : 0),
        y: y - fonts.scale,
        w: width,
        h: fonts.scale + 2,
      });
    }
    radarHits = [];
    c.strokeStyle = '#6ccf8d45';
    c.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      c.beginPath();
      c.arc(cx, cy, (r * i) / 4, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#91bca5';
      c.font = fonts.scale + 'px monospace';
      // The footer still gives the step of every ring on a narrow scope.
      if (!compact || i === 4)
        scaleLabel(radarNm((radarRange * i) / 4), cx + 5, cy - (r * i) / 4 + fonts.scale + 2);
    }
    for (let deg = 0; deg < 360; deg += 10) {
      const a = deg * D,
        long = deg % 30 === 0;
      c.strokeStyle = long ? '#81b99c90' : '#6ccf8d45';
      line(
        c,
        cx + Math.sin(a) * (r - (long ? 6 : 3)),
        cy - Math.cos(a) * (r - (long ? 6 : 3)),
        cx + Math.sin(a) * r,
        cy - Math.cos(a) * r,
      );
      if (long && (!compact || deg % 90 === 0)) {
        c.font = fonts.scale + 'px monospace';
        c.fillStyle = '#9ac2a9';
        scaleLabel(
          { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] || String(deg).padStart(3, '0'),
          cx + Math.sin(a) * (r + 13),
          cy - Math.cos(a) * (r + 13) + 3,
          true,
        );
      }
    }
    c.strokeStyle = '#6ccf8d20';
    line(c, cx - r, cy, cx + r, cy);
    line(c, cx, cy - r, cx, cy + r);
    c.save();
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.clip();
    const sweep = phase * 0.0003;
    for (let k = 0; k < 25; k++) {
      c.strokeStyle = 'rgba(146,255,185,' + 0.07 * (1 - k / 25) + ')';
      const a = sweep - k * 0.014;
      line(c, cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    const [ownX, ownY] = project(ownEast, ownNorth);
    for (const t of radarTraffic) {
      const level = safetyLevels.get(t.label);
      if (!['caution', 'danger', 'collision'].includes(level)) continue;
      const [x, y] = project(t.east, t.north),
        color = level === 'caution' ? '#f2ca75' : '#ff8888';
      c.save();
      c.strokeStyle = color;
      c.lineWidth = level === 'caution' ? 1 : 1.5;
      c.setLineDash([4, 4]);
      line(c, ownX, ownY, x, y);
      c.setLineDash([]);
      c.beginPath();
      c.arc(x, y, 9, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    const visible = [];
    for (const t of targets) {
      const [x, y] = project(t.east, t.north),
        own = t.label === 'AFL246',
        selected = t.label === radarSelected,
        color = own
          ? '#8ce4ff'
          : safetyLevels.get(t.label) === 'danger' || safetyLevels.get(t.label) === 'collision'
            ? '#ff8888'
            : safetyLevels.get(t.label) === 'caution'
              ? '#f2ca75'
              : '#91cfaa';
      c.strokeStyle = own ? '#76d5ff60' : '#78b18b35';
      c.lineWidth = 1;
      c.beginPath();
      t.trail.forEach(([e, n], i) => {
        const pt = project(e, n);
        if (i) c.lineTo(...pt);
        else c.moveTo(...pt);
      });
      c.lineTo(x, y);
      c.stroke();
      if (Math.hypot(x - cx, y - cy) > r) continue;
      visible.push({ t, x, y, color });
      radarHits.push({ label: t.label, x, y });
      // One-minute vectors are projected in nautical miles, including their end points.
      const vector = t.speed / 60,
        [vx, vy] = project(
          t.east + Math.sin(t.heading * D) * vector,
          t.north + Math.cos(t.heading * D) * vector,
        );
      c.strokeStyle = color;
      c.lineWidth = selected ? 1.5 : 1;
      line(c, x, y, vx, vy);
      c.beginPath();
      c.arc(vx, vy, 1.4, 0, Math.PI * 2);
      c.stroke();
      if (own) {
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, 3.3, 0, Math.PI * 2);
        c.fill();
      } else {
        c.save();
        c.translate(x, y);
        c.rotate(t.heading * D);
        c.strokeStyle = color;
        path(
          c,
          [
            [0, -4],
            [-3, 3],
            [3, 3],
          ],
          true,
        );
        c.stroke();
        c.restore();
      }
      if (selected) {
        c.strokeStyle = '#d8eeff';
        c.lineWidth = 1;
        c.strokeRect(x - 7, y - 7, 14, 14);
      }
      if (own && gameState === 'active') {
        const q = flightCommands[gameStep].heading * D;
        c.setLineDash([4, 4]);
        c.strokeStyle = '#edb4ff';
        line(c, x, y, x + Math.sin(q) * 40, y - Math.cos(q) * 40);
        c.setLineDash([]);
      }
    }
    c.restore();
    // Keep data blocks legible, allowing labels outside the range ring.
    const occupied = [...scaleLabels],
      font = fonts.traffic;
    for (const { t, x, y, color } of visible.sort(
      (a, b) => Number(b.t.label === radarSelected) - Number(a.t.label === radarSelected),
    )) {
      c.font = font + 'px monospace';
      const second = compact
          ? ''
          : Math.round(t.altitude / 100)
              .toString()
              .padStart(3, '0') +
            ' / ' +
            Math.round(t.speed) +
            ' KT',
        bw = Math.max(c.measureText(t.label).width, c.measureText(second).width) + 8,
        bh = (compact ? font : font * 2) + 9;
      let chosen = null,
        best = Infinity;
      const slots = [
        [12, -bh - 8],
        [12, 10],
        [-bw - 12, -bh - 8],
        [-bw - 12, 10],
        [18, -bh / 2],
        [-bw - 18, -bh / 2],
        [10, -bh - 35],
        [10, 35],
        [-bw - 10, 35],
        [-bw - 10, -bh - 35],
      ];
      for (const [dx, dy] of slots) {
        const box = {
          x: Math.max(5, Math.min(w - bw - 5, x + dx)),
          y: Math.max(9, Math.min(h - bh - 43, y + dy)),
          w: bw,
          h: bh,
        };
        let overlap = 0;
        for (const o of occupied)
          overlap +=
            Math.max(0, Math.min(box.x + bw, o.x + o.w + 4) - Math.max(box.x, o.x - 4)) *
            Math.max(0, Math.min(box.y + bh, o.y + o.h + 4) - Math.max(box.y, o.y - 4));
        for (const hit of radarHits)
          if (
            hit.label !== t.label &&
            hit.x > box.x - 5 &&
            hit.x < box.x + bw + 5 &&
            hit.y > box.y - 5 &&
            hit.y < box.y + bh + 5
          )
            overlap += 1000;
        if (overlap < best) {
          best = overlap;
          chosen = box;
        }
        if (!overlap) break;
      }
      occupied.push(chosen);
      c.strokeStyle = color + '70';
      line(c, x, y, chosen.x + (chosen.x > x ? 0 : bw), chosen.y + bh / 2);
      c.fillStyle = t.label === radarSelected ? '#101f2beb' : '#07121ce8';
      c.fillRect(chosen.x, chosen.y, bw, bh);
      c.textAlign = 'left';
      c.fillStyle = color;
      c.fillText(t.label, chosen.x + 4, chosen.y + font + 2);
      c.fillStyle = '#a1c8be';
      if (second) c.fillText(second, chosen.x + 4, chosen.y + font * 2 + 5);
    }
    c.textAlign = 'center';
    c.font = fonts.footer + 'px monospace';
    const radiusText =
        (lang !== 'ru' ? (lang === 'it' ? 'RAGGIO ' : 'RADIUS ') : 'РАДИУС ') +
        radarNm(radarRange) +
        ' NM',
      ringsText =
        (lang !== 'ru' ? (lang === 'it' ? 'ANELLI ' : 'RINGS ') : 'ШАГ КОЛЕЦ ') +
        radarNm(radarRange / 4) +
        ' NM',
      autoText = lang !== 'ru' ? 'AUTO' : 'АВТО',
      footer = ringsText + ' · ' + autoText,
      split = c.measureText(footer).width > w - 10;
    c.fillStyle = '#a8c8da';
    c.fillText(radiusText, cx, h - (split ? 34 : 31));
    c.fillStyle = '#9ac2a9';
    if (split) {
      c.fillText(ringsText, cx, h - 21);
      c.fillText(autoText, cx, h - 8);
    } else c.fillText(footer, cx, h - 16);
    c.textAlign = 'left';
    radarTargetDetails();
  }

  function draw() {
    if (!ready) return;
    if (model?.visible) drawPlane();
    if (globe?.visible && !airportHand?.busy() && !gliding()) drawGlobe();
    if (horizon?.visible) drawHorizon();
    if (radar?.visible) drawRadar();
    if (routeSurface?.visible && !routeHand?.busy()) drawRoute();
  }
  // The way of the globe to a chosen airport, at the full rate of the screen.
  const gliding = () => motion && targetLon !== null;
  let glided = 0;
  // In the light view the drawings wait while the page moves under a finger (DA-FR-395).
  let scrolledAt = -Infinity;
  addEventListener('scroll', () => (scrolledAt = performance.now()), { passive: true });
  const resting = (now) => window.DKAviation.light && now - scrolledAt < 160;
  function glide(t) {
    const dt = Math.min(t - glided, 70);
    glided = t;
    if (!gliding()) return;
    const share = 1 - Math.exp(-dt / 420),
      across = ((targetLon - airportView.longitude + 540) % 360) - 180,
      up = targetLat - airportView.latitude;
    airportView.longitude += across * share;
    airportView.latitude += up * share;
    if (Math.abs(across) + Math.abs(up) < 0.12) targetLon = targetLat = null;
    if (globe.visible) drawGlobe();
  }
  function tick(t) {
    raf = 0;
    if (!motion || document.hidden) return;
    if (globe) glide(t);
    if (!last) last = t;
    const frameDt = t - last,
      dt = Math.min(frameDt, 70);
    if (resting(t)) last = t;
    else if (dt >= (window.DKAviation.light ? 60 : 30)) {
      last = t;
      phase += dt;
      if (hasGame) updateFlightDeck(dt);
      if (hasFleet) updateModel(frameDt);
      if (hasLog) updateRoute(dt);
      if (!gamePaused && !flightEnded) bank += (targetBank - bank) * Math.min(dt / 200, 1);
      draw();
    }
    raf = requestAnimationFrame(tick);
  }
  function start() {
    last = 0;
    if (motion && !document.hidden && !raf) raf = requestAnimationFrame(tick);
  }
  document.addEventListener('aviation:motion', ({ detail: on }) => {
    motion = on;
    if (hasGame) {
      if (!on) finishAtcTransition();
      gameText();
    }
    if (hasLog) {
      routePlaying = on && !routeManualPause;
      flightText();
    }
    if (on) {
      start();
      return;
    }
    cancelAnimationFrame(raf);
    raf = 0;
    bank = targetBank;
    pitch = targetPitch;
    if (hasFleet) snapModel();
    if (targetLon !== null) {
      airportView.longitude = targetLon;
      airportView.latitude = targetLat;
    }
    draw();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      start();
    }
  });
  const routeSurface = makeSurface('route-globe');
  function flightText() {
    const f = flights[flightIndex];
    $('#route-from').textContent = f.from;
    $('#route-to').textContent = f.to;
    $('#route-name').textContent = routeLabel(f, lang);
    $('#route-meta').textContent = [f.aircraft, f.callsign, f.reg].filter(Boolean).join(' / ');
    $('#route-duration').textContent = f.duration;
    $('#route-timing').textContent = f.demo
      ? f.departure + ' → ' + arrivalTime(f.departure, f.duration) + ' UTC'
      : '';
    const hangar = $('#route-hangar');
    hangar.hidden = f.fleet === null;
    if (f.fleet !== null) hangar.href = fleetLink(f.fleet);
    $('#route-state').textContent =
      routeProgress >= 1
        ? lang !== 'ru'
          ? lang === 'it'
            ? 'ARRIVATO'
            : 'ARRIVED'
          : 'ПРИБЫТИЕ'
        : routePlaying
          ? lang !== 'ru'
            ? lang === 'it'
              ? 'IN ROTTA'
              : 'EN ROUTE'
            : 'НА МАРШРУТЕ'
          : lang !== 'ru'
            ? lang === 'it'
              ? 'PRONTO / IN PAUSA'
              : 'READY / PAUSED'
            : 'ГОТОВ / ПАУЗА';
    $('#route-play').textContent = !motion
      ? routeProgress >= 1
        ? lang !== 'ru'
          ? lang === 'it'
            ? 'MOSTRA PARTENZA'
            : 'SHOW DEPARTURE'
          : 'К ВЫЛЕТУ'
        : lang !== 'ru'
          ? lang === 'it'
            ? 'MOSTRA ARRIVO'
            : 'SHOW ARRIVAL'
          : 'К ПРИБЫТИЮ'
      : routePlaying
        ? lang !== 'ru'
          ? lang === 'it'
            ? 'PAUSA ❚❚'
            : 'PAUSE ❚❚'
          : 'ПАУЗА ❚❚'
        : lang !== 'ru'
          ? lang === 'it'
            ? 'AVVIA ROTTA ▷'
            : 'PLAY ROUTE ▷'
          : 'ВОСПРОИЗВЕСТИ ▷';
    $('#route-play').setAttribute('aria-pressed', String(routePlaying));
    $('#route-percent').textContent = Math.round(routeProgress * 100) + '%';
    charts.move(routeProgress);
    $('#route-scrub').value = Math.round(routeProgress * 1000);
    $('#route-globe').setAttribute(
      'aria-label',
      f[lang === 'it' ? 'en' : lang] + ' · ' + Math.round(routeProgress * 100) + '%',
    );
    $$('[data-route]').forEach((b) =>
      b.setAttribute('aria-pressed', String(+b.dataset.route === flightIndex)),
    );
  }
  function arrivalTime(departure, duration) {
    const [hours, minutes] = departure.split(':').map(Number),
      [flightHours, flightMinutes] = duration.split(':').map(Number),
      total = hours * 60 + minutes + flightHours * 60 + flightMinutes,
      clock =
        String(Math.floor((total % 1440) / 60)).padStart(2, '0') +
        ':' +
        String(total % 60).padStart(2, '0');
    return clock + (total >= 1440 ? ' (+1)' : '');
  }
  function renderSampleFlights() {
    const box = $('#example-routes'),
      selected = Number($('#example-fleet').value);
    box.replaceChildren();
    flights.forEach((flight, index) => {
      if (!flight.demo || flight.fleet !== selected) return;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'example-route';
      row.dataset.route = String(index);
      row.setAttribute('aria-pressed', String(index === flightIndex));
      const code = document.createElement('strong');
      code.textContent = flight.from + ' → ' + flight.to;
      const name = document.createElement('span');
      name.textContent = routeLabel(flight, lang);
      const timing = document.createElement('small');
      timing.textContent =
        flight.departure +
        ' → ' +
        arrivalTime(flight.departure, flight.duration) +
        ' UTC · ' +
        flight.duration +
        ' · ' +
        flight.callsign;
      row.append(code, name, timing);
      box.append(row);
    });
  }
  $('#example-fleet')?.addEventListener('change', renderSampleFlights);
  $$('#example-routes, [data-route-network]').forEach((box) =>
    box.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-route]');
      if (button) selectFlight(Number(button.dataset.route));
    }),
  );
  // The path of a flight: SID, points of the route, STAR (DA-FR-273), counted once.
  const paths = new Map();
  const LIFT = 0.012;
  function routePlan(f) {
    if (paths.has(f)) return paths.get(f);
    const plan = flightPath(f, runways),
      line = Array.from({ length: 241 }, (_, i) => vector(...plan.at(i / 240)));
    paths.set(f, { ...plan, line });
    return paths.get(f);
  }
  const routePoint = (progress) => routePlan(flights[flightIndex]).at(progress);
  const charts =
    hasLog &&
    routeCharts($('#route-charts'), (progress) => {
      setRoute(progress);
      routePlaying = motion;
      routeManualPause = false;
      flightText();
    });
  function setRoute(progress) {
    routeProgress = progress;
    routeArrivalHold = 0;
    drawRoute();
  }
  function selectFlight(i, scroll = true) {
    flightIndex = i;
    if (flights[i].demo) {
      $('#example-fleet').value = String(flights[i].fleet);
      renderSampleFlights();
    }
    routeProgress = 0;
    routeArrivalHold = 0;
    routeManualPause = false;
    routePlaying = motion;
    routeHand?.stop();
    [routeView.latitude, routeView.longitude] = routePoint(0.48);
    charts.show(routePlan(flights[i]), flights[i].from, flights[i].to);
    flightText();
    drawRoute();
    if (scroll)
      $('.route-player').scrollIntoView({ behavior: motion ? 'smooth' : 'auto', block: 'center' });
  }
  $$('[data-route]').forEach((b) =>
    b.addEventListener('click', () => selectFlight(+b.dataset.route)),
  );
  $('#route-play')?.addEventListener('click', () => {
    routeArrivalHold = 0;
    if (!motion) {
      routeProgress = routeProgress >= 1 ? 0 : 1;
      routePlaying = false;
    } else {
      if (routeProgress >= 1) routeProgress = 0;
      routePlaying = !routePlaying;
      routeManualPause = !routePlaying;
    }
    flightText();
    drawRoute();
  });
  $('#route-reset')?.addEventListener('click', () => {
    routeProgress = 0;
    routeArrivalHold = 0;
    routeManualPause = false;
    routePlaying = motion;
    flightText();
    drawRoute();
  });
  $('#route-scrub')?.addEventListener('input', (e) => {
    routeProgress = +e.target.value / 1000;
    routeArrivalHold = 0;
    routeManualPause = true;
    routePlaying = false;
    flightText();
    drawRoute();
  });
  function updateRoute(dt) {
    if (!motion || document.hidden || !routeInView || !routePlaying) return;
    if (routeProgress >= 1) {
      routeArrivalHold += dt;
      if (routeArrivalHold >= 1800) {
        routeProgress = 0;
        routeArrivalHold = 0;
      }
    } else routeProgress = Math.min(1, routeProgress + dt / 36000);
    flightText();
  }
  const routeRadius = () => Math.min(routeSurface.w * 0.39, routeSurface.h * 0.37);
  function drawRoute() {
    const c = begin(routeSurface);
    if (!c) return;
    const w = routeSurface.w,
      h = routeSurface.h,
      r = routeRadius(),
      cx = w / 2,
      cy = h * 0.48,
      proj = camera(routeView, cx, cy, r),
      p = (point, lift) => proj(vector(...point), lift);
    const glow = c.createRadialGradient(cx - r * 0.4, cy - r * 0.4, 0, cx, cy, r * 1.2);
    glow.addColorStop(0, '#143b67');
    glow.addColorStop(1, '#050c17');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#78bdff65';
    c.lineWidth = 1;
    c.stroke();
    drawEarth(c, cx, cy, r, routeView.latitude, routeView.longitude, 'routes');
    drawGrid(c, proj);
    const f = flights[flightIndex],
      plan = routePlan(f),
      lift = (t) => 1 + Math.sin(t * Math.PI) * LIFT,
      last = plan.line.length - 1,
      part = (from, to, color, width) => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        const line = plan.line.slice(Math.round(from * last), Math.floor(to * last) + 1);
        // The last piece ends exactly under the aircraft.
        if (to === routeProgress) line.push(vector(...plan.at(to)));
        if (line.length > 1) drawLine(c, proj, line, (t) => lift(from + (to - from) * t));
        c.stroke();
      };
    part(0, 1, '#78baff45', 1.5);
    part(0, SID_ENDS, '#ffc578', 2);
    part(STAR_BEGINS, 1, '#ff9fc8', 2);
    part(0, routeProgress, '#c2ff8a', 2);
    plan.points.forEach(({ place, name }) => {
      const v = p(place, 1 + LIFT);
      if (v[2] <= 0) return;
      const passed = plan.passed(place) <= routeProgress,
        size = name ? 3 : 1.8;
      c.strokeStyle = passed ? '#c2ff8a' : '#78baffaa';
      c.fillStyle = '#0a1726';
      c.lineWidth = 1;
      path(
        c,
        [
          [v[0], v[1] - size],
          [v[0] + size, v[1]],
          [v[0], v[1] + size],
          [v[0] - size, v[1]],
        ],
        true,
      );
      c.fill();
      c.stroke();
      // The name of an airport is more important than the name of a point next to it.
      const crowded = [f.a, f.b].some((q) => {
        const airport = p(q);
        return Math.abs(airport[0] - v[0]) < 38 && Math.abs(airport[1] + 23 - v[1] + 9) < 40;
      });
      if (name && w > 360 && !crowded) {
        c.font = '10px monospace';
        c.textAlign = 'center';
        c.fillStyle = passed ? '#a9cc80' : '#8fb2cf';
        c.fillText(name, v[0], v[1] - 9);
      }
    });
    for (const [q, name] of [
      [f.a, f.from],
      [f.b, f.to],
    ]) {
      const v = p(q, 1.015);
      if (v[2] <= 0) continue;
      c.fillStyle = '#d4eaff';
      c.beginPath();
      c.arc(v[0], v[1], 3, 0, Math.PI * 2);
      c.fill();
      c.font = '11px monospace';
      c.textAlign = 'center';
      c.fillText(name, v[0], v[1] + 23);
    }
    const q = routePoint(routeProgress),
      v = p(q, lift(routeProgress));
    if (v[2] > 0) {
      const ahead = Math.min(1, routeProgress + 0.003),
        behind = Math.max(0, routeProgress - 0.003),
        next = routePoint(ahead),
        prev = routePoint(behind),
        n = p(next, lift(ahead)),
        u = p(prev, lift(behind));
      c.save();
      c.translate(v[0], v[1]);
      c.rotate(Math.atan2(n[1] - u[1], n[0] - u[0]));
      c.fillStyle = '#c2ff8a';
      c.shadowColor = '#c2ff8a';
      c.shadowBlur = 14;
      path(
        c,
        [
          [9, 0],
          [-6, -5],
          [-3, 0],
          [-6, 5],
        ],
        true,
      );
      c.fill();
      c.restore();
    }
    c.textAlign = 'left';
  }
  const routeHand =
    routeSurface &&
    turnable(routeSurface.el, {
      radius: routeRadius,
      centre: routeView,
      draw: drawRoute,
      taken: () => {},
    });
  function fleetLog() {
    const matches = flights.filter((f) => f.fleet === aircraftIndex);
    $('#fleet-log-title').textContent = fleet[aircraftIndex].name;
    $('#fleet-log-description').textContent = matches.length
      ? lang !== 'ru'
        ? lang === 'it'
          ? 'Voli con questo aeromobile'
          : 'Flights on this aircraft'
        : 'Рейсы этого самолёта'
      : lang !== 'ru'
        ? lang === 'it'
          ? 'Nessun volo corrispondente nelle voci selezionate.'
          : 'No matching flights in the selected logbook entries.'
        : 'В выбранных записях журнала рейсов на этом самолёте пока нет.';
    const box = $('#fleet-log-flights');
    box.innerHTML = '';
    for (const f of matches) {
      const b = document.createElement('a');
      b.className = 'fleet-flight';
      b.textContent = f.from + ' → ' + f.to + ' / ' + f.duration + ' ↗';
      b.href = '../destinations/?route=' + flights.indexOf(f) + '#logbook';
      box.append(b);
    }
  }
  const viewCache = new Map();
  /** Side, top or front view of the chosen aircraft; null for the overview and the details. */
  function fixedView(a = fleet[aircraftIndex]) {
    if (!aircraftViews[detail]) return null;
    const key = a.code + ':' + detail;
    if (!viewCache.has(key)) viewCache.set(key, aircraftView(detail, getPlaneMesh(a)));
    return viewCache.get(key);
  }
  function pressDetail() {
    $$('[data-detail]').forEach((n) =>
      n.setAttribute('aria-pressed', String(n.dataset.detail === detail)),
    );
  }
  function leaveFixedView() {
    if (!fixedView()) return;
    detail = 'all';
    viewPitch = visualPitch - 0.25;
    visualPitch = 0.25;
    pressDetail();
    if (!motion) snapModel();
  }
  function modelPitch() {
    return modelTarget().pitch;
  }
  function modelTarget() {
    if (otherIndex !== null && model?.w && model.h) return comparisonTarget();
    const fixed = fixedView();
    if (fixed) return fixed;
    const target = aircraftDetail(detail, fleet[aircraftIndex]);
    if (detail !== 'all' || !model?.w || !model.h) return target;
    // The overview takes the whole stage: seen from the side an aircraft is low, from above it is long.
    const tall = 34 + 42 * Math.sin(target.pitch + viewPitch) ** 2,
      fit = Math.min(model.w / 94, model.h / tall) / Math.min(model.w / 94, model.h / 51);
    return { ...target, zoom: target.zoom * fit };
  }
  /** Both aircraft in one scale; each keeps the middle of its own view. */
  function comparisonTarget() {
    const pair = [fleet[aircraftIndex], fleet[otherIndex]],
      views = pair.map((a) => fixedView(a) ?? aircraftDetail(detail, a)),
      sizes = pair.map((a, i) => {
        if (views[i].size) return views[i].size;
        // The overview turns, so an aircraft needs its longest side in every direction.
        if (detail === 'all') return [Math.max(a.len, a.span), 0.46 * Math.max(a.len, a.span)];
        return [94 / views[i].zoom, 51 / views[i].zoom];
      }),
      { stacked, scale, centres } = comparisonLayout({ width: model.w, height: model.h, sizes });
    const focus = views.map((view, i) => {
      // One above the other the noses stand on one line, so that the difference is at the tail.
      if (!stacked || aircraftViews[detail]?.across !== 2) return view.focus;
      const longest = Math.max(...sizes.map(([length]) => length));
      return [view.focus[0], view.focus[1], view.focus[2] + (longest - sizes[i][0]) / 2];
    });
    return {
      ...views[0],
      zoom: scale / Math.min(model.w / 94, model.h / 51),
      focus: focus[0],
      otherFocus: focus[1],
      centres,
    };
  }
  function snapModel() {
    gearPosition = gearDown ? 1 : 0;
    flapPosition = flapTarget;
    speedbrakePosition = speedbrakeTarget;
    doorPosition = doorsOpen ? 1 : 0;
    articulationText();
    const t = modelTarget();
    visualZoom = t.zoom * zoom;
    visualFocus = [...t.focus];
    if (t.otherFocus) otherFocus = [...t.otherFocus];
    visualAngle = angle;
    visualPitch = modelPitch();
    visualPerspective = fixedView() ? 0 : 1;
  }
  function updateModel(dt) {
    if (!model.visible) return;
    systemsClock = (systemsClock + dt) % (Math.PI * 2 * 4400 * 6);
    fanSpeed += (0.0018 - fanSpeed) * (1 - Math.exp(-dt / 850));
    fanAngle = (fanAngle + fanSpeed * dt) % (Math.PI * 2);
    const approach = (value, target, step) =>
      value < target ? Math.min(target, value + step) : Math.max(target, value - step);
    gearPosition = approach(gearPosition, gearDown ? 1 : 0, dt / 3200);
    flapPosition = approach(flapPosition, flapTarget, dt / 2600);
    speedbrakePosition = approach(speedbrakePosition, speedbrakeTarget, dt / 1800);
    doorPosition = approach(doorPosition, doorsOpen ? 1 : 0, dt / 2800);
    articulationText();
    if (!dragging && detail === 'all' && phase >= autoTurnResume) {
      angle = ((angle + dt * 0.000032 + Math.PI) % (Math.PI * 2)) - Math.PI;
      $('#rotation').value = Math.round(angle / D);
    }
    const t = modelTarget(),
      s = Math.min(dt / 220, 1);
    visualZoom += (t.zoom * zoom - visualZoom) * s;
    visualFocus = visualFocus.map((v, i) => v + (t.focus[i] - v) * s);
    if (t.otherFocus) otherFocus = otherFocus.map((v, i) => v + (t.otherFocus[i] - v) * s);
    visualPitch += (modelPitch() - visualPitch) * s;
    visualPerspective += ((fixedView() ? 0 : 1) - visualPerspective) * s;
    visualAngle += (((angle - visualAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * s;
  }
  $$('[data-detail]').forEach((b) =>
    b.addEventListener('click', () => {
      detail = b.dataset.detail;
      viewPitch = 0;
      autoTurnResume = phase + 3000;
      angle = fixedView()?.angle ?? modelTarget().angle * D;
      $('#rotation').value = Math.round(angle / D);
      pressDetail();
      if (!motion) snapModel();
      drawPlane();
    }),
  );
  $$('[data-zoom]').forEach((b) =>
    b.addEventListener('click', () => {
      zoom = Math.max(0.8, Math.min(3, zoom * Number(b.dataset.zoom)));
      autoTurnResume = phase + 7000;
      if (!motion) snapModel();
      drawPlane();
    }),
  );
  // One group of controls at a time (DA-FR-400).
  const toolTabs = $$('[data-tools]');
  function chooseTools(tab) {
    toolTabs.forEach((t) => {
      t.setAttribute('aria-selected', String(t === tab));
      t.tabIndex = t === tab ? 0 : -1;
      $('#tools-' + t.dataset.tools).hidden = t !== tab;
    });
    hangarHint(
      { view: 'view', systems: 'start', compare: otherIndex === null ? 'pick' : 'compare' }[
        tab.dataset.tools
      ],
    );
  }
  toolTabs.forEach((tab, i) => {
    tab.addEventListener('click', () => chooseTools(tab));
    tab.addEventListener('keydown', ({ key }) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[key],
        next = { Home: 0, End: toolTabs.length - 1 }[key] ?? (step && i + step + toolTabs.length);
      if (next === undefined) return;
      const chosen = toolTabs[next % toolTabs.length];
      chooseTools(chosen);
      chosen.focus();
    });
  });
  function articulationText() {
    const moving = (position, on) => Math.abs(position - (on ? 1 : 0)) > 0.001,
      // The name, then the states: off, on, going off, going on.
      words = {
        ru: {
          gear: ['Шасси', 'убраны', 'выпущены', 'уборка', 'выпуск'],
          doors: ['Двери', 'закрыты', 'открыты', 'закрываются', 'открываются'],
          lights: ['Огни', 'погашены', 'горят'],
        },
        en: {
          gear: ['Gear', 'up', 'down', 'retracting', 'extending'],
          doors: ['Doors', 'closed', 'open', 'closing', 'opening'],
          lights: ['Lights', 'off', 'on'],
        },
        it: {
          gear: ['Carrello', 'retratto', 'esteso', 'retrazione', 'estensione'],
          doors: ['Porte', 'chiuse', 'aperte', 'in chiusura', 'in apertura'],
          lights: ['Luci', 'spente', 'accese'],
        },
      }[lang];
    for (const [id, on, busy] of [
      ['gear', gearDown, moving(gearPosition, gearDown)],
      ['doors', doorsOpen, moving(doorPosition, doorsOpen)],
      ['lights', lightsOn, false],
    ]) {
      const b = $('#' + id + '-toggle'),
        output = b.querySelector('output'),
        state = words[id][1 + (on ? 1 : 0) + (busy ? 2 : 0)];
      b.setAttribute('aria-pressed', String(on));
      b.querySelector('.control-name').textContent = words[id][0];
      if (output.textContent !== state) output.textContent = state;
    }
  }
  $('#gear-toggle')?.addEventListener('click', () => {
    gearDown = !gearDown;
    hangarHint('gear');
    if (!motion) snapModel();
    articulationText();
    drawPlane();
  });
  $('#doors-toggle')?.addEventListener('click', () => {
    doorsOpen = !doorsOpen;
    hangarHint('doors');
    if (!motion) snapModel();
    articulationText();
    drawPlane();
  });
  let hintOf = 'view';
  function hangarHint(control = hintOf) {
    hintOf = control;
    const line = $('#control-hint');
    if (line.textContent !== controlHint(control, lang))
      line.textContent = controlHint(control, lang);
  }
  function configureFlaps() {
    const settings = {
      B738: ['0', '1', '2', '5', '10', '15', '25', '30', '40'],
      B77W: ['0', '1', '5', '15', '20', '25', '30'],
      E190: ['0', '1', '2', '3', '4', '5', 'FULL'],
      CRJ7: ['0', '1', '8', '20', '30', '45'],
    }[fleet[aircraftIndex].code] || ['0', '1', '2', '3', 'FULL'];
    flapTarget = 0;
    levers.flaps.show(settings);
  }
  /** A lever with named steps; a tap on a name moves it there too (DA-FR-401). */
  function lever(id, move) {
    const input = $(`#${id}-lever`),
      steps = $(`#${id}-steps`);
    let names = [];
    function set(step) {
      input.value = String(step);
      input.setAttribute('aria-valuetext', names[step]);
      $(`#${id}-output`).textContent = names[step];
    }
    function moved(step) {
      set(step);
      move(step / (names.length - 1));
      hangarHint(id);
      if (!motion) snapModel();
      drawPlane();
    }
    input.addEventListener('input', () => moved(Number(input.value)));
    steps.addEventListener('click', ({ target }) => {
      const step = [...steps.children].indexOf(target);
      if (step >= 0) moved(step);
    });
    return {
      show(settings) {
        names = settings;
        input.max = String(names.length - 1);
        steps.replaceChildren(
          ...names.map((name, i) => {
            const mark = document.createElement('span');
            mark.textContent = name;
            mark.style.setProperty('--at', String(i / (names.length - 1)));
            return mark;
          }),
        );
        set(0);
      },
    };
  }
  const levers = hasFleet
    ? {
        flaps: lever('flaps', (value) => (flapTarget = value)),
        speedbrake: lever('speedbrake', (value) => (speedbrakeTarget = value)),
      }
    : null;
  if (hasFleet) {
    configureFlaps();
    levers.speedbrake.show(['0', '50%', '100%']);
  }
  // A lever stays folded behind its button; opening one folds the other (DA-FR-401).
  const leverButtons = $$('[data-lever]');
  function openLever(button) {
    const open = button.getAttribute('aria-expanded') !== 'true';
    leverButtons.forEach((other) => {
      const shown = other === button && open;
      other.setAttribute('aria-expanded', String(shown));
      $(`#${other.dataset.lever}-panel`).hidden = !shown;
    });
    if (open) hangarHint(button.dataset.lever);
  }
  leverButtons.forEach((button) => button.addEventListener('click', () => openLever(button)));
  $('#lights-toggle')?.addEventListener('click', () => {
    lightsOn = !lightsOn;
    hangarHint('lights');
    articulationText();
    drawPlane();
  });

  function hudReadouts() {
    verticalSpeed = Math.sin(pitch * D) * airspeed * 101.269;
    $('#pitch-output').textContent = targetPitch + '°';
    $('#speed-output').textContent = targetSpeed + ' KT';
    $('#hud-alt').textContent = 'ALT ' + Math.round(altitude) + ' FT';
    $('#hud-heading').textContent =
      'HDG ' + String(Math.round(heading) % 360).padStart(3, '0') + '°';
    $('#hud-vs').textContent =
      'VS ' + (verticalSpeed >= 0 ? '+' : '') + Math.round(verticalSpeed) + ' FPM';
  }
  function updateFlightDeck(dt) {
    if (flightEnded || gamePaused || (!horizon.visible && !radar.visible)) return;
    dt *= simRate;
    pitch += (targetPitch - pitch) * Math.min(dt / 240, 1);
    const seconds = dt / 1000,
      equilibrium = Math.max(
        140,
        Math.min(360, targetSpeed - pitch * 1.8 - 2 * Math.pow(Math.abs(bank) / 30, 2)),
      ),
      accel = Math.max(-6, Math.min(6, (equilibrium - airspeed) / 2));
    airspeed += accel * seconds;
    verticalSpeed = Math.sin(pitch * D) * airspeed * 101.269;
    altitude = Math.max(0, altitude + (verticalSpeed * dt) / 60000);
    heading =
      (heading + ((1091 * Math.tan(bank * D)) / Math.max(airspeed, 1)) * seconds + 360) % 360;
    const distance = (airspeed * Math.cos(pitch * D) * dt) / 3600000;
    ownEast += Math.sin(heading * D) * distance;
    ownNorth += Math.cos(heading * D) * distance;
    trailClock += dt;
    if (trailClock >= 1000) {
      trailClock %= 1000;
      ownTrail.push([ownEast, ownNorth]);
      if (ownTrail.length > 180) ownTrail.shift();
    }
    updateRadarTraffic(dt);
    updateRadarRange();
    updateFlightSafety();
    hudReadouts();
    ownshipReadout();
    if (!flightEnded) updateFlightGame(dt);
  }

  $('#hud-pitch')?.addEventListener('input', (e) => {
    targetPitch = +e.target.value;
    if (!motion) pitch = targetPitch;
    hudReadouts();
    ownshipReadout();
    drawHorizon();
    drawRadar();
  });
  $('#hud-speed')?.addEventListener('input', (e) => {
    targetSpeed = +e.target.value;
    hudReadouts();
    ownshipReadout();
    drawHorizon();
    drawRadar();
  });
  function resetFlightDeck() {
    flightEnded = false;
    failureReason = '';
    safetyPenalty = conflictCount = 0;
    activeConflicts.clear();
    safetyLevels.clear();
    safetyAlert = { level: 'clear', target: '' };
    gameState = 'idle';
    gamePaused = false;
    gameStep = gameHold = gameElapsed = gameLegElapsed = 0;
    targetBank = bank = targetPitch = pitch = 0;
    airspeed = targetSpeed = 250;
    altitude = 12000;
    heading = 280;
    ownEast = ownNorth = trailClock = trafficTrailClock = 0;
    radarTraffic.forEach((t) => {
      t.east = t.startEast;
      t.north = t.startNorth;
      t.heading = t.startHeading;
      t.waypoint = 0;
      t.trail = [[t.east, t.north]];
    });
    updateRadarRange();
    ownTrail.length = 0;
    ownTrail.push([0, 0]);
    ownshipReadout();
    $('#hud-pitch').value = 0;
    $('#hud-speed').value = 250;
    $('#hud-bank').value = 0;
    $('#bank-output').textContent = '0°';
    hudReadouts();
    ownshipReadout();
    gameText();
    drawHorizon();
    drawRadar();
  }
  $('#hud-reset')?.addEventListener('click', resetFlightDeck);
  if (hasGame) hudReadouts();
  if (hasLog) {
    const route = params.get('route');
    const index = route && /^\d+$/.test(route) ? Number(route) : 0;
    selectFlight(index < flights.length ? index : 0, false);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(
        (entries) => {
          routeInView = entries[0].isIntersecting;
          if (routeInView && motion && !routeManualPause) routePlaying = true;
        },
        { threshold: 0.2 },
      ).observe($('.route-visual'));
    } else routeInView = true;
  }

  function ownshipReadout() {
    const alt = Math.round(altitude),
      hdg = String(Math.round(heading) % 360).padStart(3, '0');
    $('#radar-own').textContent =
      'AFL246 / HDG ' +
      hdg +
      '° / ' +
      alt +
      ' FT / ' +
      Math.round(airspeed) +
      ' KT / E ' +
      ownEast.toFixed(2) +
      ' NM / N ' +
      ownNorth.toFixed(2) +
      ' NM';
    radar.el.setAttribute(
      'aria-label',
      (lang !== 'ru'
        ? lang === 'it'
          ? 'Il tuo aereo simulato: '
          : 'Your simulated aircraft: '
        : 'Твой самолёт в симуляции: ') +
        hdg +
        '° / ' +
        alt +
        ' FT / ' +
        Math.round(airspeed) +
        ' KT',
    );
  }
  function selectRadarTarget(label) {
    if (!radarTargets().some((t) => t.label === label)) return;
    radarSelected = label;
    $('#radar-target').value = label;
    radarTargetDetails();
    drawRadar();
  }
  $('#radar-target')?.addEventListener('change', (e) => selectRadarTarget(e.target.value));
  radar?.el.addEventListener('click', (e) => {
    const rect = radar.el.getBoundingClientRect(),
      x = ((e.clientX - rect.left) * radar.w) / rect.width,
      y = ((e.clientY - rect.top) * radar.h) / rect.height;
    const closest = radarHits
      .map((t) => ({ ...t, d: Math.hypot(t.x - x, t.y - y) }))
      .sort((a, b) => a.d - b.d)[0];
    if (closest && closest.d < 16) selectRadarTarget(closest.label);
  });
  if (hasGame) ownshipReadout();
  // Local pilot challenge; no live ATC or real-world training assessment.
  function flightCommandChecks(command, actual) {
    return {
      heading: Math.abs(((actual.heading - command.heading + 540) % 360) - 180) <= 4,
      altitude: Math.abs(actual.altitude - command.altitude) <= 120,
      speed: Math.abs(actual.speed - command.speed) <= 8,
      stable: Math.abs(actual.bank) < 4 && Math.abs(actual.pitch) < 1.5,
    };
  }
  function gameText() {
    safetyText();
    const en = lang !== 'ru',
      active = gameState === 'active',
      command = flightCommands[gameStep],
      paused = gamePaused || !motion;
    const checks = flightCommandChecks(command, {
      heading,
      altitude,
      speed: airspeed,
      bank,
      pitch,
    });
    const reasonText =
      failureReason === 'ground'
        ? en
          ? lang === 'it'
            ? 'IMPATTO AL SUOLO'
            : 'GROUND IMPACT'
          : 'УДАР О ЗЕМЛЮ'
        : failureReason === 'collision'
          ? en
            ? lang === 'it'
              ? 'COLLISIONE'
              : 'COLLISION'
            : 'СТОЛКНОВЕНИЕ'
          : en
            ? lang === 'it'
              ? 'TEMPO SCADUTO'
              : 'TIME IS UP'
            : 'ВРЕМЯ ВЫШЛО';
    const statusText =
      gameState === 'won'
        ? en
          ? lang === 'it'
            ? 'TUTTI I COMANDI COMPLETATI'
            : 'ALL COMMANDS COMPLETED'
          : 'ВСЕ КОМАНДЫ ВЫПОЛНЕНЫ'
        : gameState === 'failed'
          ? reasonText
          : active
            ? paused
              ? en
                ? lang === 'it'
                  ? 'IN PAUSA'
                  : 'PAUSED'
                : 'ПАУЗА'
              : (en ? (lang === 'it' ? 'COMANDO ' : 'COMMAND ') : 'КОМАНДА ') +
                (gameStep + 1) +
                ' / 3'
            : en
              ? lang === 'it'
                ? 'VOLO LIBERO'
                : 'FREE FLIGHT'
              : 'СВОБОДНЫЙ ПОЛЁТ';
    if ($('#game-status').textContent !== statusText) $('#game-status').textContent = statusText;
    $('#game-start').textContent = active
      ? en
        ? lang === 'it'
          ? 'RIAVVIA'
          : 'RESTART'
        : 'НАЧАТЬ ЗАНОВО'
      : en
        ? lang === 'it'
          ? 'INIZIA LA SFIDA'
          : 'START CHALLENGE'
        : 'НАЧАТЬ ЗАДАНИЕ';
    $('#game-pause').disabled = !active;
    $('#game-pause').textContent = gamePaused
      ? en
        ? lang === 'it'
          ? 'RIPRENDI'
          : 'RESUME'
        : 'ПРОДОЛЖИТЬ'
      : en
        ? lang === 'it'
          ? 'PAUSA'
          : 'PAUSE'
        : 'ПАУЗА';
    $('#game-pause').setAttribute('aria-pressed', String(gamePaused));
    $('#game-targets').hidden = !active;
    $('#game-steps').hidden = gameState !== 'idle';
    for (const [key, value, off] of [
      ['heading', command.heading + '°', ((command.heading - heading + 540) % 360) - 180],
      ['altitude', command.altitude + ' FT', command.altitude - altitude],
      ['speed', command.speed + ' KT', command.speed - airspeed],
    ]) {
      const el = $('#game-' + key);
      el.querySelector('strong').textContent = value;
      el.dataset.met = String(checks[key]);
      el.querySelector('small').textContent = checks[key]
        ? en
          ? lang === 'it'
            ? 'IN TOLLERANZA'
            : 'ON TARGET'
          : 'В ДОПУСКЕ'
        : correction(key, off, lang);
    }
    $('#game-hold').value = gameHold;
    $('#game-hold-label').textContent =
      (en ? (lang === 'it' ? 'MANTENIMENTO ' : 'STABLE HOLD ') : 'УДЕРЖАНИЕ ') +
      gameHold.toFixed(1) +
      ' / 5 ' +
      (en ? 's' : 'с');
    $('#game-time').textContent = Math.floor(gameElapsed) + ' ' + (en ? 'SIM s' : 'СИМ. С');
    const score = flightScore();
    $('#game-score').textContent = gameState === 'won' ? score + ' / 1000' : '—';
    const stored = Number(read('dk-flight-challenge-best-v2'));
    $('#game-best').textContent = Number.isFinite(stored) && stored > 0 ? stored + ' / 1000' : '—';
    $('#game-hint').textContent = !motion
      ? en
        ? lang === 'it'
          ? 'Attiva Motion per iniziare la sfida.'
          : 'Turn Motion on to fly the challenge.'
        : 'Включи Motion, чтобы выполнить задание.'
      : gameState === 'won'
        ? en
          ? lang === 'it'
            ? 'Ben fatto. Riprova per migliorare il punteggio.'
            : 'Good work. Try again to improve your score.'
          : 'Задание выполнено. Попробуй ещё раз и улучши результат.'
        : gameState === 'failed'
          ? failureReason === 'ground'
            ? en
              ? lang === 'it'
                ? 'L’aereo ha raggiunto il suolo. Reimposta o inizia una nuova sfida.'
                : 'The aircraft reached the ground. Reset or start a new challenge.'
              : 'Самолёт достиг земли. Нажми «Сброс» или начни новое задание.'
            : failureReason === 'collision'
              ? en
                ? lang === 'it'
                  ? 'Il tuo aereo è entrato in collisione. Reimposta o inizia una nuova sfida.'
                  : 'Your aircraft collided with traffic. Reset or start a new challenge.'
                : 'Твой самолёт столкнулся с трафиком. Нажми «Сброс» или начни новое задание.'
              : en
                ? lang === 'it'
                  ? 'Il comando non è stato completato entro 120 secondi. Riprova.'
                  : 'The command was not completed within 120 seconds. Try again.'
                : 'Команда не выполнена за 120 секунд. Попробуй ещё раз.'
          : active
            ? en
              ? lang === 'it'
                ? 'Raggiungi i tre obiettivi, livella ali e beccheggio e mantieni per 5 secondi di simulazione.'
                : 'Match all three targets, level the wings and pitch, then hold for 5 simulation seconds.'
              : 'Выставь курс, высоту и скорость. Выровняй крен и тангаж, удерживай параметры 5 секунд симуляции.'
            : en
              ? lang === 'it'
                ? 'Tre comandi ATC. I controlli sotto muovono il tuo aereo azzurro sul radar.'
                : 'Three ATC commands. Controls below move your cyan aircraft on the radar.'
              : 'Три команды диспетчера. Управление ниже двигает твой голубой самолёт на радаре.';
  }
  function updateFlightGame(dt) {
    if (gameState !== 'active') return;
    const previousState = gameState,
      previousStep = gameStep,
      seconds = dt / 1000;
    gameElapsed += seconds;
    gameLegElapsed += seconds;
    const checks = flightCommandChecks(flightCommands[gameStep], {
      heading,
      altitude,
      speed: airspeed,
      bank,
      pitch,
    });
    gameHold = Object.values(checks).every(Boolean) ? Math.min(5, gameHold + seconds) : 0;
    if (gameHold >= 5) {
      if (gameStep === flightCommands.length - 1) {
        gameState = 'won';
        const score = flightScore();
        if (score > Number(read('dk-flight-challenge-best-v2') || 0))
          save('dk-flight-challenge-best-v2', String(score));
      } else {
        gameStep++;
        gameHold = 0;
        gameLegElapsed = 0;
      }
    } else if (gameLegElapsed >= 120) endFlight('timeout');
    gamePaintClock += dt;
    if (gamePaintClock >= 100 || previousState !== gameState || previousStep !== gameStep) {
      gamePaintClock = 0;
      gameText();
    }
  }
  function setPilotBank(value) {
    targetBank = Math.max(-30, Math.min(30, Math.round(value)));
    $('#hud-bank').value = targetBank;
    $('#bank-output').textContent = targetBank + '°';
    if (!motion) bank = targetBank;
    drawHorizon();
  }
  $('#hud-bank')?.addEventListener('input', (e) => setPilotBank(+e.target.value));
  $('#game-start')?.addEventListener('click', () => {
    if (!motion) {
      gameText();
      return;
    }
    resetFlightDeck();
    gameState = 'active';
    gameText();
    drawRadar();
  });
  $('#game-pause')?.addEventListener('click', () => {
    if (gameState !== 'active') return;
    gamePaused = !gamePaused;
    gameText();
  });
  $('#hud-level')?.addEventListener('click', () => {
    setPilotBank(0);
    targetPitch = 0;
    $('#hud-pitch').value = 0;
    if (!motion) pitch = 0;
    hudReadouts();
    drawHorizon();
  });
  $('.deck-screens')?.addEventListener('keydown', (e) => {
    if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (['arrowleft', 'arrowright'].includes(key))
      setPilotBank(targetBank + (key === 'arrowleft' ? -5 : 5));
    else if (['arrowup', 'arrowdown'].includes(key)) {
      targetPitch = Math.max(-10, Math.min(10, targetPitch + (key === 'arrowup' ? 0.5 : -0.5)));
      $('#hud-pitch').value = targetPitch;
      if (!motion) pitch = targetPitch;
      hudReadouts();
      drawHorizon();
    } else if (key === ' ') {
      $('#game-pause').click();
    } else return;
    e.preventDefault();
  });
  ready = true;
  if (hasFleet) {
    const raw = params.get('aircraft');
    const aircraft = raw && /^\d+$/.test(raw) ? Number(raw) : savedAircraft();
    const index = hangarIndex(aircraft);
    if (index !== 0) $(`[data-aircraft="${index}"]`).click();
    else save('dk-aviation-aircraft', '0');
    const view = params.get('view') ?? read('dk-aviation-aircraft-view');
    if (view === 'wire') $('[data-view="wire"]').click();
    else if (view === 'solid') $('[data-view="solid"]').click();
  }
  if (hasDestinations) {
    // The search opens the map with an airport already chosen (DA-FR-232).
    const code = params.get('airport')?.toUpperCase();
    const index = airports.findIndex(([icao]) => icao === code);
    if (index >= 0) selectAirport(index);
  }
  localizePage();
  if (!motion && targetLon !== null) {
    airportView.longitude = targetLon;
    airportView.latitude = targetLat;
  }
  draw();
  start();
  // One step in a task, so that a press or a scroll is answered between them.
  if (hasFleet)
    requestAnimationFrame(() =>
      setTimeout(() => {
        hangarOpen = true;
        faces = getPlaneMesh(fleet[aircraftIndex]);
        requestPlaneDraw();
      }),
    );
})();
