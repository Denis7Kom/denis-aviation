import { voteRows, voteState, voteWords } from '../data/vote-words.js';
import { language, note } from './copy.js';

const text = {
  ru: { plan: 'Запланировать', end: 'Завершить голосование', remove: 'Удалить', sure: 'Точно?' },
  en: { plan: 'Plan it', end: 'End the vote', remove: 'Delete', sure: 'Are you sure?' },
  it: { plan: 'Pianifica', end: 'Chiudi la votazione', remove: 'Elimina', sure: 'Confermi?' },
};
const errors = {
  ...{ voteCount: 'voteCount', voteTwice: 'voteCount', airport: 'scheduleAirport' },
  ...{ voteDay: 'voteDay', voteGone: 'voteGone', voteOpen: 'voteGone', voteEnded: 'voteGone' },
};

const element = (tag, className, content) => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
};

// «Голосование»: the owner asks the passengers where to fly (DA-FR-220).
export function createVote(card, { read, send, plan }) {
  const find = (name) => card.querySelector('[data-vote-' + name + ']');
  const [form, list, state, buttons, status] = ['form', 'list', 'state', 'buttons', 'status'].map(
    find,
  );
  let vote = null;

  async function run(input) {
    card.inert = true;
    note(status, 'loading');
    let code = 'saved';
    try {
      ({ vote } = await send({ ...input, ...(vote ? { id: vote.id } : {}) }));
      form.reset();
    } catch (error) {
      code = errors[error.message] ?? 'saveFailed';
    }
    card.inert = false;
    render();
    note(status, code);
    const target = form.hidden ? buttons.querySelector('button') : form.elements.airports;
    target.focus();
  }

  function sureButton(action) {
    const labels = text[language()];
    const node = element('button', 'button', labels[action]);
    node.type = 'button';
    node.addEventListener('click', () => {
      // The second press confirms what cannot be taken back.
      if (node.dataset.sure) return run({ action });
      node.dataset.sure = 'true';
      node.textContent = labels.sure;
      node.setAttribute('aria-label', `${labels[action]}. ${labels.sure}`);
      node.addEventListener('blur', render, { once: true });
    });
    return node;
  }

  function render() {
    form.hidden = Boolean(vote && !vote.closed);
    state.textContent = vote ? voteState(vote, language()) : '';
    const actions = vote ? [...(vote.closed ? [] : ['end']), 'remove'] : [];
    buttons.replaceChildren(...actions.map(sureButton));
    const rows = vote ? voteRows(vote, language()) : [];
    list.replaceChildren(
      ...rows
        .toSorted((a, b) => b.votes - a.votes)
        .map(({ airport, place, percent, votes, winner }) => {
          const row = element('li', 'plan', '');
          const labels = text[language()];
          const button = element('button', 'button', labels.plan);
          button.type = 'button';
          button.setAttribute('aria-label', `${labels.plan}: ${place}`);
          button.addEventListener('click', () => plan({ arrival: airport }));
          const box = element('div', 'admin-buttons', '');
          box.append(button);
          row.append(
            element('span', 'plan-time', voteWords[language()].votes(votes)),
            element('span', 'plan-state', winner ? voteWords[language()].winner : `${percent} %`),
            element('strong', 'plan-route', place),
            box,
          );
          return row;
        }),
    );
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    run({ action: 'open', ...Object.fromEntries(new FormData(form)) });
  });

  return {
    render,
    wait() {
      vote = null;
      note(status, 'loading');
      render();
    },
    async load(current) {
      let code = '';
      const answer = await read().catch(() => null);
      if (!current()) return;
      if (answer) ({ vote } = answer);
      else code = 'partDown';
      render();
      note(status, code);
    },
  };
}
