// «Мои заявки» of the cabinet: the newest requests of the signed-in user with their status and
// unread replies (DA-FR-175). The full list and the chat stay on the requests page.
const SDK = 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
const ROWS = 4;
const labels = {
  ru: {
    flight: 'Совместный полёт',
    atc: 'Сессия ATC',
    new: 'Новая',
    review: 'Рассматривается',
    confirmed: 'Подтверждена',
    declined: 'Отклонена',
    completed: 'Завершена',
    cancelled: 'Отменена',
    reply: 'Новый ответ',
    open: 'Открыть',
    loading: 'Загружаем заявки…',
    empty: 'Пока нет заявок. Предложите совместный полёт или сессию с диспетчером.',
    down: 'Не удалось загрузить заявки. Обновите страницу.',
  },
  en: {
    flight: 'Joint flight',
    atc: 'ATC session',
    new: 'New',
    review: 'In review',
    confirmed: 'Confirmed',
    declined: 'Declined',
    completed: 'Completed',
    cancelled: 'Cancelled',
    reply: 'New reply',
    open: 'Open',
    loading: 'Loading requests…',
    empty: 'No requests yet. Propose a joint flight or an ATC session.',
    down: 'Could not load the requests. Refresh the page.',
  },
  it: {
    flight: 'Volo insieme',
    atc: 'Sessione ATC',
    new: 'Nuova',
    review: 'In esame',
    confirmed: 'Confermata',
    declined: 'Rifiutata',
    completed: 'Completata',
    cancelled: 'Annullata',
    reply: 'Nuova risposta',
    open: 'Apri',
    loading: 'Caricamento delle richieste…',
    empty: 'Ancora nessuna richiesta. Proponi un volo insieme o una sessione ATC.',
    down: 'Impossibile caricare le richieste. Aggiorna la pagina.',
  },
};
const tones = { confirmed: 'good', review: 'wait', declined: 'bad' };

// The same mark as on the requests page: the last message that the user has read.
function readMark(uid, id) {
  try {
    return localStorage.getItem(`dk-message-read-v1:${uid}:${id}`);
  } catch {
    return null;
  }
}

export function requestTime({ date, time, timezone }, language) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null;
  const shown =
    day && !Number.isNaN(day.getTime())
      ? new Intl.DateTimeFormat(language, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(day)
      : String(date ?? '');
  const zone = timezone === 'Zulu' ? 'UTC' : String(timezone ?? '').replaceAll('_', ' ');
  return `${shown}, ${time ?? ''}${zone ? ` (${zone})` : ''}`;
}

export const newestFirst = (items) =>
  [...items].sort(
    (a, b) => (b.createdAt?.seconds ?? Infinity) - (a.createdAt?.seconds ?? Infinity),
  );

function node(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function requestList(root, language) {
  const list = root.querySelector('[data-account-requests]');
  const status = root.querySelector('[data-requests-status]');
  const more = root.querySelector('[data-requests-more]');
  const replies = new Map(); // request id → { id, authorUid } of its last message
  let watchers = new Map();
  let stop = null;
  let uid = '';
  let items = [];
  let code = '';

  function draw() {
    const text = labels[language()];
    status.textContent = code ? text[code] : '';
    status.dataset.tone = code === 'down' ? 'error' : '';
    more.hidden = items.length <= ROWS;
    list.replaceChildren(
      ...items.slice(0, ROWS).map((request) => {
        const row = node('li');
        const title = `${text[request.type] ?? text.flight} · ${request.route}`;
        const line = node('div');
        line.append(node('strong', title), node('span', requestTime(request, language())));
        const last = replies.get(request.id);
        const chips = node('div', '', 'row-chips');
        if (last && last.authorUid !== uid && last.id !== readMark(uid, request.id)) {
          const reply = node('span', text.reply, 'chip');
          reply.dataset.tone = 'reply';
          chips.append(reply);
        }
        const chip = node('span', text[request.status] ?? request.status, 'chip');
        chip.dataset.tone = tones[request.status] ?? '';
        chips.append(chip);
        const open = node('a', text.open, 'button');
        open.href = `../requests.html?request=${encodeURIComponent(request.id)}`;
        open.setAttribute('aria-label', `${text.open}: ${title}`);
        row.append(line, chips, open);
        return row;
      }),
    );
  }

  function clear() {
    stop?.();
    stop = null;
    for (const end of watchers.values()) end();
    watchers = new Map();
    replies.clear();
    items = [];
    code = '';
  }

  function watchReplies(sdk, db, owner) {
    const shown = new Set(items.slice(0, ROWS).map(({ id }) => id));
    for (const [id, end] of watchers)
      if (!shown.has(id)) {
        end();
        watchers.delete(id);
      }
    for (const id of shown) {
      if (watchers.has(id)) continue;
      const messages = sdk.query(
        sdk.collection(db, 'flightRequests', id, 'messages'),
        sdk.orderBy('createdAt'),
        sdk.limitToLast(1),
      );
      const end = sdk.onSnapshot(
        messages,
        (snapshot) => {
          if (owner !== uid) return;
          const last = snapshot.docs.at(-1);
          if (last) replies.set(id, { id: last.id, authorUid: last.data().authorUid });
          else replies.delete(id);
          draw();
        },
        // Without the messages the request is still shown with its status.
        () => {},
      );
      watchers.set(id, end);
    }
  }

  function unavailable() {
    clear();
    code = 'down';
    draw();
  }

  async function show(user, app) {
    clear();
    uid = user?.uid ?? '';
    const owner = uid;
    code = owner ? 'loading' : '';
    draw();
    if (!owner) return;
    try {
      const sdk = await import(SDK);
      if (owner !== uid) return;
      const db = sdk.getFirestore(app);
      stop = sdk.onSnapshot(
        sdk.query(sdk.collection(db, 'flightRequests'), sdk.where('owner', '==', owner)),
        (snapshot) => {
          if (owner !== uid) return;
          items = newestFirst(snapshot.docs.map((item) => ({ ...item.data(), id: item.id })));
          code = items.length ? '' : 'empty';
          draw();
          watchReplies(sdk, db, owner);
        },
        () => {
          if (owner === uid) unavailable();
        },
      );
    } catch {
      if (owner === uid) unavailable();
    }
  }
  return { show, draw, unavailable };
}
