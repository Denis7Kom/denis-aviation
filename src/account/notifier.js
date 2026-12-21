// Address of the notification service and one signed request to it.
export const NOTIFIER = 'https://denis-aviation.deniska7best.workers.dev';

export async function notifier(user, path, data) {
  const response = await fetch(NOTIFIER + path, {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + (await user.getIdToken()),
      'content-type': 'application/json',
    },
    body: JSON.stringify(data),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('notifier');
  return response.json();
}
