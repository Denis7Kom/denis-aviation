const words = {
  ru: {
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
  }
  async function open(item) {
    if (busy) return;
    selected = item;
    current = null;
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
      const loaded = await api('/admin/skyclub-wallet?id=' + encodeURIComponent(item.id));
      if (id !== epoch) return;
      current = loaded;
      message = '';
    } catch (error) {
      if (id === epoch) message = error.message || 'unavailable';
    } finally {
      if (id === epoch) {
        busy = false;
        render();
      }
    }
  }
  function reset() {
    epoch++;
    busy = false;
    current = selected = null;
    pending.clear();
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
  dialog.addEventListener('cancel', (event) => {
    if (busy) event.preventDefault();
  });
  return { action: () => text().action, open, reset, render };
}
