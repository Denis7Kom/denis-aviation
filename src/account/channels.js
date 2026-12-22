import { NOTIFIER, notifier } from './notifier.js';

// The switches of «Профиль и уведомления» for push on this device and email (DA-FR-147).
const labels = {
  ru: {
    on: 'Включено',
    off: 'Выключено',
    turnOn: 'Включить',
    turnOff: 'Выключить',
    checking: 'Проверяем…',
    blocked: 'Уведомления запрещены в настройках браузера. Разрешите их для этого сайта.',
    unsupported: 'Этот браузер не поддерживает push-уведомления.',
    soon: 'Почта подключается, скоро её можно будет включить.',
    down: 'Сервис уведомлений недоступен. Попробуйте позже.',
  },
  en: {
    on: 'On',
    off: 'Off',
    turnOn: 'Turn on',
    turnOff: 'Turn off',
    checking: 'Checking…',
    blocked: 'Notifications are blocked in the browser settings. Allow them for this site.',
    unsupported: 'This browser does not support push notifications.',
    soon: 'Email is being set up and will be available soon.',
    down: 'The notification service is unavailable. Try again later.',
  },
  it: {
    on: 'Attivo',
    off: 'Disattivato',
    turnOn: 'Attiva',
    turnOff: 'Disattiva',
    checking: 'Verifica…',
    blocked:
      'Le notifiche sono bloccate nelle impostazioni del browser. Consentile per questo sito.',
    unsupported: 'Questo browser non supporta le notifiche push.',
    soon: 'L’email è in preparazione e sarà presto disponibile.',
    down: 'Il servizio di notifica non è disponibile. Riprova più tardi.',
  },
};
const SDK = 'https://www.gstatic.com/firebasejs/12.6.0/firebase-messaging.js';
// The same key as on the requests page, so both pages agree about this device.
const optInKey = (user) => 'request-push-opt-in:' + user.uid;

function optedIn(user) {
  try {
    return localStorage.getItem(optInKey(user)) === '1';
  } catch {
    return false;
  }
}

function remember(user, on) {
  try {
    if (on) localStorage.setItem(optInKey(user), '1');
    else localStorage.removeItem(optInKey(user));
  } catch {
    // The switch still works for this visit.
  }
}

async function deviceToken(app) {
  const response = await fetch(NOTIFIER + '/push/config', { signal: AbortSignal.timeout(8000) });
  const { vapidKey } = await response.json();
  if (!response.ok || !vapidKey) throw new Error('push');
  const sdk = await import(SDK);
  const messaging = sdk.getMessaging(app);
  const worker = new URL(document.body.dataset.siteRoot + 'sw.js', location.href);
  const serviceWorkerRegistration = await navigator.serviceWorker.register(worker);
  await navigator.serviceWorker.ready;
  const token = await sdk.getToken(messaging, { vapidKey, serviceWorkerRegistration });
  if (!token) throw new Error('push');
  return { token, forget: () => sdk.deleteToken(messaging) };
}

const pushSupported = () =>
  'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;

const push = {
  async read({ user }) {
    if (!pushSupported()) return { problem: 'unsupported' };
    if (Notification.permission === 'denied') return { problem: 'blocked' };
    return { on: Notification.permission === 'granted' && optedIn(user) };
  },
  async turn({ user, app, language }, on) {
    if (on) {
      // The browser shows its question only as an answer to the click.
      const permission =
        Notification.permission === 'default'
          ? await Notification.requestPermission()
          : Notification.permission;
      if (permission === 'denied') return { problem: 'blocked' };
      if (permission !== 'granted') return { on: false };
    }
    const { token, forget } = await deviceToken(app);
    await notifier(user, '/push/device', on ? { token, language } : { token, remove: true });
    remember(user, on);
    if (!on) await forget().catch(() => {});
    return { on };
  },
};

const emailState = ({ available, enabled, email }) =>
  available || enabled ? { on: enabled, note: email } : { problem: 'soon' };
const email = {
  read: async ({ user }) =>
    emailState(await notifier(user, '/email/channel', { action: 'status' })),
  turn: async ({ user, language }, on) =>
    emailState(await notifier(user, '/email/channel', { action: on ? 'on' : 'off', language })),
};

// Connects one row: a state line and one button. Returns the function that redraws it.
function row(node, channel, session) {
  const state = node.querySelector('[data-channel-state]');
  const button = node.querySelector('button');
  let current = null;
  let turn = 0;

  function draw() {
    const text = labels[session.language()];
    const { on, note, problem } = current ?? { problem: 'checking' };
    state.dataset.tone = problem && problem !== 'checking' ? 'error' : '';
    state.textContent = problem
      ? text[problem]
      : [on ? text.on : text.off, note].filter(Boolean).join(' · ');
    button.textContent = on ? text.turnOff : text.turnOn;
    button.hidden = Boolean(problem);
  }

  async function ask(work) {
    const id = ++turn;
    button.disabled = true;
    const result = await work().catch(() => ({ problem: 'down' }));
    if (id !== turn) return;
    current = result;
    button.disabled = false;
    draw();
  }

  button.addEventListener('click', () => ask(() => channel.turn(session.context(), !current?.on)));
  return {
    draw,
    refresh() {
      current = null;
      draw();
      return ask(() => channel.read(session.context()));
    },
  };
}

// `session.context()` gives the signed-in user, the Firebase app and the page language.
export function notificationChannels(root, session) {
  const rows = [
    row(root.querySelector('[data-channel="push"]'), push, session),
    row(root.querySelector('[data-channel="email"]'), email, session),
  ];
  return {
    draw: () => rows.forEach((item) => item.draw()),
    refresh: () => rows.forEach((item) => item.refresh()),
  };
}
