// The site guide (DA-FR-257, 258): six stops over the real blocks of the site. A stop on another
// page opens that page and goes on there. Without this file the site is complete.
(() => {
  const dialog = document.getElementById('site-guide');
  const open = document.getElementById('guide-open');
  if (!dialog || !open || typeof dialog.showModal !== 'function') return;
  const root = document.body.dataset.siteRoot;
  const DAY = 86_400_000;
  // How long the invitation of the home page stays hidden.
  const QUIET = { read: 90, closed: 14 };
  const quietKey = 'denis-aviation-guide-until';
  const stepKey = 'denis-aviation-guide-step';
  const ui = {
    ru: {
      step: (n, all) => `Остановка ${n} из ${all}`,
      previous: 'Назад',
      next: 'Дальше',
      finish: 'Готово',
      stop: 'Закончить',
      invite: 'Впервые здесь? Путеводитель за минуту покажет главное.',
      show: 'Показать',
      later: 'Не сейчас',
    },
    en: {
      step: (n, all) => `Stop ${n} of ${all}`,
      previous: 'Back',
      next: 'Next',
      finish: 'Done',
      stop: 'Finish',
      invite: 'New here? The guide shows the main things in a minute.',
      show: 'Show me',
      later: 'Not now',
    },
    it: {
      step: (n, all) => `Tappa ${n} di ${all}`,
      previous: 'Indietro',
      next: 'Avanti',
      finish: 'Fine',
      stop: 'Termina',
      invite: 'Prima volta qui? La guida mostra le cose principali in un minuto.',
      show: 'Mostra',
      later: 'Non ora',
    },
  };
  // The first block of `target` that is on the page and has a size is lit.
  const stops = [
    {
      path: '',
      target: ['#live-flight .live-flight-card', '#live-flight'],
      ru: ['Главная', 'Что сейчас в небе', 'Здесь видно текущий рейс: маршрут, время и гейты.'],
      en: ['Home', 'What is in the air now', 'The current flight: route, times and gates.'],
      it: ['Home', 'Cosa vola adesso', 'Il volo in corso: rotta, orari e gate.'],
    },
    {
      path: 'flights/',
      target: ['[data-schedule-list]:not(:empty)', '#schedule .section-top'],
      ru: ['Рейс', 'Выберите рейс', 'Расписание ближайших вылетов. Время указано в UTC.'],
      en: ['Flight', 'Choose a flight', 'The schedule of the next departures. Times are in UTC.'],
      it: ['Volo', 'Scegli un volo', 'L’orario delle prossime partenze. Gli orari sono in UTC.'],
    },
    {
      path: 'flights/',
      target: ['[data-booking-map]:not([hidden])', '#sim-reservations .live-flight-card'],
      ru: [
        'Билет',
        'Выберите своё кресло',
        'Когда продажа открыта, нажмите на свободное место. Инициалы показывают, кто уже летит.',
      ],
      en: [
        'Ticket',
        'Choose your seat',
        'When the sale is open, press a free seat. Initials show who is already flying.',
      ],
      it: [
        'Biglietto',
        'Scegli il tuo posto',
        'Quando la vendita è aperta, premi un posto libero. Le iniziali mostrano chi vola già.',
      ],
    },
    {
      path: 'fleet/',
      target: [innerWidth > 700 ? '.hangar-grid' : '.model-wrap', '#flying'],
      ru: ['Ангар', 'Осмотрите самолёт', 'Поверните модель, выпустите шасси, включите огни.'],
      en: [
        'Hangar',
        'Look around the aircraft',
        'Turn the model, lower the gear, switch the lights.',
      ],
      it: ['Hangar', 'Osserva l’aereo', 'Ruota il modello, estrai il carrello, accendi le luci.'],
    },
    {
      path: 'destinations/',
      target: ['.route-player', '#logbook'],
      ru: ['Журнал', 'Повторите полёт', 'Выберите рейс из журнала, и глобус покажет его путь.'],
      en: ['Log', 'Replay a flight', 'Choose a flight of the log and the globe shows its way.'],
      it: ['Diario', 'Rivivi un volo', 'Scegli un volo del diario e il globo ne mostra la rotta.'],
    },
    {
      path: 'account/',
      target: ['#overview'],
      ru: ['Кабинет', 'Всё ваше здесь', 'Билеты, баллы SkyClub, заявки и уведомления.'],
      en: ['Cabinet', 'Everything of yours', 'Tickets, SkyClub Points, requests and notices.'],
      it: [
        'Area personale',
        'Tutto ciò che è tuo',
        'Biglietti, SkyClub Points, richieste e avvisi.',
      ],
    },
  ];
  const $ = (selector) => dialog.querySelector(selector);
  const store = (area, key, value) => {
    try {
      if (value === undefined) return area().getItem(key);
      if (value === null) area().removeItem(key);
      else area().setItem(key, value);
    } catch {
      /* Storage is optional. */
    }
    return null;
  };
  const local = () => localStorage;
  const session = () => sessionStorage;
  const language = () => (ui[document.documentElement.lang] ? document.documentElement.lang : 'ru');
  const still = () => document.documentElement.classList.contains('motion-off');
  let index = 0;
  let lit = null;
  let opener = open;
  let frame = 0;

  const track = $('[data-guide-stops]');
  track.append(
    ...stops.map(() => {
      const item = document.createElement('li');
      item.append(document.createElement('span'));
      return item;
    }),
  );

  function render() {
    const lang = language();
    const words = ui[lang];
    const [, title, about] = stops[index][lang];
    $('[data-guide-progress]').textContent = words.step(index + 1, stops.length);
    $('[data-guide-title]').textContent = title;
    $('[data-guide-description]').textContent = about;
    $('[data-guide-previous]').textContent = words.previous;
    $('[data-guide-previous]').hidden = index === 0;
    $('[data-guide-next]').textContent = index === stops.length - 1 ? words.finish : words.next;
    $('[data-guide-stop]').textContent = words.stop;
    $('[data-guide-stop]').hidden = index === stops.length - 1;
    [...track.children].forEach((item, i) => {
      item.firstChild.textContent = stops[i][lang][0];
      item.toggleAttribute('data-done', i < index);
      if (i === index) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
  }

  function find() {
    for (const selector of stops[index].target) {
      const block = document.querySelector(selector);
      if (block?.getClientRects().length) return block;
    }
    return document.querySelector('#main');
  }

  // The light follows the block while the page moves or grows; the card takes the free side.
  function place() {
    frame = 0;
    if (!dialog.open || !lit) return;
    const box = lit.getBoundingClientRect();
    const head = document.querySelector('header').getBoundingClientRect().bottom + 8;
    const narrow = innerWidth <= 700;
    const card = $('.guide-card').getBoundingClientRect();
    const free = innerHeight - card.height - 40;
    const top = Math.max(box.top - 8, head);
    const bottom = Math.max(Math.min(box.bottom + 8, free), top + 60);
    const left = Math.max(box.left - 8, 6);
    const right = Math.min(box.right + 8, innerWidth - 6);
    const light = $('.guide-light').style;
    light.top = top + 'px';
    light.left = left + 'px';
    light.width = right - left + 'px';
    light.height = bottom - top + 'px';
    const x = Math.min(Math.max((left + right - card.width) / 2, 16), innerWidth - card.width - 16);
    dialog.style.setProperty('--guide-x', (narrow ? 12 : x) + 'px');
    dialog.style.setProperty(
      '--guide-y',
      (narrow ? innerHeight - card.height - 12 : bottom + 22) + 'px',
    );
  }
  const queue = () => {
    frame ||= requestAnimationFrame(place);
  };
  const sizes = 'ResizeObserver' in window ? new ResizeObserver(queue) : null;

  function light(smooth) {
    const block = find();
    if (block !== lit) {
      sizes?.disconnect();
      lit = block;
      sizes?.observe(document.querySelector('#main'));
      sizes?.observe($('.guide-card'));
    }
    const top = scrollY + block.getBoundingClientRect().top;
    const head = document.querySelector('header').offsetHeight + 24;
    scrollTo({ top: top - head, behavior: smooth && !still() ? 'smooth' : 'instant' });
    queue();
  }

  function go(next) {
    if (stops[next].path !== stops[index].path) {
      store(session, stepKey, `${next},${index}`);
      location.href = root + stops[next].path || './';
      return;
    }
    index = next;
    render();
    track.style.setProperty('--at', index);
    light(true);
  }

  function run(start, from = start) {
    hideInvite();
    document.dispatchEvent(new CustomEvent('aviation:guide'));
    index = start;
    render();
    track.style.setProperty('--at', from);
    if (!dialog.open) dialog.showModal();
    light(false);
    // Blocks of the page are filled after it opens: the light waits for them.
    for (const wait of [400, 1500, 3000])
      setTimeout(() => {
        if (dialog.open && index === start && find() !== lit) light(true);
      }, wait);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => track.style.setProperty('--at', index)),
    );
    $('[data-guide-next]').focus({ preventScroll: true });
  }

  function begin() {
    opener = open.closest('details')?.querySelector('summary') ?? open;
    const here = document.body.dataset.page;
    if (here === 'home') return run(0);
    store(session, stepKey, '0,0');
    location.href = root;
  }

  const quiet = (days) => store(local, quietKey, String(Date.now() + days * DAY));
  dialog.addEventListener('close', () => {
    quiet(index === stops.length - 1 ? QUIET.read : QUIET.closed);
    sizes?.disconnect();
    lit = null;
    opener?.focus?.({ preventScroll: true });
  });
  $('[data-guide-stop]').addEventListener('click', () => dialog.close());
  $('[data-guide-previous]').addEventListener('click', () => go(index - 1));
  $('[data-guide-next]').addEventListener('click', () => {
    if (index === stops.length - 1) dialog.close();
    else go(index + 1);
  });
  dialog.addEventListener('keydown', ({ key }) => {
    if (key === 'ArrowRight' && index < stops.length - 1) go(index + 1);
    if (key === 'ArrowLeft' && index > 0) go(index - 1);
  });
  addEventListener('scroll', () => dialog.open && queue(), { passive: true });
  addEventListener('resize', () => dialog.open && queue());
  // Back in the browser may bring a page with the guide still open.
  addEventListener('pageshow', (event) => {
    if (event.persisted && dialog.open) light(false);
  });

  // The invitation of the home page: a small card that covers nothing (DA-FR-258).
  let invite = null;
  function hideInvite() {
    invite?.remove();
    invite = null;
  }
  function inviteText() {
    if (!invite) return;
    const words = ui[language()];
    const [text, show, later] = invite.children;
    text.textContent = words.invite;
    show.textContent = words.show;
    later.textContent = words.later;
  }
  function offer() {
    invite = document.createElement('aside');
    invite.className = 'guide-invite';
    invite.append(...['p', 'button', 'button'].map((tag) => document.createElement(tag)));
    const [, show, later] = invite.children;
    show.type = later.type = 'button';
    show.addEventListener('click', begin);
    later.addEventListener('click', () => {
      quiet(QUIET.closed);
      hideInvite();
    });
    inviteText();
    document.body.append(invite);
  }

  open.hidden = false;
  open.addEventListener('click', begin);
  for (const start of document.querySelectorAll('[data-guide-start]')) {
    start.hidden = false;
    start.addEventListener('click', begin);
  }
  new MutationObserver(() => {
    render();
    inviteText();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  const saved = /^([0-5]),([0-5])$/.exec(store(session, stepKey) ?? '');
  store(session, stepKey, null);
  const page = location.pathname.replace(/index\.html$/, '');
  const at = saved && new URL(root + stops[saved[1]].path, location.href).pathname;
  if (saved && at === page) run(Number(saved[1]), Number(saved[2]));
  else if (
    document.body.dataset.page === 'home' &&
    !location.hash &&
    !(Number(store(local, quietKey)) > Date.now())
  )
    setTimeout(offer, 2500);
})();
