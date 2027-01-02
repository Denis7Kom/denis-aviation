// Manual owner-only control. Opening monitoring never starts a rollout request.
const PATH = '/admin/cabin-publication';
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const MAX = 5;
const words = {
  ru: {
    unknown: 'Проверьте готовность',
    disabled: 'Флаги не настроены; состояние прежней публикации неизвестно',
    unprepared: 'Не подготовлено',
    prepared: 'Подготовлено · опрос сохранён',
    active: 'Активно · только сверенные схемы',
    failed: 'Не удалось подтвердить результат. Проверьте готовность снова.',
    check: 'Проверить готовность',
    prepare: 'Подготовить',
    backfill: 'Сверить выбранные',
    enable: 'Активировать',
    revoke: 'Отключить',
    choose: 'Выберите до 5 рейсов',
    none: 'Нет подходящих запланированных рейсов',
    more: 'Показаны ближайшие 20 подходящих рейсов',
    selected: 'Выбрано',
    ready: 'Сверено',
    waiting: 'Ожидает сверки',
    invalid: 'Не прошла сверка',
    preparedOk: 'Подготовлено. Выберите рейсы и выполните сверку.',
    backfillOk:
      'Сверка завершена. Активация доступна только после успешной проверки всех выбранных рейсов.',
    verifyFailed: 'Повторная проверка не пройдена. Активация не выполнена.',
    enabled: 'Активировано после проверки. Остальные схемы сохраняют обычное обновление.',
    revoked: 'Публикация отключена; обычное обновление сохранено.',
    confirmPrepare: 'Подготовить новый цикл событий без активации?',
    confirmBackfill: 'Сверить выбранные схемы по авторитетным данным?',
    confirmEnable: 'Активировать события после повторной проверки выбранных схем?',
    confirmEmpty:
      'Активировать события для будущих схем, если подходящих рейсов действительно нет?',
    confirmRevoke: 'Отключить событийное обновление и вернуть обычный опрос?',
    busy: 'Выполняется…',
  },
  en: {
    unknown: 'Check readiness',
    disabled: 'Flags are not configured; previous publication state is unknown',
    unprepared: 'Not prepared',
    prepared: 'Prepared · polling retained',
    active: 'Active · verified cabins only',
    failed: 'Result could not be confirmed. Check readiness again.',
    check: 'Check readiness',
    prepare: 'Prepare',
    backfill: 'Verify selected',
    enable: 'Activate',
    revoke: 'Revoke',
    choose: 'Select up to 5 flights',
    none: 'No eligible scheduled flights',
    more: 'Showing the nearest 20 eligible flights',
    selected: 'Selected',
    ready: 'Verified',
    waiting: 'Awaiting verification',
    invalid: 'Verification failed',
    preparedOk: 'Prepared. Select flights and verify them.',
    backfillOk: 'Verification complete. Activation requires all selected flights to pass.',
    verifyFailed: 'Final verification failed. Activation did not occur.',
    enabled: 'Activated after verification. Other cabins retain ordinary refresh.',
    revoked: 'Publication revoked; ordinary refresh retained.',
    confirmPrepare: 'Prepare a new event rollout without activation?',
    confirmBackfill: 'Verify selected cabins against authoritative data?',
    confirmEnable: 'Activate events after rechecking selected cabins?',
    confirmEmpty: 'Activate events for future cabins only if no eligible flights exist?',
    confirmRevoke: 'Revoke event updates and restore ordinary polling?',
    busy: 'Working…',
  },
  it: {
    unknown: 'Verifica disponibilità',
    disabled: 'Flag non configurati; stato precedente non noto',
    unprepared: 'Non preparato',
    prepared: 'Preparato · polling mantenuto',
    active: 'Attivo · solo cabine verificate',
    failed: 'Risultato non confermato. Verifica di nuovo.',
    check: 'Verifica disponibilità',
    prepare: 'Prepara',
    backfill: 'Verifica selezionati',
    enable: 'Attiva',
    revoke: 'Disattiva',
    choose: 'Seleziona fino a 5 voli',
    none: 'Nessun volo pianificato idoneo',
    more: 'Mostrati i 20 voli idonei più vicini',
    selected: 'Selezionati',
    ready: 'Verificato',
    waiting: 'In attesa di verifica',
    invalid: 'Verifica fallita',
    preparedOk: 'Preparato. Seleziona e verifica i voli.',
    backfillOk: 'Verifica completata. Tutti i voli selezionati devono superare la verifica.',
    verifyFailed: 'Verifica finale fallita. Attivazione non eseguita.',
    enabled: 'Attivato dopo verifica. Le altre cabine mantengono gli aggiornamenti ordinari.',
    revoked: 'Pubblicazione disattivata; aggiornamento ordinario mantenuto.',
    confirmPrepare: 'Preparare un nuovo ciclo senza attivarlo?',
    confirmBackfill: 'Verificare le cabine selezionate sui dati autorevoli?',
    confirmEnable: 'Attivare gli eventi dopo una nuova verifica delle cabine?',
    confirmEmpty: 'Attivare gli eventi per le cabine future solo se non esistono voli idonei?',
    confirmRevoke: 'Disattivare gli eventi e ripristinare il polling ordinario?',
    busy: 'In corso…',
  },
};
function statusData(data) {
  if (typeof data?.configured !== 'boolean') throw Error('unavailable');
  if (!data.configured)
    return { configured: false, prepared: false, ready: false, flights: [], more: false };
  if (
    typeof data.prepared !== 'boolean' ||
    typeof data.ready !== 'boolean' ||
    (data.ready && !data.prepared) ||
    (data.prepared && !UUID.test(data.revision)) ||
    !Array.isArray(data.flights) ||
    data.flights.length > 20 ||
    typeof data.more !== 'boolean'
  )
    throw Error('unavailable');
  const flights = data.flights;
  if (
    flights.some(
      (f) =>
        !UUID.test(f?.id) ||
        !Number.isFinite(f.departsAt) ||
        !/^[A-Z]{4}$/.test(f.departure) ||
        !/^[A-Z]{4}$/.test(f.arrival) ||
        !/^[A-Z0-9]{2,8}$/.test(f.aircraft),
    ) ||
    new Set(flights.map((f) => f.id)).size !== flights.length
  )
    throw Error('unavailable');
  return {
    configured: true,
    prepared: data.prepared,
    ready: data.ready,
    revision: data.revision,
    flights,
    more: data.more,
  };
}
export function canEnableRollout(status, selected, verified) {
  return Boolean(
    status?.configured &&
    status.prepared &&
    !status.ready &&
    UUID.test(status.revision) &&
    selected.size <= MAX &&
    (selected.size
      ? [...selected].every(
          (id) => verified.get(id) === 'ready' && status.flights.some((f) => f.id === id),
        )
      : !status.flights.length && !status.more),
  );
}
export function createCabinRollout(
  root,
  { request, language, confirm = (message) => globalThis.confirm(message) },
) {
  if (!root) return { show() {}, hide() {}, reset() {}, render() {} };
  const find = (name) => root.querySelector('[data-cabin-rollout-' + name + ']');
  const buttons = Object.fromEntries(
    ['check', 'prepare', 'backfill', 'enable', 'revoke'].map((name) => [name, find(name)]),
  );
  const list = find('flights'),
    message = find('message');
  let active = false,
    busy = false,
    status = null,
    note = '',
    controller = null;
  const selected = new Set(),
    verified = new Map();
  const text = () => words[language()] ?? words.ru;
  function render() {
    const t = text();
    for (const [name, button] of Object.entries(buttons)) button.textContent = t[name];
    const locked = !active || busy;
    buttons.check.disabled = locked;
    buttons.prepare.disabled = locked || !status?.configured || status.prepared;
    buttons.backfill.disabled = locked || !status?.prepared || !selected.size;
    buttons.enable.disabled = locked || !canEnableRollout(status, selected, verified);
    buttons.revoke.disabled = locked || !status?.ready;
    find('state').textContent = busy
      ? t.busy
      : !status
        ? t.unknown
        : !status.configured
          ? t.disabled
          : status.ready
            ? t.active
            : status.prepared
              ? t.prepared
              : t.unprepared;
    find('selection').textContent = status?.configured
      ? status.flights.length
        ? `${t.choose} · ${t.selected}: ${selected.size}/${MAX}${status.more ? ' · ' + t.more : ''}`
        : t.none
      : '';
    message.textContent = note ? (t[note] ?? t.failed) : '';
    const focus = list.contains(document.activeElement)
      ? document.activeElement?.dataset.rolloutId
      : null;
    list.replaceChildren();
    for (const f of status?.flights ?? []) {
      const label = document.createElement('label'),
        box = document.createElement('input'),
        name = document.createElement('span'),
        tag = document.createElement('small');
      box.type = 'checkbox';
      box.dataset.rolloutId = f.id;
      box.checked = selected.has(f.id);
      box.disabled = locked || !status.prepared || (!box.checked && selected.size >= MAX);
      name.textContent = `${f.departure} → ${f.arrival} · ${f.aircraft} · ${new Intl.DateTimeFormat(language(), { dateStyle: 'short', timeStyle: 'short', timeZone: 'UTC' }).format(f.departsAt)} UTC`;
      tag.textContent = t[verified.get(f.id) ?? 'waiting'];
      tag.dataset.state = verified.get(f.id) ?? 'waiting';
      box.addEventListener('change', () => {
        if (box.checked && selected.size < MAX) selected.add(f.id);
        else selected.delete(f.id);
        render();
      });
      label.append(box, name, tag);
      list.append(label);
      if (focus === f.id) box.focus();
    }
  }
  function clear() {
    status = null;
    selected.clear();
    verified.clear();
  }
  async function run(task) {
    if (!active || busy) return;
    controller = new AbortController();
    const signal = controller.signal;
    busy = true;
    note = '';
    render();
    const current = () => active && controller?.signal === signal && !signal.aborted;
    const api = async (payload) => {
      const result = await request(PATH, { signal, ...(payload ? { payload } : {}) });
      if (!current()) throw Error('aborted');
      if (result.status !== 200) throw Error('unavailable');
      return result.data;
    };
    const inspect = async () => {
      const data = statusData(await api());
      clear();
      status = data;
    };
    try {
      await task(api, inspect, current);
    } catch {
      if (current()) {
        clear();
        note = 'failed';
      }
    } finally {
      if (current()) {
        busy = false;
        render();
      }
    }
  }
  buttons.check.addEventListener('click', () => run((_api, inspect) => inspect()));
  buttons.prepare.addEventListener('click', () => {
    if (buttons.prepare.disabled || !confirm(text().confirmPrepare)) return;
    void run(async (api, inspect) => {
      const r = await api({ action: 'prepare', confirm: true });
      if (r.ready !== false) throw Error('unavailable');
      await inspect();
      note = 'preparedOk';
    });
  });
  buttons.backfill.addEventListener('click', () => {
    if (buttons.backfill.disabled || !confirm(text().confirmBackfill)) return;
    const ids = [...selected];
    void run(async (api, _inspect, current) => {
      for (const id of ids) {
        try {
          const r = await api({ action: 'backfill', confirm: true, flight: id });
          verified.set(id, r.ready === true ? 'ready' : 'invalid');
        } catch {
          if (!current()) throw Error('aborted');
          verified.set(id, 'invalid');
        }
        if (current()) render();
      }
      note = 'backfillOk';
    });
  });
  buttons.enable.addEventListener('click', () => {
    if (
      buttons.enable.disabled ||
      !canEnableRollout(status, selected, verified) ||
      !confirm(text()[selected.size ? 'confirmEnable' : 'confirmEmpty'])
    )
      return;
    const payload = {
      action: 'enable',
      confirm: true,
      flights: [...selected],
      expectedRevision: status.revision,
    };
    void run(async (api, inspect) => {
      const result = await api(payload);
      if (result.ready === true && result.verified === true) {
        await inspect();
        note = 'enabled';
      } else if (result.verified === false && Array.isArray(result.failed)) {
        for (const id of result.failed) if (selected.has(id)) verified.set(id, 'invalid');
        note = 'verifyFailed';
      } else throw Error('unavailable');
    });
  });
  buttons.revoke.addEventListener('click', () => {
    if (buttons.revoke.disabled || !confirm(text().confirmRevoke)) return;
    void run(async (api, inspect) => {
      const r = await api({ action: 'revoke', confirm: true });
      if (r.ready !== false) throw Error('unavailable');
      await inspect();
      note = 'revoked';
    });
  });
  const reset = () => {
    active = false;
    controller?.abort();
    controller = null;
    busy = false;
    note = '';
    clear();
    render();
  };
  render();
  return {
    show() {
      active = true;
      render();
    },
    hide: reset,
    reset,
    render,
  };
}
