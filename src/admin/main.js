const root = document.querySelector('.admin-panel');
const status = root.querySelector('[data-admin-status]');
const login = root.querySelector('[data-admin-login]');
const area = root.querySelector('[data-admin-manifest]');
const flightLine = root.querySelector('[data-admin-flight]');
const body = root.querySelector('[data-admin-rows]');
let endpoint = '';
let generation = 0;

const copy = {
  ru: {
    loading: 'Загружаем манифест…',
    auth: 'Войдите через Google, чтобы открыть панель.',
    denied: 'Доступ закрыт: панель только для владельца.',
    unavailable: 'Панель сейчас недоступна. Попробуйте позже.',
    empty: 'На текущем рейсе пока нет билетов.',
    none: 'Сейчас нет текущего рейса.',
  },
  en: {
    loading: 'Loading the manifest…',
    auth: 'Sign in with Google to open the panel.',
    denied: 'Access denied: the panel is for the owner only.',
    unavailable: 'The panel is unavailable now. Try again later.',
    empty: 'No tickets on the current flight yet.',
    none: 'There is no current flight.',
  },
  it: {
    loading: 'Caricamento del manifesto…',
    auth: 'Accedi con Google per aprire il pannello.',
    denied: 'Accesso negato: il pannello è solo per il proprietario.',
    unavailable: 'Il pannello non è disponibile ora. Riprova più tardi.',
    empty: 'Nessun biglietto sul volo corrente.',
    none: 'Non c’è un volo corrente.',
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
