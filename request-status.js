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
const cabinetMenu = cabinet?.querySelector(':scope > div');
const cabinetSummary = cabinet?.querySelector('summary');
const pick = (ru, en, it) => {
  const lang = document.documentElement.lang;
  return lang === 'it' ? it : lang === 'en' ? en : ru;
};
// Who sees the «Админка» item (DA-FR-177). The server and the database rules check the owner again.
const isOwner = (user) =>
  user.email === 'deniska7best@gmail.com' && user.emailVerified === true &&
  (user.providerData ?? []).some((item) => item.providerId === 'google.com');
let signedIn = null; // { name, email, owner, active, signOut }
function renderCabinet() {
  if (!cabinet || !cabinetMenu) return;
  cabinet.querySelector('.cabinet-head')?.remove();
  cabinet.querySelector('.cabinet-signout')?.remove();
  cabinet.querySelector('.cabinet-avatar')?.remove();
  cabinet.querySelector('.cabinet-admin')?.remove();
  cabinet.querySelector('.count')?.remove();
  cabinet.toggleAttribute('data-signed', !!signedIn);
  const head = document.createElement('div');
  head.className = 'cabinet-head';
  const root = document.body.dataset.siteRoot || './';
  if (signedIn) {
    const avatar = document.createElement('span');
    avatar.className = 'cabinet-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = (signedIn.name || signedIn.email || '?')
      .split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
    cabinetSummary.insertBefore(avatar, cabinetSummary.firstChild);
    const name = document.createElement('strong');
    name.textContent = signedIn.name || signedIn.email;
    const email = document.createElement('small');
    email.textContent = signedIn.name ? signedIn.email : '';
    head.append(name, email);
    const out = document.createElement('button');
    out.type = 'button';
    out.className = 'cabinet-signout';
    out.textContent = pick('Выйти', 'Sign out', 'Esci');
    out.addEventListener('click', () => signedIn?.signOut());
    cabinetMenu.append(out);
    if (signedIn.owner) {
      const admin = document.createElement('a');
      admin.className = 'cabinet-admin';
      admin.href = root + 'admin/';
      admin.textContent = pick('Админка', 'Admin', 'Admin');
      if (location.pathname.endsWith('/admin/')) admin.setAttribute('aria-current', 'page');
      cabinetMenu.querySelector(':scope > a[href$="#profile"]')?.after(admin);
    }
    if (signedIn.active) {
      const badge = document.createElement('span');
      badge.className = 'count';
      badge.textContent = String(signedIn.active);
      statusLink?.insertBefore(badge, statusLink.firstElementChild?.nextSibling ?? null);
    }
  } else {
    const guest = document.createElement('strong');
    guest.textContent = pick('Гость', 'Guest', 'Ospite');
    const login = document.createElement('a');
    login.href = root + 'account/';
    login.textContent = pick('Войти через Google', 'Sign in with Google', 'Accedi con Google');
    head.append(guest, login);
  }
  cabinetMenu.prepend(head);
}
const statusLink = document.querySelector('#request-status-link');
const tooltip = document.querySelector('#request-status-tooltip');
let current = 'none';
const ACTIVE = ['new', 'review', 'confirmed'];
function renderStatus(status) {
  current = Object.hasOwn(labels, status) ? status : 'unavailable';
  statusLink.dataset.status = current;
  const lang = document.documentElement.lang;
  const label = labels[current][lang === 'it' ? 2 : lang === 'en' ? 1 : 0];
  const index = lang === 'it' ? 2 : lang === 'en' ? 1 : 0;
  const prefix = ['Последняя заявка', 'Latest request', 'Ultima richiesta'][index];
  const linkLabel = ['Заявки', 'Requests', 'Richieste'][index];
  const description = current === 'none'
    ? ['Заявок пока нет', 'No requests yet', 'Nessuna richiesta per ora'][index]
    : current === 'unavailable' ? label : `${prefix}: ${label}`;
  statusLink.setAttribute('aria-label', `${linkLabel}. ${description}`);
  tooltip.textContent = description;
}
if (statusLink && tooltip) {
  renderStatus('none');
  statusLink.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') statusLink.dataset.tooltipDismissed = 'true';
  });
  for (const event of ['mouseleave', 'blur']) {
    statusLink.addEventListener(event, () => { delete statusLink.dataset.tooltipDismissed; });
  }
  renderCabinet();
  new MutationObserver(() => {
    renderStatus(current);
    renderCabinet();
  }).observe(document.documentElement, {
    attributes: true, attributeFilter: ['lang'],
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
          ? { name: user.displayName || '', email: user.email || '', owner: isOwner(user), active: 0, signOut: () => authSdk.signOut(auth) }
          : null;
        renderCabinet();
        if (!user) return;
        const uid = user.uid;
        stop = fs.onSnapshot(fs.query(fs.collection(db, 'flightRequests'), fs.where('owner', '==', uid)), (snapshot) => {
          if (accountId !== uid) return;
          const documents = snapshot.docs.filter((item) => {
            const data = item.data();
            const created = data.createdAt?.toMillis?.();
            return Number.isFinite(created);
          }).sort((a, b) => {
            const left = a.data().createdAt, right = b.data().createdAt;
            return right.seconds - left.seconds || right.nanoseconds - left.nanoseconds || b.id.localeCompare(a.id);
          });
          renderStatus(documents.length ? documents[0].data().status : 'none');
          if (signedIn) {
            signedIn.active = documents.filter((item) => ACTIVE.includes(item.data().status)).length;
            renderCabinet();
          }
        }, () => { if (accountId === uid) renderStatus('unavailable'); });
      });
    } catch (_) { renderStatus('unavailable'); }
  })();
}
