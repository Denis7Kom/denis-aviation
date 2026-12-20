(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const root = document.body.dataset.siteRoot;
  let lang = document.documentElement.lang;
  const gallery = Array.isArray(window.DK_GALLERY) ? window.DK_GALLERY : [];
  let galleryIndex = 0,
    galleryOpener = null;
  let galleryVisible = gallery.map((_, i) => i);
  function galleryText() {
    if (!gallery.length) return;
    const f = gallery[galleryIndex];
    $('#gallery-title').textContent = f.title[lang === 'it' ? 'en' : lang];
    $('#gallery-caption').textContent = f.caption[lang === 'it' ? 'en' : lang];
    $('.lightbox-caption').hidden =
      !f.title[lang === 'it' ? 'en' : lang] && !f.caption[lang === 'it' ? 'en' : lang];
    const dialog = $('#gallery-dialog');
    if (f.title[lang === 'it' ? 'en' : lang]) {
      dialog.setAttribute('aria-labelledby', 'gallery-title');
      dialog.removeAttribute('aria-label');
    } else {
      dialog.removeAttribute('aria-labelledby');
      dialog.setAttribute(
        'aria-label',
        lang === 'it'
          ? f.alt.it ||
              (f.alt.en === 'Tanker aircraft and two fighters in Infinite Flight'
                ? 'Aereo cisterna e due caccia in Infinite Flight'
                : f.alt.en)
          : f.alt[lang],
      );
    }
    $('#gallery-image').alt =
      lang === 'it'
        ? f.alt.it ||
          (f.alt.en === 'Tanker aircraft and two fighters in Infinite Flight'
            ? 'Aereo cisterna e due caccia in Infinite Flight'
            : f.alt.en)
        : f.alt[lang];
    $('#gallery-counter').textContent =
      galleryVisible.indexOf(galleryIndex) + 1 + ' / ' + galleryVisible.length;
    $$('[data-gallery]').forEach((b) => {
      const f = gallery[+b.dataset.gallery];
      b.querySelector('img').alt =
        lang === 'it'
          ? f.alt.it ||
            (f.alt.en === 'Tanker aircraft and two fighters in Infinite Flight'
              ? 'Aereo cisterna e due caccia in Infinite Flight'
              : f.alt.en)
          : f.alt[lang];
      b.querySelector('span').textContent = f.title[lang === 'it' ? 'en' : lang];
      b.querySelector('span').hidden = !f.title[lang === 'it' ? 'en' : lang];
    });
  }
  function openGallery(i, opener) {
    galleryIndex = (i + gallery.length) % gallery.length;
    galleryOpener = opener || galleryOpener;
    $('#gallery-image').src = root + gallery[galleryIndex].src;
    galleryText();
    if (!$('#gallery-dialog').open) $('#gallery-dialog').showModal();
  }
  function moveGallery(delta) {
    const i = galleryVisible.indexOf(galleryIndex);
    if (i >= 0)
      openGallery(galleryVisible[(i + delta + galleryVisible.length) % galleryVisible.length]);
  }
  if (gallery.length) {
    $('#gallery').hidden = false;
    gallery.forEach((f, i) => {
      const b = document.createElement('button');
      b.className = 'gallery-frame';
      b.dataset.gallery = i;
      const img = document.createElement('img');
      img.src = root + f.src;
      img.loading = 'lazy';
      img.decoding = 'async';
      const label = document.createElement('span');
      b.append(img);
      b.append(label);
      b.addEventListener('click', () => openGallery(i, b));
      $('#gallery-grid').append(b);
    });
    $$('[data-gallery-filter]').forEach((filter) => {
      const selected = filter.dataset.galleryFilter;
      filter.querySelector('[data-folder-count]').textContent =
        selected === 'all'
          ? gallery.length
          : gallery.filter((item) => item.categories?.includes(selected)).length;
      filter.addEventListener('click', () => {
        const selected = filter.dataset.galleryFilter;
        galleryVisible = gallery
          .map((item, i) => (selected === 'all' || item.categories?.includes(selected) ? i : -1))
          .filter((i) => i >= 0);
        $$('[data-gallery-filter]').forEach((button) =>
          button.setAttribute('aria-pressed', String(button === filter)),
        );
        $$('[data-gallery]').forEach((button) => {
          button.hidden = !galleryVisible.includes(Number(button.dataset.gallery));
        });
        $('#gallery-folders').hidden = true;
        $('#gallery-collection').hidden = false;
        $('#gallery-back').focus();
      });
    });
    $('#gallery-back').addEventListener('click', () => {
      $('#gallery-collection').hidden = true;
      $('#gallery-folders').hidden = false;
      const selected = $$('[data-gallery-filter]').find(
        (button) => button.getAttribute('aria-pressed') === 'true',
      );
      selected?.focus();
    });
  }
  $('#gallery-close').addEventListener('click', () => $('#gallery-dialog').close());
  $('#gallery-prev').addEventListener('click', () => moveGallery(-1));
  $('#gallery-next').addEventListener('click', () => moveGallery(1));
  $('#gallery-dialog').addEventListener('close', () => galleryOpener?.focus());
  $('#gallery-dialog').addEventListener('keydown', (e) => {
    if (!gallery.length) return;
    if (e.key === 'ArrowRight') moveGallery(1);
    if (e.key === 'ArrowLeft') moveGallery(-1);
  });
  galleryText();
  document.addEventListener('aviation:language', (event) => {
    lang = event.detail;
    galleryText();
  });
})();
