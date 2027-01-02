const words = {
  ru: {
    idle: 'Пробный отбор ещё не выполнялся.',
    start: 'Проверить без удаления',
    loading: 'Проверяем…',
    disabled: 'Предпросмотр ещё не подключён.',
    failed: 'Предпросмотр недоступен. Данные не изменены.',
    candidates: 'Кандидаты по времени и статусу (верхняя граница)',
    capped: 'Кандидаты по времени и статусу (ограниченный подсчёт)',
    checked: 'Проверено записей',
    verified: 'Соответствуют условиям',
    excluded: 'Исключены при проверке',
    complete: 'Проверены все кандидаты.',
    partial: 'Проверена только выборка. Это не число заявок к удалению.',
    cutoff: 'До',
    checkedAt: 'Время проверки',
  },
  en: {
    idle: 'No preview has been run yet.',
    start: 'Preview without deletion',
    loading: 'Checking…',
    disabled: 'Preview is not enabled yet.',
    failed: 'Preview unavailable. No data has changed.',
    candidates: 'Time/status candidates (upper bound)',
    capped: 'Time/status candidates (capped count)',
    checked: 'Records checked',
    verified: 'Meet retention conditions',
    excluded: 'Excluded after checking',
    complete: 'All candidates were checked.',
    partial: 'Only a sample was checked. This is not a deletion count.',
    cutoff: 'Before',
    checkedAt: 'Checked at',
  },
  it: {
    idle: 'Nessuna anteprima eseguita.',
    start: 'Verifica senza eliminare',
    loading: 'Verifica…',
    disabled: 'Anteprima non attiva.',
    failed: 'Anteprima non disponibile. Nessun dato modificato.',
    candidates: 'Candidati per data e stato (limite superiore)',
    capped: 'Candidati per data e stato (conteggio limitato)',
    checked: 'Record verificati',
    verified: 'Rispettano i criteri',
    excluded: 'Esclusi dopo la verifica',
    complete: 'Tutti i candidati sono stati verificati.',
    partial: 'È stato verificato solo un campione. Non è il numero di richieste da eliminare.',
    cutoff: 'Prima del',
    checkedAt: 'Verificato alle',
  },
};

const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
function valid(result) {
  return (
    result?.configured === true &&
    integer(result.candidates, 0, 101) &&
    result.countCapped === (result.candidates === 101) &&
    result.sampleLimit === 20 &&
    result.sampled === Math.min(result.candidates, 20) &&
    integer(result.verified, 0, result.sampled) &&
    result.excluded === result.sampled - result.verified &&
    result.complete === result.candidates <= 20 &&
    Number.isFinite(result.cutoff) &&
    Number.isFinite(result.checkedAt) &&
    result.checkedAt >= result.cutoff
  );
}

// Only the explicit owner button requests a dry run. No automatic check or timer.
export function createRetentionPreview(root, { request, language }) {
  if (!root) return { show() {}, hide() {}, reset() {}, render() {} };
  const button = root.querySelector('[data-retention-check]');
  const status = root.querySelector('[data-retention-status]');
  const summary = root.querySelector('[data-retention-summary]');
  let active = false;
  let controller;
  let state = 'idle';
  let result;
  function render() {
    const text = words[language()] ?? words.ru;
    button.disabled = !active || state === 'loading';
    button.textContent = text.start;
    status.textContent =
      state === 'ready' ? text[result.complete ? 'complete' : 'partial'] : text[state];
    summary.hidden = state !== 'ready';
    if (summary.hidden) {
      summary.textContent = '';
      return;
    }
    const date = new Intl.DateTimeFormat(language(), { dateStyle: 'medium', timeStyle: 'short' });
    const labels = [
      [
        text[result.countCapped ? 'capped' : 'candidates'],
        result.countCapped ? '100+' : result.candidates,
      ],
      [text.checked, result.sampled],
      [text.verified, result.verified],
      [text.excluded, result.excluded],
      [text.cutoff, date.format(result.cutoff)],
      [text.checkedAt, date.format(result.checkedAt)],
    ];
    summary.replaceChildren(
      ...labels.map(([label, amount]) => {
        const row = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = label;
        dd.textContent = String(amount);
        row.append(dt, dd);
        return row;
      }),
    );
  }
  button.addEventListener('click', async () => {
    if (!active || state === 'loading') return;
    const started = new AbortController();
    controller = started;
    state = 'loading';
    result = null;
    render();
    const current = () => active && controller === started && !started.signal.aborted;
    try {
      const answer = await request('/admin/request-retention/preview', { signal: started.signal });
      if (!current()) return;
      state =
        answer.status === 200 && answer.data?.configured === false
          ? 'disabled'
          : answer.status === 200 && valid(answer.data)
            ? 'ready'
            : 'failed';
      if (state === 'ready') result = answer.data;
    } catch {
      if (current()) state = 'failed';
    } finally {
      if (current()) render();
    }
  });
  return {
    show() {
      active = true;
      render();
    },
    hide() {
      active = false;
      controller?.abort();
      if (state === 'loading') state = 'idle';
      render();
    },
    reset() {
      active = false;
      controller?.abort();
      state = 'idle';
      result = null;
      render();
    },
    render,
  };
}
