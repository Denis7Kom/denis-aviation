import { dailyRewards, dailySectors, dailyRotation } from '../data/skyclub-daily-spin.js';
import { still } from '../booking/ticket-motion.js';

const copy = {
  ru: {
    title: 'Ежедневная награда',
    description: 'Доступно попыток: 1',
    countdown: (h, m) => ['Приходите через ', `${h} ч ${m} мин`, '!'],
    open: 'Открыть',
    spin: 'Крутить колесо',
    wait: 'Получаем награду…',
    tomorrow: 'Следующий спин завтра',
    retry: 'Повторить запрос',
    expired: 'Наступил новый день',
    prize: 'Ваша награда',
    rewards: 'Возможные награды',
    jackpot: 'Джекпот',
    close: 'Закрыть',
    footer: 'SkyMiles автоматически начисляются на баланс.',
    error: 'Не удалось получить результат. Повторите запрос.',
  },
  en: {
    title: 'Daily reward',
    description: 'Attempts available: 1',
    countdown: (h, m) => ['Come back in ', `${h} h ${m} min`, '!'],
    open: 'Open',
    spin: 'Spin the wheel',
    wait: 'Getting your reward…',
    tomorrow: 'Next spin tomorrow',
    retry: 'Retry request',
    expired: 'A new day has started',
    prize: 'Your reward',
    rewards: 'Possible rewards',
    jackpot: 'Jackpot',
    close: 'Close',
    footer: 'SkyMiles are automatically credited to your balance.',
    error: 'Could not get your result. Retry the request.',
  },
  it: {
    title: 'Premio giornaliero',
    description: 'Tentativi disponibili: 1',
    countdown: (h, m) => ['Torna tra ', `${h} h ${m} min`, '!'],
    open: 'Apri',
    spin: 'Gira la ruota',
    wait: 'Premio in arrivo…',
    tomorrow: 'Prossimo giro domani',
    retry: 'Riprova',
    expired: 'È iniziato un nuovo giorno',
    prize: 'Il tuo premio',
    rewards: 'Premi possibili',
    jackpot: 'Jackpot',
    close: 'Chiudi',
    footer: 'Le SkyMiles vengono accreditate automaticamente sul saldo.',
    error: 'Impossibile ottenere il risultato. Riprova.',
  },
};
const make = (tag, className = '', text = '') => {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
};
export function bindDailySpin(section, { language, claim, changed }) {
  if (!section) return { render() {}, reset() {}, busy: () => false };
  const open = section.querySelector('[data-spin-open]');
  const dialog = section.querySelector('dialog');
  const wheel = dialog.querySelector('[data-spin-wheel]');
  const button = dialog.querySelector('[data-spin-action]');
  const status = dialog.querySelector('[data-spin-status]');
  const cards = dialog.querySelector('[data-spin-rewards]');
  const close = dialog.querySelector('[data-spin-close]');
  const rotor = wheel.querySelector('.daily-rotor');
  const labels = dailySectors.map(({ sm, start, end, color }) => {
    const mid = ((start + end) / 400) * 2 * Math.PI;
    const label = make('span', 'daily-sector-label', end - start >= 7 ? String(sm) : '');
    label.style.left = `${50 + Math.sin(mid) * 42}%`;
    label.style.top = `${50 - Math.cos(mid) * 42}%`;
    label.style.transform = `translate(-50%, -50%) rotate(${mid}rad)`;
    rotor.append(label);
    return `rgb(var(--${color})) ${start / 2}% ${end / 2}%`;
  });
  rotor.style.background = `conic-gradient(${labels.join(', ')})`;
  for (const { sm, color } of dailyRewards) {
    const card = make('div', 'daily-reward-card');
    card.dataset.sm = String(sm);
    card.style.setProperty('--reward', `rgb(var(--${color}))`);
    card.append(make('strong', '', String(sm)), make('span', '', 'SM'));
    cards.append(card);
  }
  let state,
    timer,
    received = 0,
    attempt,
    active = false,
    epoch = 0,
    rotation = 0,
    animation,
    message = '';
  let displayed = null;
  const words = () => copy[language()] ?? copy.ru;
  function showResult(result) {
    displayed = result;
    for (const card of cards.children)
      card.classList.toggle('winner', Number(card.dataset.sm) === result?.sm);
    status.classList.toggle('won', Boolean(result));
    const announcement = result ? `${words().prize}: +${result.sm} SM` : (words()[message] ?? '');
    if (status.textContent !== announcement) status.textContent = announcement;
  }
  function draw() {
    const text = words();
    for (const element of section.querySelectorAll('[data-spin-copy]'))
      if (element.dataset.spinCopy !== 'description')
        element.textContent = text[element.dataset.spinCopy];
    tick();
    close.setAttribute('aria-label', text.close);
    cards.setAttribute('aria-label', text.rewards);
    section.hidden = !state;
    open.disabled = !state;
    button.disabled = active || (!attempt && !!state?.result);
    button.textContent = active
      ? text.wait
      : attempt
        ? text.retry
        : state?.result
          ? text.tomorrow
          : text.spin;
    dialog.setAttribute('aria-busy', String(active));
    showResult(displayed);
  }
  function tick() {
    clearTimeout(timer);
    if (!state || document.hidden) return;
    const remaining = state.nextAt
      ? state.nextAt - state.serverAt - (performance.now() - received)
      : null;
    if (remaining !== null && remaining <= 0) {
      // Only a previously server-specified next day may become an intent.
      state = { day: state.nextDay, result: null };
      if (!active && !attempt) {
        displayed = null;
        message = '';
      }
      draw();
      return;
    }
    const minutes = Math.max(0, Math.ceil((remaining ?? 0) / 60000));
    const text = words();
    const subtitle =
      state.result && remaining !== null
        ? text.countdown(Math.floor(minutes / 60), minutes % 60)
        : text.description;
    for (const element of section.querySelectorAll('[data-spin-copy="description"]')) {
      if (Array.isArray(subtitle)) {
        const [prefix, count, suffix] = subtitle;
        if (element.textContent !== subtitle.join(''))
          element.replaceChildren(prefix, make('strong', 'daily-countdown', count), suffix);
      } else if (element.textContent !== subtitle) element.textContent = subtitle;
    }
    // Local minute tick only while mounted/visible. No server polling.
    if (remaining !== null)
      timer = setTimeout(tick, Math.min(remaining + 10, (remaining % 60000) + 10));
  }
  function setState(next) {
    state = next;
    received = performance.now();
    tick();
  }
  function render(next) {
    if (!next) return reset();
    if (active) return; // A focus refresh cannot overwrite the authoritative pending response.
    if (
      !state ||
      next.day > state.day ||
      (next.day === state.day && next.serverAt !== state.serverAt)
    )
      setState(next);
    if (next.day !== state.day) {
      draw();
      return;
    }
    if (!attempt) {
      displayed = next.result;
      if (displayed) {
        rotation = dailyRotation(displayed.sector);
        rotor.style.transform = `rotate(${rotation}deg)`;
      }
    }
    draw();
  }
  function reset() {
    epoch++;
    clearTimeout(timer);
    animation?.cancel();
    animation = null;
    active = false;
    attempt = null;
    state = null;
    displayed = null;
    message = '';
    rotation = 0;
    rotor.style.transform = '';
    if (dialog.open) dialog.close();
    draw();
  }
  document.addEventListener('visibilitychange', tick);
  open.addEventListener('click', () => {
    tick();
    if (state && !dialog.open) dialog.showModal();
  });
  close.addEventListener('click', () => dialog.close());
  button.addEventListener('click', async () => {
    if (active || !state || (!attempt && state.result)) return;
    const id = epoch;
    attempt ??= state.day;
    active = true;
    displayed = null;
    message = '';
    draw();
    try {
      const response = await claim(attempt);
      if (id !== epoch) return;
      if (!response) return;
      setState(response.dailySpin);
      attempt = null;
      const result = response.result;
      if (result) {
        const end = Math.floor(rotation / 360) * 360 + 5 * 360 + dailyRotation(result.sector);
        const start = rotation;
        rotation = end;
        if (!still() && dialog.open) {
          animation = rotor.animate(
            [{ transform: `rotate(${start}deg)` }, { transform: `rotate(${end}deg)` }],
            { duration: 3600, easing: 'cubic-bezier(.3,.06,.12,1)', fill: 'forwards' },
          );
          await animation.finished.catch(() => {});
          if (id !== epoch) return;
          animation.cancel();
          animation = null;
        }
        rotor.style.transform = `rotate(${rotation}deg)`;
        displayed = result;
      } else {
        message = 'expired';
      }
      changed(response);
      showResult(displayed);
      if (id === epoch && displayed && !still() && dialog.open)
        status.animate(
          [
            { opacity: 0.3, transform: 'scale(.94)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          { duration: 420, easing: 'ease-out' },
        );
    } catch (error) {
      if (id === epoch) message = 'error';
    } finally {
      if (id === epoch) {
        active = false;
        draw();
      }
    }
  });
  draw();
  return { render, reset, busy: () => active };
}
