// The signed-in person on the «Кабинет» button of every page and at the top of the cabinet
// (DA-FR-247, 248, 303).
const config = {
  apiKey: 'AIzaSyDNhB8EMckVFlh3r2hSJr9KRZv6Pjlv65w',
  authDomain: 'denis-komarov---aviation.firebaseapp.com',
  projectId: 'denis-komarov---aviation',
  appId: '1:700960122590:web:6dd66719232e8aaa35c44f',
  messagingSenderId: '700960122590',
};
const cabinet = document.querySelector('.nav-cabinet');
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
let signedIn = null; // { name, email, photo, admin, signOut }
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
function renderCabinet() {
  if (cabinet) {
    for (const old of cabinet.querySelectorAll('.cabinet-avatar, .cabinet-name')) old.remove();
    cabinet.toggleAttribute('data-signed', !!signedIn);
    if (signedIn) {
      const name = document.createElement('span');
      name.className = 'cabinet-name';
      name.textContent = (signedIn.name || signedIn.email).split(/[\s@]+/)[0];
      const label = cabinet.querySelector('.cabinet-label');
      label.before(face());
      label.after(name);
    }
  }
  if (!person) return;
  person.hidden = !signedIn;
  person.querySelector('[data-cabinet-face]').replaceChildren(...(signedIn ? [face()] : []));
  person.querySelector('[data-cabinet-name]').textContent = signedIn?.name || signedIn?.email || '';
  person.querySelector('[data-cabinet-admin]').hidden = !signedIn?.admin;
}
person
  ?.querySelector('[data-cabinet-signout]')
  .addEventListener('click', () => signedIn?.signOut());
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
            name: user.displayName || '',
            email: user.email || '',
            photo: photoOf(user.photoURL),
            admin: isOwner(user) || isStaff(user),
            signOut: () => authSdk.signOut(auth),
          }
        : null;
      renderCabinet();
    });
  } catch {
    // Without the sign-in service the button still opens the cabinet.
  }
})();
