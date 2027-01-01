import { voteRows, voteState, voteWords } from '../data/vote-words.js';
import { serviceAddress } from '../live-flight/sources.js';
import { acceptPolicy, connectAccount, request } from './account.js';
import { withChoice } from './choice.js';
import { createRows } from './rows.js';

// «Куда летим дальше?»: the passengers choose the next destination (DA-UC-62).
const REFRESH = 60_000;
const copy = {
  ru: {
    choose: 'Проголосовать',
    chosen: 'Ваш голос',
    saved: 'Ваш голос учтён. До окончания голосования его можно изменить.',
    auth: 'Вход не выполнен, поэтому голос не учтён. Попробуйте ещё раз.',
    voteEnded: 'Голосование уже завершено, голос не учтён.',
    voteGone: 'Это голосование уже закрыто. Показано текущее.',
    failed: 'Не удалось учесть голос. Попробуйте ещё раз.',
  },
  en: {
    choose: 'Vote',
    chosen: 'Your vote',
    saved: 'Your vote is counted. You can change it until voting ends.',
    auth: 'You are not signed in, so the vote is not counted. Try again.',
    voteEnded: 'Voting has already ended, the vote is not counted.',
    voteGone: 'This vote is already closed. The current one is shown.',
    failed: 'Could not count the vote. Try again.',
  },
  it: {
    choose: 'Vota',
    chosen: 'Il tuo voto',
    saved: 'Il tuo voto è registrato. Puoi cambiarlo fino alla fine della votazione.',
    auth: 'Accesso non effettuato: il voto non è registrato. Riprova.',
    voteEnded: 'La votazione è già terminata, il voto non è registrato.',
    voteGone: 'Questa votazione è già chiusa. Viene mostrata quella attuale.',
    failed: 'Impossibile registrare il voto. Riprova.',
  },
};
const root = document.querySelector('[data-vote]');
const [lead, list, state, hint, status] = ['lead', 'list', 'state', 'hint', 'status'].map((name) =>
  root.querySelector('[data-vote-' + name + ']'),
);
let base = null;
let vote = null;
let user = null;
let signIn = null;
let mine = '';
let message = '';
let near = false;
let busy = false;
let sending = '';
const showRows = createRows(list);

const locale = () =>
  Object.hasOwn(copy, document.documentElement.lang) ? document.documentElement.lang : 'ru';

function card({ airport, place, percent, votes, winner }) {
  const labels = copy[locale()];
  const own = airport === mine;
  const words = voteWords[locale()];
  return {
    airport,
    name: place,
    percent,
    votes: words.votes(votes),
    note: winner ? words.winner : vote.closed && own ? labels.chosen : '',
    winner,
    own,
    sending: airport === sending,
    action: vote.closed ? '' : own ? labels.chosen : labels.choose,
    // The sign-in window opens only from a press, so its code must be there already.
    ready: Boolean(signIn),
  };
}

function render() {
  root.hidden = !vote;
  if (!vote) return;
  lead.hidden = vote.closed;
  hint.hidden = vote.closed || Boolean(user);
  showRows(voteRows(vote, locale()).map(card));
  state.textContent = voteState(vote, locale());
  const words = message ? copy[locale()][message] : '';
  if (status.textContent !== words) status.textContent = words;
  status.dataset.tone = ['', 'saved'].includes(message) ? '' : 'error';
}

async function readMine() {
  const choice = user ? await request(base, '/vote/mine', user).catch(() => null) : null;
  mine = choice?.id === vote?.id ? choice.airport : '';
}

async function load() {
  if (!near || busy || document.hidden) return;
  // A settled request frees the initial layout reservation even when the network fails.
  // CSS keeps a ready vote hidden until the schedule has settled as well (DA-FR-301).
  await refresh();
  root.closest('section').removeAttribute('data-await-vote');
}

async function refresh() {
  base ??= await serviceAddress(AbortSignal.timeout(15_000)).catch(() => null);
  if (!base) return false;
  const answer = await request(base, '/vote').catch(() => null);
  if (!answer || busy) return false;
  const other = answer.vote?.id !== vote?.id;
  vote = answer.vote;
  if (other) await readMine();
  render();
  if (vote && !vote.closed && !signIn)
    connectAccount(async (account) => {
      user = account;
      await readMine();
      render();
    })
      .then((open) => {
        signIn = open;
        render();
      })
      .catch(() => {});
  return true;
}

async function choose(airport) {
  const before = user && { vote, mine };
  busy = true;
  sending = airport;
  message = '';
  // A signed-in passenger sees the vote move at once; the sentence comes with the answer, and a
  // refusal moves everything back.
  if (before) {
    vote = withChoice(vote, mine, airport);
    mine = airport;
  }
  render();
  try {
    if (!user) {
      user = await signIn().catch(() => null);
      if (!user) throw new Error('auth');
      await acceptPolicy(base, user);
    }
    const result = await request(base, '/vote', user, { id: vote.id, airport });
    vote = result.vote;
    mine = result.airport;
    message = 'saved';
  } catch (error) {
    if (before) ({ vote, mine } = before);
    message = Object.hasOwn(copy.ru, error.message) ? error.message : 'failed';
  }
  busy = false;
  sending = '';
  if (['voteEnded', 'voteGone'].includes(message)) await load();
  render();
}

list.addEventListener('click', (event) => {
  const { airport } = event.target.closest('button')?.dataset ?? {};
  if (airport && !busy && airport !== mine) choose(airport);
});
document.addEventListener('aviation:language', render);
document.addEventListener('visibilitychange', load);
setInterval(load, REFRESH);
// The part is hidden without a vote, so the schedule above it tells when it is near.
new IntersectionObserver(
  (entries, observer) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    near = true;
    load();
  },
  { rootMargin: '600px' },
).observe(root.closest('section'));
