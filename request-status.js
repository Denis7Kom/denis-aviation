// Only the signed-in owner's newest request is observed; no request data is stored locally.
const config = {
  apiKey: 'AIzaSyDNhB8EMckVFlh3r2hSJr9KRZv6Pjlv65w',
  authDomain: 'denis-komarov---aviation.firebaseapp.com',
  projectId: 'denis-komarov---aviation',
  appId: '1:700960122590:web:6dd66719232e8aaa35c44f',
  messagingSenderId: '700960122590',
};
const labels = {
  none: ['Нет заявки', 'No request', 'Nessuna richiesta'],
  new: ['Новая', 'New', 'Nuova'],
  review: ['Рассматривается', 'In review', 'In esame'],
  confirmed: ['Подтверждена', 'Confirmed', 'Confermata'],
  declined: ['Отклонена', 'Declined', 'Rifiutata'],
  completed: ['Завершена', 'Completed', 'Completata'],
  cancelled: ['Отменена', 'Cancelled', 'Annullata'],
  unavailable: ['Статус недоступен', 'Status unavailable', 'Stato non disponibile'],
};
const cabinet = document.querySelector('.nav-cabinet');
const cabinetMenu = cabinet?.querySelector('.cabinet-menu');
const cabinetSummary = cabinet?.querySelector('summary');
const pick = (ru, en, it) => {
  const lang = document.documentElement.lang;
  return lang === 'it' ? it : lang === 'en' ? en : ru;
};
// Who sees the «Админка» item (DA-FR-177). The server and the database rules check the owner again.
const isOwner = (user) =>
  user.email === 'deniska7best@gmail.com' &&
  user.emailVerified === true &&
  (user.providerData ?? []).some((item) => item.providerId === 'google.com');
// A member of the staff has this mark after opening «Админка» or the cabinet (DA-FR-282). It only
// shows the item of the menu: the service checks the rights.
function isStaff(user) {
  try {
    return localStorage.getItem('dk-aviation-staff') === user.uid;
  } catch {
    return false;
  }
}
let signedIn = null; // { name, email, photo, owner, active, signOut }
// The photo of the Google account comes straight from Google and is not stored (DA-FR-248).
function photoOf(address) {
  try {
    const url = new URL(address);
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.googleusercontent.com')) return '';
    return url.href.replace(/=s\d+(-c)?$/, '=s192-c');
  } catch {
    return '';
  }
}
const initials = (person) =>
  (person.name || person.email || '?')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
function face() {
  const avatar = document.createElement('span');
  avatar.className = 'cabinet-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = signedIn ? initials(signedIn) : '';
  if (!signedIn?.photo) return avatar;
  const photo = document.createElement('img');
  photo.alt = '';
  photo.referrerPolicy = 'no-referrer';
  photo.addEventListener('error', () => photo.remove());
  photo.src = signedIn.photo;
  avatar.append(photo);
  return avatar;
}
const svg = (path) => {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('class', 'nav-icon');
  icon.setAttribute('aria-hidden', 'true');
  icon.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  icon.firstChild.setAttribute('d', path);
  return icon;
};
const part = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
function renderCabinet() {
  if (!cabinet || !cabinetMenu) return;
  for (const old of cabinet.querySelectorAll(
    '.cabinet-head, .cabinet-signout, .cabinet-avatar, .cabinet-admin, .cabinet-name, .count',
  ))
    old.remove();
  cabinet.toggleAttribute('data-signed', !!signedIn);
  const head = part('div', 'cabinet-head');
  const root = document.body.dataset.siteRoot || './';
  if (signedIn) {
    const label = cabinetSummary.querySelector('.cabinet-label');
    label.before(face());
    label.after(part('span', 'cabinet-name', (signedIn.name || signedIn.email).split(/[\s@]+/)[0]));
    const who = part('div');
    who.append(part('strong', '', signedIn.name || signedIn.email));
    if (signedIn.name) who.append(part('small', '', signedIn.email));
    head.append(face(), who);
    const out = part('button', 'cabinet-signout');
    out.type = 'button';
    out.append(
      svg('M14 5H6v14h8M10 12h10M16.5 8.5 20 12l-3.5 3.5'),
      pick('Выйти', 'Sign out', 'Esci'),
    );
    out.addEventListener('click', () => signedIn?.signOut());
    cabinetMenu.append(out);
    if (signedIn.owner || signedIn.staff) {
      const admin = part('a', 'menu-link cabinet-admin');
      admin.href = root + 'admin/';
      admin.append(
        svg('M5 21V4h14v17M9 21v-6h6v6M9 8h6M9 11h6'),
        part('b', '', pick('Админка', 'Admin', 'Admin')),
        part(
          'small',
          '',
          signedIn.owner
            ? pick('только для вас', 'only for you', 'solo per te')
            : pick('для сотрудников', 'for the staff', 'per lo staff'),
        ),
        svg('m9 5 7 7-7 7'),
      );
      if (location.pathname.endsWith('/admin/')) admin.setAttribute('aria-current', 'page');
      cabinetMenu.querySelector('.cabinet-tiles').after(admin);
    }
    if (signedIn.active) statusLink?.append(part('span', 'count', String(signedIn.active)));
  } else {
    const who = part('div');
    who.append(
      part('strong', '', pick('Гость', 'Guest', 'Ospite')),
      part(
        'small',
        '',
        pick(
          'Билеты и заявки после входа',
          'Tickets and requests after sign-in',
          'Biglietti e richieste dopo l’accesso',
        ),
      ),
    );
    const login = part(
      'a',
      'cabinet-login',
      pick('Войти через Google', 'Sign in with Google', 'Accedi con Google'),
    );
    login.href = root + 'account/';
    const nobody = part('span', 'cabinet-avatar');
    nobody.append(svg('M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21c1-4 4-6 8-6s7 2 8 6'));
    head.append(nobody, who, login);
  }
  cabinetMenu.prepend(head);
}
const statusLink = document.querySelector('#request-status-link');
const statusText = document.querySelector('#request-status-text');
let current = 'none';
const ACTIVE = ['new', 'review', 'confirmed'];
function renderStatus(status) {
  current = Object.hasOwn(labels, status) ? status : 'unavailable';
  statusLink.dataset.status = current;
  const lang = document.documentElement.lang;
  const label = labels[current][lang === 'it' ? 2 : lang === 'en' ? 1 : 0];
  const index = lang === 'it' ? 2 : lang === 'en' ? 1 : 0;
  const prefix = ['Последняя', 'Latest', 'Ultima'][index];
  const linkLabel = ['Мои заявки', 'My requests', 'Le mie richieste'][index];
  const description =
    current === 'none'
      ? ['Заявок пока нет', 'No requests yet', 'Nessuna richiesta per ora'][index]
      : current === 'unavailable'
        ? label
        : `${prefix}: ${label}`;
  statusLink.setAttribute('aria-label', `${linkLabel}. ${description}`);
  statusText.textContent = description;
}
if (statusLink && statusText) {
  renderStatus('none');
  renderCabinet();
  new MutationObserver(() => {
    renderStatus(current);
    renderCabinet();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['lang'],
  });
  (async () => {
    try {
      const [appSdk, authSdk, fs] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js'),
      ]);
      const app = appSdk.getApps().length ? appSdk.getApp() : appSdk.initializeApp(config);
      const db = fs.getFirestore(app);
      let stop = null;
      let accountId = null;
      const auth = authSdk.getAuth(app);
      authSdk.onAuthStateChanged(auth, (user) => {
        if (stop) stop();
        stop = null;
        accountId = user?.uid || null;
        renderStatus('none');
        signedIn = user
          ? {
              name: user.displayName || '',
              email: user.email || '',
              photo: photoOf(user.photoURL),
              owner: isOwner(user),
              staff: isStaff(user),
              active: 0,
              signOut: () => authSdk.signOut(auth),
            }
          : null;
        renderCabinet();
        if (!user) return;
        const uid = user.uid;
        stop = fs.onSnapshot(
          fs.query(fs.collection(db, 'flightRequests'), fs.where('owner', '==', uid)),
          (snapshot) => {
            if (accountId !== uid) return;
            const documents = snapshot.docs
              .filter((item) => {
                const data = item.data();
                const created = data.createdAt?.toMillis?.();
                return Number.isFinite(created);
              })
              .sort((a, b) => {
                const left = a.data().createdAt,
                  right = b.data().createdAt;
                return (
                  right.seconds - left.seconds ||
                  right.nanoseconds - left.nanoseconds ||
                  b.id.localeCompare(a.id)
                );
              });
            renderStatus(documents.length ? documents[0].data().status : 'none');
            if (signedIn) {
              signedIn.active = documents.filter((item) =>
                ACTIVE.includes(item.data().status),
              ).length;
              renderCabinet();
            }
          },
          () => {
            if (accountId === uid) renderStatus('unavailable');
          },
        );
      });
    } catch (_) {
      renderStatus('unavailable');
    }
  })();
}
