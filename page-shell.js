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
    const button = $('#motion');
    button.setAttribute('aria-pressed', String(motion));
    const labels = {
      ru: ['Включить анимацию', 'Выключить анимацию'],
      en: ['Enable animations', 'Pause animations'],
      it: ['Attiva le animazioni', 'Metti in pausa le animazioni'],
    };
    button.setAttribute('aria-label', labels[root.lang][Number(motion)]);
    $('#motion-text').textContent = motion ? 'MOTION ON' : 'MOTION OFF';
  }
  function setMotion(on, persist = true) {
    motion = on;
    if (persist) save(motionKey, on ? 'on' : 'off');
    motionText();
    document.dispatchEvent(new CustomEvent('aviation:motion', { detail: on }));
  }
  setLang(read(languageKey) ?? read('requests-language'), false);
  $$('[data-lang]').forEach((button) =>
    button.addEventListener('click', () => setLang(button.dataset.lang)),
  );
  $('#motion').addEventListener('click', () => setMotion(!motion));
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
    if (event.persisted) syncPreferences();
  });
  window.addEventListener('storage', (event) => {
    if ([languageKey, motionKey].includes(event.key)) syncPreferences();
  });
  for (const name of ['pageswap', 'pagereveal']) {
    window.addEventListener(name, ({ viewTransition }) => {
      if (!viewTransition) return;
      // A cancelled optional transition can reject while navigation succeeds.
      viewTransition.ready.catch(() => {});
      if (!motion) viewTransition.skipTransition();
    });
  }
  window.DKAviation = {
    read,
    save,
    setLang,
    setMotion,
    get motion() {
      return motion;
    },
  };

  // Search over the site (DA-FR-232): its file is read at the first opening.
  const searchFile = new URL('palette.js?v=351', document.currentScript.src).href;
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
  document.addEventListener('keydown', (event) => {
    // The place of the key, so that it works in the Russian layout too.
    if (event.code !== 'KeyK' || !(event.ctrlKey || event.metaKey)) return;
    if (event.altKey || event.shiftKey || event.repeat) return;
    event.preventDefault();
    openSearch();
  });

  const nav = $('#navigation');
  const menu = $('#menu');
  const explore = nav.querySelector('details');
  function closeMenu() {
    nav.classList.remove('open');
    menu.setAttribute('aria-expanded', 'false');
    explore.open = false;
  }
  root.classList.add('navigation-ready');
  menu.addEventListener('click', () => {
    if (nav.classList.contains('open')) {
      closeMenu();
    } else {
      nav.classList.add('open');
      menu.setAttribute('aria-expanded', 'true');
      nav.querySelector('a').focus();
    }
  });
  nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (explore.open && explore.contains(document.activeElement)) {
      explore.open = false;
      explore.querySelector('summary').focus();
      event.preventDefault();
    } else if (nav.classList.contains('open')) {
      closeMenu();
      menu.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!nav.contains(event.target) && !menu.contains(event.target)) closeMenu();
  });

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
  function progress() {
    const max = root.scrollHeight - innerHeight;
    $('.progress').style.transform = 'scaleX(' + (max > 0 ? Math.min(scrollY / max, 1) : 0) + ')';
    progressFrame = 0;
  }
  function queueProgress() {
    if (!progressFrame) progressFrame = requestAnimationFrame(progress);
  }
  window.addEventListener('scroll', queueProgress, { passive: true });
  window.addEventListener('resize', queueProgress);
  window.addEventListener('pageshow', queueProgress);
  progress();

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
