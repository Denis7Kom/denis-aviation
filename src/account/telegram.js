import { notifier } from './notifier.js';

// The row «Telegram» of «Настройки» (DA-FR-135, DA-FR-364): the switch gives a link to the bot,
// and the page shows the connection as soon as the service knows it.
const labels = {
  ru: {
    wait: 'Нажмите «Открыть Telegram», затем Start в чате с ботом. Ссылка действует 15 минут.',
    slow: 'Нет связи с сервисом. Проверяем снова, страницу можно не обновлять.',
    done: 'Готово, Telegram подключён.',
    expired: 'Ссылка больше не действует. Включите Telegram ещё раз.',
    down: 'Сервис уведомлений недоступен. Попробуйте позже.',
  },
  en: {
    wait: 'Press “Open Telegram”, then Start in the chat with the bot. The link works for 15 minutes.',
    slow: 'No connection to the service. Checking again, there is no need to reload the page.',
    done: 'Done, Telegram is connected.',
    expired: 'The link no longer works. Turn Telegram on again.',
    down: 'The notification service is unavailable. Try again later.',
  },
  it: {
    wait: 'Premi «Apri Telegram», poi Start nella chat con il bot. Il link vale 15 minuti.',
    slow: 'Nessuna connessione al servizio. Riproviamo, non serve ricaricare la pagina.',
    done: 'Fatto, Telegram è collegato.',
    expired: 'Il link non è più valido. Attiva di nuovo Telegram.',
    down: 'Il servizio di notifica non è disponibile. Riprova più tardi.',
  },
};
const POLL_MS = 3000;

export function telegramChannel(node, session) {
  const line = node.querySelector('[data-channel-state]');
  const hint = node.querySelector('[data-channel-hint]');
  const button = node.querySelector('button');
  const open = node.querySelector('[data-telegram-open]');
  let linked = false;
  let label = '';
  let expiresAt = 0; // a link is open while this is set
  let timer = 0;
  let turn = 0;
  let owner = null;

  function draw() {
    line.textContent = label && labels[session.language()][label];
    line.dataset.tone = ['down', 'expired'].includes(label) ? 'error' : '';
    button.setAttribute('aria-checked', String(linked));
    open.hidden = !expiresAt;
    // How to connect is for those who are not connected yet.
    hint.hidden = linked;
  }
  function show(next) {
    label = next;
    draw();
  }
  const ask = (action) =>
    notifier(session.user(), '/telegram/link', { action, language: session.language() });
  function stopWaiting() {
    clearTimeout(timer);
    expiresAt = 0;
  }

  async function refresh() {
    clearTimeout(timer);
    const id = ++turn;
    const uid = session.user()?.uid;
    if (!uid) return stopWaiting();
    // Another account on this page has its own link.
    if (owner !== uid) stopWaiting();
    owner = uid;
    const waiting = Boolean(expiresAt);
    try {
      const answer = await ask('status');
      if (id !== turn) return;
      linked = answer.linked;
      if (linked) stopWaiting();
      // The last answer decides: Start may have been pressed in the last second.
      const late = waiting && !linked && Date.now() > expiresAt;
      if (late) stopWaiting();
      show(linked ? 'done' : late ? 'expired' : waiting ? 'wait' : '');
    } catch {
      if (id !== turn) return;
      // A lost answer does not end the waiting.
      show(waiting ? 'slow' : 'down');
    }
    if (expiresAt) timer = setTimeout(refresh, POLL_MS);
  }

  button.addEventListener('click', async () => {
    const id = ++turn;
    clearTimeout(timer);
    owner = session.user()?.uid;
    // A second press before Start takes the wish back.
    if (expiresAt) {
      stopWaiting();
      show('');
      return;
    }
    button.disabled = true;
    try {
      if (linked) {
        await ask('unlink');
        if (id !== turn) return;
        linked = false;
        show('');
      } else {
        const answer = await ask('code');
        if (id !== turn) return;
        open.href = answer.url;
        // The clock of the device may be wrong, so only the length counts.
        expiresAt = Date.now() + 15 * 60 * 1000;
        show('wait');
        timer = setTimeout(refresh, POLL_MS);
      }
    } catch {
      if (id === turn) show('down');
    } finally {
      button.disabled = false;
    }
  });
  // Back from Telegram: the phone has held the timer of the page.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && expiresAt && session.user()) refresh();
  });
  return { draw, refresh };
}
