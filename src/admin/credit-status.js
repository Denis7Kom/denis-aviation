const text = {
  ru: {
    button: 'Статус начислений',
    checking: 'Проверяем начисления…',
    unavailable: 'Статус начислений недоступен. Повторите проверку позже.',
    counts: (d) =>
      `Начислено: ${d.credited} из ${d.accounts} аккаунтов · Ожидают: ${d.pending} · Отменено владельцем: ${d.reversed} · Не подлежат: ${d.ineligible} · Требуют проверки: ${d.review}`,
    duplicates: (n) => ` · Повторных билетов: ${n}`,
    states: {
      processing: 'В обработке',
      queued: 'В очереди',
      retry: 'Ожидает повторной попытки',
      untracked: 'Есть ожидающие, но рейса нет в очереди',
      settled: 'Ожидающих начисления нет',
    },
    tried: (n) => ` · Неудачных попыток: ${n}`,
    retry: (time) => ` · Следующая попытка не ранее ${time}`,
    batches: (n) => ` · Не менее ${n} минутных партий без сбоев (оценка, не срок)`,
    evidence: ' · Нет записи завершения',
    checked: (time) => ` · Проверено ${time}`,
  },
  en: {
    button: 'Credit status',
    checking: 'Checking credits…',
    unavailable: 'Credit status is unavailable. Try again later.',
    counts: (d) =>
      `Credited: ${d.credited} of ${d.accounts} accounts · Pending: ${d.pending} · Reversed: ${d.reversed} · Ineligible: ${d.ineligible} · Review: ${d.review}`,
    duplicates: (n) => ` · Duplicate tickets: ${n}`,
    states: {
      processing: 'Processing',
      queued: 'Queued',
      retry: 'Waiting to retry',
      untracked: 'Pending credits without a queue entry',
      settled: 'No pending credits',
    },
    tried: (n) => ` · Failed attempts: ${n}`,
    retry: (time) => ` · Next retry no earlier than ${time}`,
    batches: (n) => ` · At least ${n} minute batches without failures (estimate, not a deadline)`,
    evidence: ' · No completion record',
    checked: (time) => ` · Checked ${time}`,
  },
  it: {
    button: 'Stato accrediti',
    checking: 'Verifica degli accrediti…',
    unavailable: 'Stato accrediti non disponibile. Riprova più tardi.',
    counts: (d) =>
      `Accreditati: ${d.credited} su ${d.accounts} account · In attesa: ${d.pending} · Revocati: ${d.reversed} · Non idonei: ${d.ineligible} · Da verificare: ${d.review}`,
    duplicates: (n) => ` · Biglietti duplicati: ${n}`,
    states: {
      processing: 'In elaborazione',
      queued: 'In coda',
      retry: 'In attesa di un nuovo tentativo',
      untracked: 'Accrediti in attesa senza voce in coda',
      settled: 'Nessun accredito in attesa',
    },
    tried: (n) => ` · Tentativi falliti: ${n}`,
    retry: (time) => ` · Nuovo tentativo non prima delle ${time}`,
    batches: (n) => ` · Almeno ${n} turni di un minuto senza errori (stima, non scadenza)`,
    evidence: ' · Nessun record di completamento',
    checked: (time) => ` · Verificato alle ${time}`,
  },
};
export const creditStatusButton = (language) => (text[language] ?? text.ru).button;

export function creditStatusText(entry, language) {
  if (!entry) return '';
  const labels = text[language] ?? text.ru;
  if (entry.loading) return labels.checking;
  const data = entry.data;
  const numberFields = [
    'accounts',
    'credited',
    'pending',
    'reversed',
    'ineligible',
    'review',
    'duplicateTickets',
    'attempts',
    'retryAt',
    'minimumBatches',
    'checkedAt',
  ];
  if (
    !data ||
    !numberFields.every((name) => Number.isSafeInteger(data[name]) && data[name] >= 0) ||
    !Object.hasOwn(labels.states, data.state)
  )
    return labels.unavailable;
  if (
    data.credited + data.pending + data.reversed + data.ineligible + data.review !==
    data.accounts
  )
    return labels.unavailable;
  const stamp = (value) =>
    new Intl.DateTimeFormat(language, {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: 'UTC',
      hourCycle: 'h23',
    }).format(value) + ' UTC';
  return (
    labels.counts(data) +
    ' · ' +
    labels.states[data.state] +
    (data.duplicateTickets ? labels.duplicates(data.duplicateTickets) : '') +
    (data.attempts ? labels.tried(data.attempts) : '') +
    (data.retryAt ? labels.retry(stamp(data.retryAt)) : '') +
    (data.minimumBatches ? labels.batches(data.minimumBatches) : '') +
    (data.recorded ? '' : labels.evidence) +
    labels.checked(stamp(data.checkedAt))
  );
}
