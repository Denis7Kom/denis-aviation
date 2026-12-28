// Airports for the next flight from where2fly (https://where2fly.today/api), DA-FR-213, 215.
const SEARCH = 'https://where2fly.today/api/search';
const TIMEOUT_MS = 12_000;

export class Where2flyError extends Error {}

const failure = (status) =>
  status === 401 || status === 403 ? 'key' : status === 429 ? 'busy' : 'down';

export async function searchAirports(question, key) {
  if (!key) throw new Where2flyError('noKey');
  let response;
  let answer;
  try {
    response = await fetch(SEARCH, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        authorization: 'Bearer ' + key,
        'content-type': 'application/json',
      },
      body: JSON.stringify(question),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) answer = await response.json();
  } catch {
    throw new Where2flyError('down');
  }
  // 404 is an airport or a combination that where2fly does not have.
  if (response.status === 404) return [];
  if (!response.ok) throw new Where2flyError(failure(response.status));
  const { arrivals } = answer?.data ?? {};
  if (!Array.isArray(arrivals)) throw new Where2flyError('down');
  return arrivals;
}
