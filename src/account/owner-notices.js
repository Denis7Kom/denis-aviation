// The owner-wide topic belongs with account notifications, not the fare settings.
// The server still enforces the owner permission on every read and write.
const labels = {
  ru: {
    loading: 'Проверяем…',
    saved: 'Сохранено',
    failed: 'Не удалось сохранить настройку.',
    down: 'Не удалось загрузить настройку.',
  },
  en: {
    loading: 'Checking…',
    saved: 'Saved',
    failed: 'Could not save the setting.',
    down: 'Could not load the setting.',
  },
  it: {
    loading: 'Verifica…',
    saved: 'Salvato',
    failed: 'Impossibile salvare l’impostazione.',
    down: 'Impossibile caricare l’impostazione.',
  },
};

export function ownerPurchaseNotices(node, { api, language }) {
  if (!node) return { setOwner() {}, reset() {}, draw() {}, refresh() {} };
  const button = node.querySelector('button');
  const status = node.querySelector('[data-owner-purchase-status]');
  let owner = false;
  let value = null;
  let busy = false;
  let message = '';
  let generation = 0;

  function draw() {
    node.hidden = !owner;
    button.disabled = !owner || busy || value === null;
    button.setAttribute('aria-checked', String(value === true));
    status.textContent = message ? (labels[language()] ?? labels.ru)[message] : '';
  }

  function reset() {
    ++generation;
    owner = false;
    value = null;
    busy = false;
    message = '';
    draw();
  }

  async function ask(input) {
    if (!owner || busy) return;
    const id = generation;
    busy = true;
    message = 'loading';
    draw();
    try {
      const result = await api('/admin/settings', input);
      if (id !== generation) return;
      if (typeof result.ownerPurchaseNotices !== 'boolean') throw new Error('unsupported');
      value = result.ownerPurchaseNotices;
      message = input ? 'saved' : '';
    } catch {
      if (id === generation) message = input ? 'failed' : 'down';
    } finally {
      if (id === generation) {
        busy = false;
        draw();
      }
    }
  }

  function setOwner(allowed) {
    if (allowed !== true) {
      if (owner) reset();
      return;
    }
    if (owner) return;
    owner = true;
    return ask();
  }

  button.addEventListener('click', () => {
    if (owner && !busy && value !== null) void ask({ ownerPurchaseNotices: !value });
  });
  reset();
  return { setOwner, reset, draw, refresh: () => ask() };
}
