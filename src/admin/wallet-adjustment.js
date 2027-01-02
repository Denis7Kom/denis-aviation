const words = {
  ru: {
    history: 'История операций',
    more: 'Загрузить ещё',
    historyLoading: 'Загрузка…',
    historyEmpty: 'Нет операций',
    historyUnavailable: 'История недоступна',
    booking: 'Покупка билета',
    'seat-change': 'Изменение места',
    refund: 'Возврат за билет',
    reward: 'Награда за рейс',
    review: 'Корректировка рейса',
    'daily-spin': 'Ежедневная награда',
    recalculation: 'Перерасчёт',

    title: 'Изменить SkyMiles',
    action: 'Изменить SM',
    available: 'Доступно',
    reserved: 'Зарезервировано',
    grant: 'Начислить',
    debit: 'Списать',
    amount: 'Количество SM',
    reason: 'Причина',
    confirm: 'Подтверждаю изменение баланса',
    apply: 'Применить',
    close: 'Закрыть',
    retry: 'Повторить запрос',
    loading: 'Загружаем баланс…',
    saved: 'Изменение сохранено',
    insufficientSm: 'Недостаточно доступных SM.',
    invalid: 'Проверьте сумму и причину.',
    unavailable: 'Не удалось получить ответ. Повторите тот же запрос.',
    adjustmentConflict: 'Повторный ключ не соответствует изменению.',
    notFound: 'Пассажир не найден.',
    removing: 'Данные пассажира удаляются.',
    denied: 'Нет доступа.',
  },
  en: {
    history: 'Transaction history',
    more: 'Load more',
    historyLoading: 'Loading…',
    historyEmpty: 'No transactions',
    historyUnavailable: 'History unavailable',
    booking: 'Ticket purchase',
    'seat-change': 'Seat change',
    refund: 'Ticket refund',
    reward: 'Flight reward',
    review: 'Flight correction',
    'daily-spin': 'Daily reward',
    recalculation: 'Recalculation',

    title: 'Adjust SkyMiles',
    action: 'Adjust SM',
    available: 'Available',
    reserved: 'Reserved',
    grant: 'Grant',
    debit: 'Deduct',
    amount: 'Amount of SM',
    reason: 'Reason',
    confirm: 'I confirm the balance change',
    apply: 'Apply',
    close: 'Close',
    retry: 'Retry request',
    loading: 'Loading balance…',
    saved: 'Adjustment saved',
    insufficientSm: 'Not enough available SM.',
    invalid: 'Check the amount and reason.',
    unavailable: 'Could not get the result. Retry the same request.',
    adjustmentConflict: 'The operation key does not match.',
    notFound: 'Passenger not found.',
    removing: 'Passenger data is being removed.',
    denied: 'Access denied.',
  },
  it: {
    history: 'Cronologia operazioni',
    more: 'Carica altri',
    historyLoading: 'Caricamento…',
    historyEmpty: 'Nessuna operazione',
    historyUnavailable: 'Cronologia non disponibile',
    booking: 'Acquisto biglietto',
    'seat-change': 'Cambio posto',
    refund: 'Rimborso biglietto',
    reward: 'Premio volo',
    review: 'Correzione volo',
    'daily-spin': 'Premio giornaliero',
    recalculation: 'Ricalcolo',

    title: 'Modifica SkyMiles',
    action: 'Modifica SM',
    available: 'Disponibili',
    reserved: 'Riservate',
    grant: 'Accredita',
    debit: 'Addebita',
    amount: 'Quantità di SM',
    reason: 'Motivo',
    confirm: 'Confermo la modifica del saldo',
    apply: 'Applica',
    close: 'Chiudi',
    retry: 'Riprova',
    loading: 'Caricamento saldo…',
    saved: 'Modifica salvata',
    insufficientSm: 'SM disponibili insufficienti.',
    invalid: 'Controlla quantità e motivo.',
    unavailable: 'Risposta non disponibile. Riprova la stessa richiesta.',
    adjustmentConflict: 'Chiave di operazione non corrispondente.',
    notFound: 'Passeggero non trovato.',
    removing: 'Dati del passeggero in rimozione.',
    denied: 'Accesso negato.',
  },
};
const max = 1_000_000;
const refused = new Set([
  'insufficientSm',
  'invalid',
  'adjustmentConflict',
  'notFound',
  'removing',
  'denied',
  'closed',
]);
export function walletAdjustment(dialog, api, language) {
  if (!dialog) return { action: () => '', open() {}, reset() {}, render() {} };
  const form = dialog.querySelector('form');
  const field = (name) => form.elements[name];
  const status = dialog.querySelector('[data-wallet-status]');
  const member = dialog.querySelector('[data-wallet-member]');
  const balance = dialog.querySelector('[data-wallet-available]');
  const holds = dialog.querySelector('[data-wallet-reserved]');
  const submit = dialog.querySelector('[data-wallet-submit]');
  const close = dialog.querySelector('[data-wallet-close]');
  const text = () => words[language()] ?? words.ru;
  const pending = new Map();
  const historyList = dialog.querySelector('[data-wallet-history-list]');
  const historyStatus = dialog.querySelector('[data-wallet-history-status]');
  const historyMore = dialog.querySelector('[data-wallet-history-more]');
  let historyRows = [],
    nextCursor = null,
    historyBusy = false,
    historyError = false,
    historyEpoch = 0;
  let historyReady = false;
  function clearHistory(loading = false) {
    historyEpoch++;
    historyRows = [];
    nextCursor = null;
    historyReady = false;
    historyError = false;
    historyBusy = loading;
  }
  function acceptHistory(page) {
    if (!page || !Array.isArray(page.entries)) {
      historyError = true;
      return;
    }
    historyRows.push(...page.entries);
    nextCursor = page.nextCursor || null;
    historyReady = true;
    historyError = false;
  }
  function historyPath(target, cursor) {
    return (
      '/admin/skyclub-wallet?id=' +
      encodeURIComponent(target) +
      '&history=1' +
      (cursor ? '&cursor=' + encodeURIComponent(cursor) : '')
    );
  }
  function renderHistory(t) {
    historyList.replaceChildren();
    const date = new Intl.DateTimeFormat(language() || 'ru', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    for (const { at, category, delta } of historyRows) {
      const row = document.createElement('li');
      const detail = document.createElement('span');
      const label = document.createElement('span');
      label.textContent = t[category] ?? '';
      const timestamp = document.createElement('time');
      timestamp.dateTime = new Date(at).toISOString();
      timestamp.textContent = date.format(at);
      detail.append(label, timestamp);
      const amount = document.createElement('strong');
      amount.className = delta > 0 ? 'account-sm-credit' : 'account-sm-debit';
      amount.textContent = (delta > 0 ? '+' : '−') + Math.abs(delta) + ' SM';
      row.append(detail, amount);
      historyList.append(row);
    }
    historyStatus.textContent = historyBusy
      ? t.historyLoading
      : historyError
        ? t.historyUnavailable
        : historyReady && !historyRows.length && !nextCursor
          ? t.historyEmpty
          : '';
    historyMore.hidden = !nextCursor;
    historyMore.disabled = historyBusy || busy;
  }
  async function loadHistory(target, cursor) {
    const id = epoch;
    const generation = ++historyEpoch;
    historyBusy = true;
    render();
    try {
      const result = await api(historyPath(target, cursor));
      if (id !== epoch || generation !== historyEpoch || selected?.id !== target) return;
      acceptHistory(result.history);
    } catch {
      if (id === epoch && generation === historyEpoch) historyError = true;
    } finally {
      if (id === epoch && generation === historyEpoch) {
        historyBusy = false;
        render();
      }
    }
  }
  historyMore.addEventListener('click', () => {
    if (!busy && !historyBusy && nextCursor && selected) loadHistory(selected.id, nextCursor);
  });
  let selected,
    current,
    busy = false,
    epoch = 0,
    message = '';
  function render() {
    const t = text();
    for (const element of dialog.querySelectorAll('[data-wallet-copy]'))
      element.textContent = t[element.dataset.walletCopy];
    const retry = selected && pending.has(selected.id);
    submit.textContent = retry ? t.retry : t.apply;
    submit.disabled = busy || !current;
    close.disabled = busy;
    for (const field of form.querySelectorAll('input,select'))
      field.disabled = busy || !current || retry;
    if (member) member.textContent = current?.nickname ?? selected?.nickname ?? '';
    balance.textContent = current ? current.availableSm + ' SM' : '…';
    holds.textContent = current ? current.reservedSm + ' SM' : '…';
    status.textContent = message ? (t[message] ?? t.unavailable) : '';
    renderHistory(t);
  }
  async function open(item) {
    if (busy) return;
    selected = item;
    current = null;
    clearHistory(true);
    form.reset();
    const previous = pending.get(item.id);
    if (previous) {
      field('direction').value = previous.delta > 0 ? 'grant' : 'debit';
      field('amount').value = Math.abs(previous.delta);
      field('reason').value = previous.reason;
      field('confirm').checked = true;
    }
    const id = ++epoch;
    busy = true;
    message = 'loading';
    dialog.showModal();
    render();
    try {
      const loaded = await api(historyPath(item.id));
      if (id !== epoch) return;
      current = loaded;
      acceptHistory(loaded.history);
      message = '';
    } catch (error) {
      if (id === epoch) {
        message = error.message || 'unavailable';
        historyError = true;
      }
    } finally {
      if (id === epoch) {
        busy = false;
        historyBusy = false;
        render();
      }
    }
  }
  function reset() {
    epoch++;
    busy = false;
    current = selected = null;
    pending.clear();
    clearHistory();
    if (dialog.open) dialog.close();
    form.reset();
  }
  form.addEventListener('input', (event) => {
    if (event.target !== field('confirm')) field('confirm').checked = false;
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !current || !selected) return;
    const target = selected.id;
    let request = pending.get(target);
    if (!request) {
      if (!form.reportValidity() || !field('confirm').checked) return;
      const amount = Number(field('amount').value);
      const delta = field('direction').value === 'debit' ? -amount : amount;
      const reason = field('reason').value.trim().normalize('NFC');
      if (!Number.isSafeInteger(amount) || amount <= 0 || amount > max || !reason) {
        message = 'invalid';
        render();
        return;
      }
      if (delta < 0 && -delta > current.availableSm) {
        message = 'insufficientSm';
        render();
        return;
      }
      request = { id: target, key: crypto.randomUUID(), delta, reason, confirm: true };
      pending.set(target, request);
    }
    const id = epoch;
    busy = true;
    message = '';
    render();
    try {
      const result = await api('/admin/skyclub-wallet', request);
      if (id !== epoch) return;
      pending.delete(target);
      current = { ...current, ...result };
      form.reset();
      message = 'saved';
      clearHistory();
      void loadHistory(target, null);
    } catch (error) {
      if (id === epoch) {
        if (refused.has(error.message)) pending.delete(target);
        message = error.message || 'unavailable';
      }
    } finally {
      if (id === epoch) {
        busy = false;
        render();
      }
    }
  });
  close.addEventListener('click', () => {
    if (!busy) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) {
      epoch++;
      clearHistory();
      current = selected = null;
      busy = false;
      render();
    }
  });
  dialog.addEventListener('cancel', (event) => {
    if (busy) event.preventDefault();
  });
  return { action: () => text().action, open, reset, render };
}
