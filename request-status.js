// The signed-in person on the «Кабинет» button of every page and at the top of the cabinet
// (DA-FR-247, 248, 303), and in the menu under the button (DA-FR-323).
const config = {
  apiKey: 'AIzaSyDNhB8EMckVFlh3r2hSJr9KRZv6Pjlv65w',
  authDomain: 'denis-komarov---aviation.firebaseapp.com',
  projectId: 'denis-komarov---aviation',
  appId: '1:700960122590:web:6dd66719232e8aaa35c44f',
  messagingSenderId: '700960122590',
};
const cabinet = document.querySelector('.nav-cabinet');
const menu = document.querySelector('.profile-menu');
const person = document.querySelector('[data-cabinet-person]');
// Who sees the «Админка» item (DA-FR-177). The server and the database rules check the owner again.
const isOwner = (user) =>
  user.email === 'deniska7best@gmail.com' &&
  user.emailVerified === true &&
  (user.providerData ?? []).some((item) => item.providerId === 'google.com');
// A member of the staff has this mark after opening «Админка» or the cabinet (DA-FR-282). It only
// shows the button: the service checks the rights.
function isStaff(user) {
  try {
    return localStorage.getItem('dk-aviation-staff') === user.uid;
  } catch {
    return false;
  }
}
let signedIn = null; // { user, name, email, photo, admin, signOut }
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
// The nearest ticket is read when a signed-in person reaches for the menu, not on every page.
let ticketReady;
let airportReady;
// The directory is already present on routes which draw cities immediately. Elsewhere only a
// signed-in menu request needs it, with the same content-revision key as the offline shell.
function loadAirportPlaces() {
  const revision = document.body.dataset.airportRevision;
  if (globalThis.DA_AIRPORT_PLACES || !revision) return Promise.resolve();
  airportReady ??= new Promise((resolve) => {
    const script = document.createElement('script');
    const finish = () => {
      clearTimeout(timer);
      resolve();
    };
    // The existing curated names and raw-code fallback remain available on a failed or slow load.
    const timer = setTimeout(finish, 8000);
    script.src = document.body.dataset.siteRoot + 'airport-place-labels.js?v=1&r=' + revision;
    script.addEventListener('load', finish, { once: true });
    script.addEventListener('error', finish, { once: true });
    document.head.append(script);
  });
  return airportReady;
}
function loadTicket() {
  ticketReady ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const revision = document.body.dataset.runtimeRevision;
    script.src = document.body.dataset.siteRoot + 'profile-ticket.js?v=565' + (revision ? '&r=' + revision : '');
    script.addEventListener('load', resolve);
    script.addEventListener('error', reject);
    document.head.append(script);
  });
  return Promise.all([ticketReady, loadAirportPlaces()]);
}
async function askTicket() {
  if (!signedIn && !ticketReady) return;
  try {
    await loadTicket();
    document.dispatchEvent(new CustomEvent('aviation:profile', { detail: signedIn?.user ?? null }));
  } catch {
    // Without a connection the links still work; the next press tries again.
    ticketReady = undefined;
  }
}
function renderMenu() {
  if (!menu) return;
  const part = (name) => menu.querySelector(`[data-profile-${name}]`);
  part('signed').hidden = !signedIn;
  part('guest').hidden = !!signedIn;
  part('face').replaceChildren(...(signedIn ? [face()] : []));
  part('name').textContent = signedIn?.name || signedIn?.email || '';
  part('admin').hidden = !signedIn?.admin;
}
function renderCabinet() {
  if (cabinet) {
    for (const old of cabinet.querySelectorAll('.cabinet-avatar')) old.remove();
    cabinet.toggleAttribute('data-signed', !!signedIn);
    if (signedIn) {
      cabinet.querySelector('.cabinet-label').before(face());
    }
  }
  renderMenu();
  if (!person) return;
  person.hidden = !signedIn;
  person.querySelector('[data-cabinet-face]').replaceChildren(...(signedIn ? [face()] : []));
  person.querySelector('[data-cabinet-name]').textContent = signedIn?.name || signedIn?.email || '';
  person.querySelector('[data-cabinet-admin]').hidden = !signedIn?.admin;
}
person
  ?.querySelector('[data-cabinet-signout]')
  .addEventListener('click', () => signedIn?.signOut());
menu?.parentElement.addEventListener('toggle', ({ target }) => {
  renderMenu();
  if (target.open) askTicket();
});
cabinet?.addEventListener('pointerenter', askTicket);
menu?.querySelector('[data-profile-signout]').addEventListener('click', () => signedIn?.signOut());
(async () => {
  try {
    const [appSdk, authSdk] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js'),
    ]);
    const app = appSdk.getApps().length ? appSdk.getApp() : appSdk.initializeApp(config);
    const auth = authSdk.getAuth(app);
    authSdk.onAuthStateChanged(auth, (user) => {
      signedIn = user
        ? {
            user,
            name: user.displayName || '',
            email: user.email || '',
            photo: photoOf(user.photoURL),
            admin: isOwner(user) || isStaff(user),
            signOut: () => authSdk.signOut(auth),
          }
        : null;
      renderCabinet();
      // The ticket of the former account leaves the menu; an open menu asks for the new one.
      if (ticketReady || menu?.parentElement.open) askTicket();
    });
  } catch {
    // Without the sign-in service the button still opens the cabinet.
  }
})();
