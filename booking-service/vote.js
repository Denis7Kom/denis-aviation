import coordinates from './airport-coordinates.json' with { type: 'json' };
import { ScheduleError } from './schedule.js';

// «Куда летим дальше?»: one vote for the next destination (DA-FR-220, 221). The public document
// has numbers only; the choice of a passenger is with the data of the account.
export const VOTE_PATH = 'destinationVote/current';
const DAY = 24 * 3600_000;
const AHEAD = 90;
const SHOWN_AFTER = 14 * DAY;
const choicePath = (uid) => `reservationUsers/${uid}/votes/current`;

const refuse = (code) => {
  throw new ScheduleError(code);
};
const known = (airport) => Object.hasOwn(coordinates.airports, airport);

function airportsOf(value) {
  const text = typeof value === 'string' ? value.toUpperCase() : '';
  const airports = text.split(/[\s,;]+/).filter(Boolean);
  if (airports.length < 2 || airports.length > 6) refuse('voteCount');
  if (!airports.every(known)) refuse('airport');
  if (new Set(airports).size !== airports.length) refuse('voteTwice');
  return airports;
}

// The last day belongs to the vote.
function endOf(value, now) {
  const start = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value + 'T00:00:00.000Z') : NaN;
  if (!Number.isFinite(start) || new Date(start).toISOString().slice(0, 10) !== value)
    refuse('voteDay');
  const today = Math.floor(now / DAY) * DAY;
  if (start < today || start > today + AHEAD * DAY) refuse('voteDay');
  return start + DAY - 60_000;
}

const view = ({ id, options, endsAt }, now) => ({ id, options, endsAt, closed: endsAt <= now });

// For everybody: the vote, or its result for two weeks after the end.
export async function publicVote(store, now) {
  const vote = await store.get(VOTE_PATH);
  return { vote: vote && vote.endsAt > now - SHOWN_AFTER ? view(vote, now) : null };
}

export async function ownerVote(store, now) {
  const vote = await store.get(VOTE_PATH);
  return { vote: vote ? view(vote, now) : null };
}

export async function manageVote(store, owner, input, now, allocateId = () => crypto.randomUUID()) {
  const { action } = input ?? {};
  if (!['open', 'end', 'remove'].includes(action)) refuse('invalid');
  const opened =
    action === 'open'
      ? {
          id: allocateId(),
          options: airportsOf(input.airports).map((airport) => ({ airport, votes: 0 })),
          endsAt: endOf(input.day, now),
          createdAt: now,
        }
      : null;
  return store.transaction(async (tx) => {
    const [current] = await tx.get(VOTE_PATH);
    // A page that was opened earlier does not end or replace another vote.
    if ((current?.id ?? '') !== (input.id ?? '')) refuse('voteGone');
    if (!opened && !current) refuse('voteGone');
    if (opened && current && current.endsAt > now) refuse('voteOpen');
    if (action === 'end' && current.endsAt <= now) refuse('voteEnded');
    const vote = opened ?? (action === 'end' ? { ...current, endsAt: now } : null);
    const write = !vote
      ? tx.delete(VOTE_PATH)
      : current
        ? tx.update(VOTE_PATH, vote)
        : tx.create(VOTE_PATH, vote);
    const target = vote?.id ?? current.id;
    return {
      result: { vote: vote && view(vote, now) },
      writes: [
        write,
        tx.create('adminLog/' + crypto.randomUUID(), {
          ...{ action: 'vote-' + action, target, by: owner, at: now },
        }),
      ],
    };
  });
}

export async function ownChoice(store, uid) {
  const choice = await store.get(choicePath(uid));
  return { id: choice?.id ?? '', airport: choice?.airport ?? '' };
}

// One vote of one account; another choice moves it.
export async function castVote(store, uid, input, now) {
  const { id, airport } = input ?? {};
  return store.transaction(async (tx) => {
    const [vote, former, account] = await tx.get(
      VOTE_PATH,
      choicePath(uid),
      'reservationUsers/' + uid,
    );
    if (account?.removing) throw new Error('removing');
    if (!vote || vote.id !== id) refuse('voteGone');
    if (vote.endsAt <= now) refuse('voteEnded');
    if (!vote.options.some((option) => option.airport === airport)) refuse('invalid');
    const last = former?.id === id ? former.airport : '';
    if (last === airport) return { result: { vote: view(vote, now), airport }, writes: [] };
    const change = { [airport]: 1, ...(last ? { [last]: -1 } : {}) };
    const options = vote.options.map((option) => ({
      ...option,
      votes: option.votes + (change[option.airport] ?? 0),
    }));
    const choice = { id, airport, at: now };
    return {
      result: { vote: view({ ...vote, options }, now), airport },
      writes: [
        tx.update(VOTE_PATH, { ...vote, options }),
        former ? tx.update(choicePath(uid), choice) : tx.create(choicePath(uid), choice),
      ],
    };
  });
}
