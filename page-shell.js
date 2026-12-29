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
    if (event.persisted) syncPreferences();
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
  const searchFile = new URL('palette.js?v=438', document.currentScript.src).href;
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

  // The list of languages closes after a choice, by Escape and by a press beside it (DA-FR-304).
  const languageMenu = $('.language');
  const languageButton = languageMenu.querySelector('summary');
  root.classList.add('navigation-ready');
  function closeLanguages() {
    if (languageMenu.contains(document.activeElement)) languageButton.focus();
    languageMenu.open = false;
  }
  languageMenu.addEventListener('click', (event) => {
    if (event.target.closest('[data-lang]')) closeLanguages();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || !languageMenu.open) return;
    closeLanguages();
    event.preventDefault();
  });
  document.addEventListener('click', (event) => {
    if (!languageMenu.contains(event.target)) languageMenu.open = false;
  });
  languageMenu.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !languageMenu.contains(event.relatedTarget))
      languageMenu.open = false;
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
