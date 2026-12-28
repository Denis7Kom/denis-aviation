import { POLICY_VERSION } from '../data/policy-version.js';

// The sign-in of the site for the vote; `onUser` gets every change of the account.
export async function connectAccount(onUser) {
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
  sdk.onAuthStateChanged(auth, onUser);
  return async () => {
    const provider = new sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return (await sdk.signInWithPopup(auth, provider)).user;
  };
}

export async function request(base, path, user, data) {
  const response = await fetch(base + path, {
    method: data ? 'POST' : 'GET',
    headers: {
      ...(user ? { authorization: 'Bearer ' + (await user.getIdToken()) } : {}),
      ...(data ? { 'content-type': 'application/json' } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export const acceptPolicy = (base, user) =>
  request(base, '/account/consent', user, { version: POLICY_VERSION }).catch(() => {});
