(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const read = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const save = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Storage is optional. */
    }
  };
  const languageKey = 'dk-aviation-lang';
  const motionKey = 'dk-aviation-motion';
  const languages = ['ru', 'en', 'it'];
  const translations = $$('[data-en]').map((node) => [node, node.innerHTML]);

  function setLang(lang, persist = true) {
    if (!languages.includes(lang)) lang = 'ru';
    root.lang = lang;
    for (const [node, russian] of translations) {
      // Only authored translations in static templates are used here.
      node.innerHTML = lang === 'ru' ? russian : node.dataset[lang] || node.dataset.en;
    }
    for (const node of $$('[data-aria-ru]')) {
      const key = 'aria' + lang[0].toUpperCase() + lang[1];
      node.setAttribute('aria-label', node.dataset[key] || node.dataset.ariaRu);
    }
    for (const button of $$('[data-lang]')) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    }
    const title = document.body.getAttribute('data-title-' + lang);
    if (title) document.title = title;
    if (persist) save(languageKey, lang);
    motionText();
    document.dispatchEvent(new CustomEvent('aviation:language', { detail: lang }));
  }
  let motion = !reduced.matches && read(motionKey) !== 'off';
  function motionText() {
    root.classList.toggle('motion-off', !motion);
    if (!motion) stopArc();
    // The switch stands in the settings of the cabinet (DA-FR-304).
    $('#motion')?.setAttribute('aria-checked', String(motion));
  }
  function setMotion(on, persist = true) {
    motion = on;
    if (persist) save(motionKey, on ? 'on' : 'off');
    motionText();
    document.dispatchEvent(new CustomEvent('aviation:motion', { detail: on }));
  }
  setLang(read(languageKey) ?? read('requests-language'), false);
  $('.arc-header')?.addEventListener('animationend', (event) => {
    if (['arc-wordmark', 'arc-wordmark-settle'].includes(event.animationName)) stopArc();
  });
  matchMedia('(prefers-contrast: more), (forced-colors: active)').addEventListener(
    'change',
    ({ matches }) => {
      if (matches) stopArc();
    },
  );
  $$('[data-lang]').forEach((button) =>
    button.addEventListener('click', () => setLang(button.dataset.lang)),
  );
  $('#motion')?.addEventListener('click', () => setMotion(!motion));
  reduced.addEventListener('change', () =>
    setMotion(!reduced.matches && read(motionKey) !== 'off', false),
  );
  function syncPreferences() {
    const savedLang = read(languageKey);
    if (languages.includes(savedLang) && savedLang !== root.lang) setLang(savedLang, false);
    const savedMotion = !reduced.matches && read(motionKey) !== 'off';
    if (motion !== savedMotion) setMotion(savedMotion, false);
  }
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      stopArc();
      syncPreferences();
    }
  });
  window.addEventListener('storage', (event) => {
    if ([languageKey, motionKey].includes(event.key)) syncPreferences();
  });
  for (const name of ['pageswap', 'pagereveal']) {
    window.addEventListener(name, ({ viewTransition }) => {
      if (!viewTransition) return;
      // A cancelled optional transition can reject while navigation succeeds.
      for (const part of ['ready', 'finished', 'updateCallbackDone'])
        viewTransition[part]?.catch(() => {});
      if (!motion) viewTransition.skipTransition();
    });
  }
  // The light view (DA-FR-395): a page that cannot keep its pace draws less. Only the pace that the
  // page has measured decides, not the name of the device; it is remembered until the tab closes.
  const lightKey = 'dk-aviation-light';
  let light = false;
  try {
    light = sessionStorage.getItem(lightKey) === 'on';
  } catch {
    /* Storage is optional. */
  }
  root.classList.toggle('light', light);
  // Reloads and direct/external project arrivals run once on this document.
  // Ordinary internal links and history/restored pages never replay the signature.
  function startArc() {
    try {
      if (
        !motion ||
        document.prerendering ||
        matchMedia('(prefers-contrast: more), (forced-colors: active)').matches
      )
        return;
      const key = 'dk-aviation-arc';
      const seen = sessionStorage.getItem(key);
      // A blocked preference store is also a static fallback.
      localStorage.getItem(motionKey);
      const type = performance.getEntriesByType('navigation')[0]?.type;
      if (type && type !== 'navigate' && type !== 'reload') return;
      if (type !== 'reload') {
        const site = new URL(document.body.dataset.siteRoot || './', location.href);
        const from = document.referrer && new URL(document.referrer);
        if (
          from &&
          from.origin === site.origin &&
          (from.pathname.startsWith(site.pathname) || from.pathname === site.pathname.slice(0, -1))
        )
          return;
        // Older timing implementations cannot distinguish a direct arrival from a reload.
        if (!type && seen) return;
      }
      // The final artwork is always visible without JS. If the browser has already
      // painted, or the tab uses light view, use the transform-only signature without
      // wiping or fading the visible airfoils and wordmark.
      const painted = performance.getEntriesByName('first-contentful-paint').length > 0;
      sessionStorage.setItem(key, '1');
      if (painted || light) root.classList.add('arc-visible');
      root.classList.add('arc-entry');
    } catch {
      /* Optional decoration: static when storage or timing cannot be read. */
    }
  }
  startArc();
  function stopArc() {
    root.classList.remove('arc-entry');
    root.classList.remove('arc-visible');
  }
  function lighten() {
    light = true;
    root.classList.add('light');
    // The lightweight signature can finish safely without the expensive reveal.
    if (!root.classList.contains('arc-visible')) stopArc();
    try {
      sessionStorage.setItem(lightKey, 'on');
    } catch {
      /* Storage is optional. */
    }
    document.dispatchEvent(new CustomEvent('aviation:light'));
  }
  // A series is slow when two frames of five are; two slow series in a row decide.
  const SERIES_MS = 600;
  const SLOW_FRAME_MS = 25;
  let watching = false;
  let slowSeries = 0;
  function watchPace(series) {
    if (watching || light || !motion) return;
    watching = true;
    let began = 0;
    let before = 0;
    let frames = 0;
    let slow = 0;
    const look = (now) => {
      // One long task of the loading or a hidden tab is not the pace of the page.
      if (!began || now - before > 350) {
        began = now;
        frames = slow = 0;
      } else {
        frames++;
        if (now - before > SLOW_FRAME_MS) slow++;
      }
      before = now;
      if (now - began >= SERIES_MS) {
        slowSeries = slow > frames * 0.4 ? slowSeries + 1 : 0;
        began = now;
        frames = slow = 0;
        series--;
        if (slowSeries === 2) lighten();
      }
      if (series > 0 && !light && motion) requestAnimationFrame(look);
      else watching = false;
    };
    requestAnimationFrame(look);
  }
  window.addEventListener('load', () => setTimeout(watchPace, 800, 6));
  window.addEventListener('scroll', () => watchPace(2), { passive: true });

  window.DKAviation = {
    read,
    save,
    setLang,
    setMotion,
    get light() {
      return light;
    },
    get motion() {
      return motion;
    },
  };

  // Search over the site (DA-FR-232): its file is read at the first opening.
  const revision = document.body.dataset.runtimeRevision;
  const searchFile = new URL(
    'palette.js?v=565' + (revision ? '&r=' + revision : ''),
    document.currentScript.src,
  ).href;
  let searchReady;
  async function openSearch() {
    searchReady ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = searchFile;
      script.addEventListener('load', resolve);
      script.addEventListener('error', reject);
      document.head.append(script);
    });
    try {
      await searchReady;
      document.dispatchEvent(new CustomEvent('aviation:search'));
    } catch {
      // Without a connection the menu still works; the next press tries again.
      searchReady = undefined;
    }
  }
  $('#search-open').addEventListener('click', openSearch);
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#search-open kbd').textContent = '⌘ K';
  document.addEventListener('keydown', (event) => {
    // The place of the key, so that it works in the Russian layout too.
    if (event.code !== 'KeyK' || !(event.ctrlKey || event.metaKey)) return;
    if (event.altKey || event.shiftKey || event.repeat) return;
    event.preventDefault();
    openSearch();
  });

  // The lists of the header, languages (DA-FR-304) and the profile (DA-FR-323), close after a choice,
  // by Escape and by a press beside them.
  root.classList.add('navigation-ready');
  for (const menu of $$('.language, .profile')) {
    const close = () => {
      if (menu.contains(document.activeElement)) menu.querySelector('summary').focus();
      menu.open = false;
    };
    menu.addEventListener('click', (event) => {
      if (event.target.closest('a, button')) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !menu.open) return;
      close();
      event.preventDefault();
    });
    document.addEventListener('click', (event) => {
      if (!menu.contains(event.target)) menu.open = false;
    });
    menu.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
    });
  }

  // Blocks above the target of a link are filled after the page opens: the target keeps its place
  // until the visitor moves the page (DA-FR-232).
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (target && 'ResizeObserver' in window) {
    const hold = new ResizeObserver(() => target.scrollIntoView({ behavior: 'instant' }));
    const release = () => hold.disconnect();
    hold.observe($('#main'));
    for (const name of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
      window.addEventListener(name, release, { once: true, passive: true });
    setTimeout(release, 4000);
  }

  let progressFrame = 0;
  // The height is asked for only after it has changed: asking in every frame of a scroll makes the
  // browser lay the page out again (DA-FR-396).
  const progressLine = $('.progress');
  let max = 0;
  function progress() {
    progressLine.style.transform = 'scaleX(' + (max > 0 ? Math.min(scrollY / max, 1) : 0) + ')';
    progressFrame = 0;
  }
  function queueProgress() {
    if (!progressFrame) progressFrame = requestAnimationFrame(progress);
  }
  window.addEventListener('scroll', queueProgress, { passive: true });
  window.addEventListener('pageshow', queueProgress);
  function measure() {
    max = root.scrollHeight - innerHeight;
    queueProgress();
  }
  window.addEventListener('resize', measure);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body);
  else measure();

  const utc = $('#utc');
  function clock() {
    const now = new Date();
    $('#year').textContent = now.getUTCFullYear();
    if (utc) {
      utc.textContent = now.toISOString().slice(11, 19) + ' UTC';
      utc.dateTime = now.toISOString();
    }
  }
  clock();
  if (utc)
    setInterval(() => {
      if (!document.hidden) clock();
    }, 1000);

  if ('IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('visible');
          reveal.unobserve(entry.target);
        }
      },
      { threshold: 0.06 },
    );
    $$('.reveal').forEach((node) => reveal.observe(node));
    root.classList.add('js');

    const scenes = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          entry.target.classList.toggle('scene-active', entry.isIntersecting);
      },
      { rootMargin: '40px' },
    );
    $$('main section').forEach((node) => {
      node.classList.add('scene');
      scenes.observe(node);
    });
  }
})();
