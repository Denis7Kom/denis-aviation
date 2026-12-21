const root = document.querySelector('.admin-panel');
const status = root.querySelector('[data-admin-status]');
const login = root.querySelector('[data-admin-login]');
const area = root.querySelector('[data-admin-manifest]');
const flightLine = root.querySelector('[data-admin-flight]');
const body = root.querySelector('[data-admin-rows]');
const flightData = root.querySelector('[data-admin-flight-data]');
const flightForm = root.querySelector('[data-admin-flight-form]');
const club = root.querySelector('[data-admin-club]');
const clubRows = root.querySelector('[data-admin-club-rows]');
const search = root.querySelector('[data-admin-search]');
const requestsCard = root.querySelector('[data-admin-requests]');
let endpoint = '';
let clubUser = null;
let clubData = [];
let generation = 0;

const copy = {
  ru: {
    loading: 'Загружаем манифест…',
    auth: 'Войдите через Google, чтобы открыть панель.',
    denied: 'Доступ закрыт: панель только для владельца.',
    unavailable: 'Панель сейчас недоступна. Попробуйте позже.',
    empty: 'На текущем рейсе пока нет билетов.',
    none: 'Сейчас нет текущего рейса.',
    hide: 'Скрыть',
    show: 'Показать',
    shown: 'В списке',
    hiddenLabel: 'Скрыт',
    saveFailed: 'Не удалось сохранить. Проверьте время (ЧЧ:ММ) и попробуйте ещё раз.',
    saved: 'Сохранено.',
    resetDone: 'Сброшено к VATSIM.',
  },
  en: {
    loading: 'Loading the manifest…',
    auth: 'Sign in with Google to open the panel.',
    denied: 'Access denied: the panel is for the owner only.',
    unavailable: 'The panel is unavailable now. Try again later.',
    empty: 'No tickets on the current flight yet.',
    none: 'There is no current flight.',
    hide: 'Hide',
    show: 'Show',
    shown: 'Listed',
    hiddenLabel: 'Hidden',
    saveFailed: 'Could not save. Check the time (HH:MM) and try again.',
    saved: 'Saved.',
    resetDone: 'Reset to VATSIM.',
  },
  it: {
    loading: 'Caricamento del manifesto…',
    auth: 'Accedi con Google per aprire il pannello.',
    denied: 'Accesso negato: il pannello è solo per il proprietario.',
    unavailable: 'Il pannello non è disponibile ora. Riprova più tardi.',
    empty: 'Nessun biglietto sul volo corrente.',
    none: 'Non c’è un volo corrente.',
    hide: 'Nascondi',
    show: 'Mostra',
    shown: 'In elenco',
    hiddenLabel: 'Nascosto',
    saveFailed: 'Impossibile salvare. Controlla l’ora (HH:MM) e riprova.',
    saved: 'Salvato.',
    resetDone: 'Ripristinato VATSIM.',
  },
};
const language = () => (copy[document.documentElement.lang] ? document.documentElement.lang : 'ru');
const setStatus = (code) => {
  status.dataset.code = code;
  status.textContent = code ? copy[language()][code] : '';
};
const cell = (text) => {
  const node = document.createElement('td');
  node.textContent = text;
  return node;
};

function render(data) {
  body.replaceChildren();
  area.hidden = false;
  if (requestsCard) requestsCard.hidden = false;
  if (!data.flight) {
    flightLine.textContent = '';
    setStatus('none');
    return;
  }
  flightLine.textContent = `${data.flight.callsign} · ${data.flight.departure} → ${data.flight.arrival}`;
  setStatus(data.rows.length ? '' : 'empty');
  const format = new Intl.DateTimeFormat(language(), { dateStyle: 'medium', timeStyle: 'short' });
  for (const row of data.rows) {
    const line = document.createElement('tr');
    line.append(
      cell(row.seat),
      cell(row.cabin),
      cell(row.passenger),
      cell(format.format(row.confirmedAt)),
      cell(row.reference),
    );
    body.append(line);
  }
}

const hours = (ms) =>
  new Intl.NumberFormat(language(), { maximumFractionDigits: 1 }).format(ms / 3600_000);

function renderClub() {
  const needle = search.value.trim().toLowerCase();
  clubRows.replaceChildren();
  let place = 0;
  for (const item of clubData) {
    if (!item.hidden) place += 1;
    if (needle && !item.nickname.toLowerCase().includes(needle)) continue;
    const line = document.createElement('tr');
    const action = document.createElement('td');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = copy[language()][item.hidden ? 'show' : 'hide'];
    button.addEventListener('click', () => toggle(item, button));
    action.append(
      document.createTextNode(copy[language()][item.hidden ? 'hiddenLabel' : 'shown'] + ' '),
      button,
    );
    line.append(
      cell(item.hidden ? '—' : String(place)),
      cell(item.nickname),
      cell(item.tier),
      cell(hours(item.durationMs)),
      action,
    );
    clubRows.append(line);
  }
}

async function toggle(item, button) {
  button.disabled = true;
  try {
    const response = await fetch(endpoint + '/admin/top/hide', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + (await clubUser.getIdToken()),
        'content-type': 'application/json',
      },
      body: JSON.stringify({ id: item.id, hidden: !item.hidden }),
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error('save');
    item.hidden = !item.hidden;
    setStatus('');
  } catch {
    setStatus('saveFailed');
  }
  renderClub();
}

async function loadClub(user, id) {
  const response = await fetch(endpoint + '/admin/passengers', {
    headers: { authorization: 'Bearer ' + (await user.getIdToken()) },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  if (id !== generation || !response.ok) return;
  clubUser = user;
  clubData = (await response.json()).passengers;
  club.hidden = false;
  flightData.hidden = false;
  renderClub();
}

search.addEventListener('input', renderClub);

async function saveFlight(payload, done) {
  try {
    const response = await fetch(endpoint + '/admin/flight-data', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + (await clubUser.getIdToken()),
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error('save');
    setStatus(done);
  } catch {
    setStatus('saveFailed');
  }
}

flightForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(flightForm));
  saveFlight(data, 'saved');
});
flightForm.querySelector('[data-admin-flight-reset]').addEventListener('click', () => {
  flightForm.reset();
  saveFlight({ reset: true }, 'resetDone');
});

async function load(user, id) {
  const response = await fetch(endpoint + '/admin/manifest', {
    headers: { authorization: 'Bearer ' + (await user.getIdToken()) },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  if (id !== generation) return;
  if (response.status === 403) return setStatus('denied');
  if (!response.ok) throw new Error('unavailable');
  render(await response.json());
  await loadClub(user, id);
}

async function start() {
  const config = await fetch('../booking-config.json', { cache: 'no-store' }).then((response) =>
    response.json(),
  );
  if (!config.apiBase) throw new Error('unavailable');
  const url = new URL(config.apiBase);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new Error('unavailable');
  endpoint = url.href.replace(/\/$/, '');
  const [app, sdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js'),
  ]);
  const firebase = app.getApps().length
    ? app.getApp()
    : app.initializeApp({
        apiKey: 'AIzaSyDNhB8EMckVFlh3r2hSJr9KRZv6Pjlv65w',
        authDomain: 'denis-komarov---aviation.firebaseapp.com',
        projectId: 'denis-komarov---aviation',
        appId: '1:700960122590:web:6dd66719232e8aaa35c44f',
        messagingSenderId: '700960122590',
      });
  const auth = sdk.getAuth(firebase);
  login.addEventListener('click', () => {
    const provider = new sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    sdk.signInWithPopup(auth, provider).catch(() => setStatus('auth'));
  });
  sdk.onAuthStateChanged(auth, async (user) => {
    const id = ++generation;
    area.hidden = true;
    if (requestsCard) requestsCard.hidden = true;
    club.hidden = true;
    flightData.hidden = true;
    clubRows.replaceChildren();
    body.replaceChildren();
    login.hidden = Boolean(user);
    setStatus(user ? 'loading' : 'auth');
    if (!user) return;
    try {
      await load(user, id);
    } catch {
      if (id === generation) setStatus('unavailable');
    }
  });
}

start().catch(() => setStatus('unavailable'));
