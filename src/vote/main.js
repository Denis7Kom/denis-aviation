import { voteRows, voteState, voteWords } from '../data/vote-words.js';
import { serviceAddress } from '../live-flight/sources.js';
import { acceptPolicy, connectAccount, request } from './account.js';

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

const locale = () =>
  Object.hasOwn(copy, document.documentElement.lang) ? document.documentElement.lang : 'ru';

function element(tag, className, content) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
}

function optionRow({ airport, place, percent, votes, winner }) {
  const labels = copy[locale()];
  const row = element('li', 'vote-option', '');
  const own = airport === mine;
  const share = element('span', 'vote-share', `${percent} %`);
  const bar = element('span', 'vote-bar', '');
  bar.style.setProperty('--share', percent + '%');
  row.append(element('strong', '', place), share, bar);
  row.append(element('small', '', voteWords[locale()].votes(votes)));
  if (winner) {
    row.dataset.winner = '';
    row.append(element('span', 'vote-mark', voteWords[locale()].winner));
  } else if (vote.closed && own) row.append(element('span', 'vote-mark', labels.chosen));
  if (vote.closed) return row;
  const button = element('button', 'button', own ? labels.chosen : labels.choose);
  button.type = 'button';
  button.dataset.airport = airport;
  button.setAttribute('aria-pressed', String(own));
  button.setAttribute('aria-label', `${button.textContent}: ${place}`);
  // The sign-in window opens only from a press, so its code must be there already.
  button.disabled = busy || !signIn;
  row.append(button);
  return row;
}

function render() {
  root.hidden = !vote;
  if (!vote) return;
  const focused = root.contains(document.activeElement) && document.activeElement.dataset.airport;
  lead.hidden = vote.closed;
  hint.hidden = vote.closed || Boolean(user);
  list.replaceChildren(...voteRows(vote, locale()).map(optionRow));
  state.textContent = voteState(vote, locale());
  const words = message ? copy[locale()][message] : '';
  if (status.textContent !== words) status.textContent = words;
  status.dataset.tone = ['', 'saved'].includes(message) ? '' : 'error';
  if (focused) list.querySelector(`[data-airport="${focused}"]`)?.focus();
}

async function readMine() {
  const choice = user ? await request(base, '/vote/mine', user).catch(() => null) : null;
  mine = choice?.id === vote?.id ? choice.airport : '';
}

async function load() {
  if (!near || busy || document.hidden) return;
  // The page below takes its place after an answer, with a vote or without it (DA-FR-301).
  if (await refresh()) root.closest('section').removeAttribute('data-await-vote');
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
  busy = true;
  message = '';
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
    message = Object.hasOwn(copy.ru, error.message) ? error.message : 'failed';
  }
  busy = false;
  if (['voteEnded', 'voteGone'].includes(message)) await load();
  render();
  list.querySelector(`[data-airport="${airport}"]`)?.focus();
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
