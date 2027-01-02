import { ProviderError } from './diagnostics.js';

const tokenUrl = 'https://oauth2.googleapis.com/token';
const keyCache = new WeakMap();

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export async function lookupIdentity(token, env) {
  if (!token || !env.FIREBASE_WEB_API_KEY) return null;
  const response = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' +
      encodeURIComponent(env.FIREBASE_WEB_API_KEY),
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(5000),
    },
  ).catch(() => {
    throw new ProviderError('identity');
  });
  if (response.status === 400 || response.status === 401) return null;
  if (!response.ok) throw new ProviderError('identity', response.status);
  const { users } = await response.json().catch(() => {
    throw new ProviderError('identity');
  });
  if (users?.length !== 1 || users[0].disabled) return null;
  const user = users[0];
  const uid = user.localId;
  let claims = null;
  try {
    claims = JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/')));
  } catch {
    // The verified account may still be used for passenger operations.
  }
  const google =
    user.emailVerified === true &&
    claims?.sub === uid &&
    claims?.firebase?.sign_in_provider === 'google.com';
  return typeof uid === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(uid)
    ? { uid, google, owner: google && user.email === 'deniska7best@gmail.com' }
    : null;
}

export async function lookupUid(token, env) {
  return (await lookupIdentity(token, env))?.uid ?? null;
}

let cachedToken = null;
let cachedMonitoringToken = null;
export const googleAccessToken = (env) => serviceToken(env, false);
export const monitoringAccessToken = (env) => serviceToken(env, true);
async function serviceToken(env, monitoring) {
  const tokenCache = monitoring ? cachedMonitoringToken : cachedToken;
  const now = Math.floor(Date.now() / 1000);
  if (tokenCache?.email === env.BOOKING_SERVICE_EMAIL && tokenCache.expiry > now + 60)
    return tokenCache.value;
  const encode = (data) => base64url(new TextEncoder().encode(JSON.stringify(data)));
  const claims = {
    iss: env.BOOKING_SERVICE_EMAIL,
    scope: monitoring
      ? 'https://www.googleapis.com/auth/monitoring.read'
      : 'https://www.googleapis.com/auth/datastore',
    aud: tokenUrl,
    iat: now,
    exp: now + 3600,
  };
  let key = keyCache.get(env);
  if (!key) {
    const pem = env.BOOKING_SERVICE_PRIVATE_KEY.replace(/-----[^-]+-----|\s+/g, '');
    key = await crypto.subtle.importKey(
      'pkcs8',
      Uint8Array.from(atob(pem), (letter) => letter.charCodeAt(0)),
      {
        name: 'RSASSA-PKCS1-v1_5',
        hash: 'SHA-256',
      },
      false,
      ['sign'],
    );
    keyCache.set(env, key);
  }
  const unsigned = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode(claims);
  const bytes = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  );
  const result = await fetch(tokenUrl, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: unsigned + '.' + base64url(new Uint8Array(bytes)),
    }),
    signal: AbortSignal.timeout(6000),
  }).catch(() => {
    throw new ProviderError('service-auth');
  });
  if (!result.ok) throw new ProviderError('service-auth', result.status);
  const data = await result.json().catch(() => {
    throw new ProviderError('service-auth');
  });
  if (typeof data.access_token !== 'string' || !Number.isFinite(data.expires_in))
    throw new ProviderError('service-auth');
  const entry = {
    email: env.BOOKING_SERVICE_EMAIL,
    expiry: now + data.expires_in,
    value: data.access_token,
  };
  if (monitoring) cachedMonitoringToken = entry;
  else cachedToken = entry;
  return entry.value;
}
