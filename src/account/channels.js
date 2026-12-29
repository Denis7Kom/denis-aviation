import { NOTIFIER, notifier } from './notifier.js';

// The switches of «Настройки» for push on this device, email (DA-FR-147) and new flights (DA-FR-229).
const labels = {
  ru: {
    checking: 'Проверяем…',
    blocked: 'Уведомления запрещены в настройках браузера. Разрешите их для этого сайта.',
    unsupported: 'Этот браузер не поддерживает push-уведомления.',
    soon: 'Почта подключается, скоро её можно будет включить.',
    down: 'Сервис уведомлений недоступен. Попробуйте позже.',
    sent: 'Отправлено. Если через минуту ничего нет, проверьте уведомления в настройках устройства, закройте все окна сайта и откройте его снова.',
  },
  en: {
    checking: 'Checking…',
    blocked: 'Notifications are blocked in the browser settings. Allow them for this site.',
    unsupported: 'This browser does not support push notifications.',
    soon: 'Email is being set up and will be available soon.',
    down: 'The notification service is unavailable. Try again later.',
    sent: 'Sent. If nothing comes within a minute, check notifications in the device settings, close all windows of the site and open it again.',
  },
  it: {
    checking: 'Verifica…',
    blocked:
      'Le notifiche sono bloccate nelle impostazioni del browser. Consentile per questo sito.',
    unsupported: 'Questo browser non supporta le notifiche push.',
    soon: 'L’email è in preparazione e sarà presto disponibile.',
    down: 'Il servizio di notifica non è disponibile. Riprova più tardi.',
    sent: 'Inviata. Se entro un minuto non arriva nulla, controlla le notifiche nelle impostazioni del dispositivo, chiudi tutte le finestre del sito e riaprilo.',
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
  async read({ user, app, language }) {
    if (!pushSupported()) return { problem: 'unsupported' };
    if (Notification.permission === 'denied') return { problem: 'blocked' };
    if (Notification.permission !== 'granted' || !optedIn(user)) return { on: false };
    // The browser may have changed the token and the service drops dead ones: the device is
    // registered again, so that the switch is on only when messages can come (#48).
    try {
      const { token } = await deviceToken(app);
      await notifier(user, '/push/device', { token, language });
      return { on: true };
    } catch {
      return { on: true, problem: 'down' };
    }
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
  // A real notice to this device, so that the passenger sees that messages come (DA-FR-343).
  async test({ user, app, language }) {
    const { token } = await deviceToken(app);
    await notifier(user, '/push/device', { token, language });
    await notifier(user, '/push/test', { token, language });
    return { on: true, said: 'sent' };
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

// Not a channel but a topic: what the channels above may also bring (DA-FR-229).
const sale = {
  read: async ({ user }) => ({
    on: (await notifier(user, '/topic/sale', { action: 'status' })).enabled,
  }),
  turn: async ({ user }, on) => ({
    on: (await notifier(user, '/topic/sale', { action: on ? 'on' : 'off' })).enabled,
  }),
};

// Connects one row: the switch and a line for a problem or the address.
function row(node, channel, session) {
  const state = node.querySelector('[data-channel-state]');
  const button = node.querySelector('button');
  const test = node.querySelector('[data-channel-test]');
  let current = null;
  let turn = 0;

  function draw() {
    const { on = false, note = '', problem, said } = current ?? { problem: 'checking' };
    state.dataset.tone = problem && problem !== 'checking' ? 'error' : '';
    state.textContent = problem || said ? labels[session.language()][problem || said] : note;
    button.setAttribute('aria-checked', String(on));
    // After a failed request the passenger may try again.
    button.disabled = Boolean(problem) && problem !== 'down';
    if (test) {
      test.hidden = !on;
      test.disabled = false;
    }
  }

  async function ask(work) {
    const id = ++turn;
    const on = current?.on;
    button.disabled = true;
    if (test) test.disabled = true;
    const result = await work().catch(() => ({ on, problem: 'down' }));
    if (id !== turn) return;
    current = result;
    draw();
  }

  button.addEventListener('click', () => ask(() => channel.turn(session.context(), !current?.on)));
  test?.addEventListener('click', () => ask(() => channel.test(session.context())));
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
    row(root.querySelector('[data-channel="sale"]'), sale, session),
  ];
  return {
    draw: () => rows.forEach((item) => item.draw()),
    refresh: () => rows.forEach((item) => item.refresh()),
  };
}
