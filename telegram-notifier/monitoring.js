import packageInfo from '../package.json' with { type: 'json' };
import { accountFor, json, ORIGIN } from './browser-push.js';
import { emailReady } from './email.js';

const queues = { pwa: 'browser_delivery', telegram: 'telegram_delivery', email: 'email_delivery' };
const LIMIT = 101;
// The owner must use a verified Google identity, not merely a verified email on another provider.
// The ID token has already been checked by Identity Toolkit in accountFor.
function isGoogleOwner(request, account) {
  if (!account?.admin || !/^[A-Za-z0-9_-]{1,128}$/.test(account.uid)) return false;
  try {
    const [, encoded] = request.headers
      .get('Authorization')
      .replace(/^Bearer /, '')
      .split('.');
    const claims = JSON.parse(atob(encoded.replaceAll('-', '+').replaceAll('_', '/')));
    return claims.sub === account.uid && claims.firebase?.sign_in_provider === 'google.com';
  } catch {
    return false;
  }
}

export async function handleMonitoringHealth(request, env, fetcher = fetch) {
  if (new URL(request.url).pathname !== '/admin/monitoring/health') return null;
  if (request.headers.get('Origin') !== ORIGIN) return json({ error: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return json({});
  if (request.method !== 'GET') return json({ error: 'method' }, 405);
  let account;
  try {
    account = await accountFor(request, fetcher);
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
  if (!account) return json({ error: 'unauthenticated' }, 401);
  if (!isGoogleOwner(request, account)) return json({ error: 'forbidden' }, 403);
  const configured = {
    pwa: /^[A-Za-z0-9_-]{87}$/.test(env.FCM_VAPID_PUBLIC_KEY || '') && !!env.GOOGLE_SERVICE_ACCOUNT,
    telegram: !!env.TELEGRAM_BOT_TOKEN?.trim(),
    email: emailReady(env),
  };
  const channels = Object.fromEntries(
    await Promise.all(
      Object.entries(queues).map(async ([name, table]) => {
        let count = null;
        try {
          // Fixed literal tables only. Limit before count; no schema initialization or delivery.
          const result = await env.DB.prepare(
            `SELECT count(*) AS queued FROM (SELECT id FROM ${table} LIMIT ${LIMIT})`,
          ).first();
          if (Number.isSafeInteger(result?.queued) && result.queued >= 0 && result.queued <= LIMIT)
            count = result.queued;
        } catch {
          /* Missing D1 binding/table/permission is not an empty queue. */
        }
        return [
          name,
          {
            configured: configured[name],
            pending: count === null ? null : Math.min(count, 100),
            more: count === LIMIT,
          },
        ];
      }),
    ),
  );
  return json({
    service: 'denis-aviation-notifier',
    version: packageInfo.version,
    checkedAt: Date.now(),
    channels,
  });
}
