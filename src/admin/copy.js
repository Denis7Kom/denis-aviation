export const copy = {
  ru: {
    loading: 'Загружаем…',
    auth: 'Войдите через Google, чтобы открыть админку.',
    denied: 'Доступ закрыт: админка только для администратора.',
    unavailable: 'Админка сейчас недоступна. Попробуйте позже.',
    partDown: 'Не удалось загрузить: сервис бронирования не отвечает.',
    empty: 'На этот рейс пока никто не взял билет.',
    none: 'Сейчас рейса нет. Самолёт появится здесь, когда рейс запланирован.',
    noCabin: 'Для этого самолёта нет схемы салона.',
    past: 'Рейс уже закончился. Показаны его пассажиры.',
    pressSeat: 'Нажмите на занятое место, чтобы увидеть пассажира.',
    occupied: (taken, all) => `Занято ${taken} из ${all}`,
    issued: 'билет выдан',
    hide: 'Скрыть',
    show: 'Показать',
    hiddenLabel: 'скрыт',
    clubEmpty: 'Пассажиров пока нет.',
    saveFailed: 'Не удалось сохранить. Попробуйте ещё раз.',
    flightFailed: 'Не удалось сохранить. Проверьте время (ЧЧ:ММ) и что рейс запланирован.',
    saved: 'Сохранено.',
    resetDone: 'Все данные снова берутся из VATSIM.',
    discountSaved: 'Скидка сохранена.',
    discountRange: 'Скидка должна быть целым числом от 0 до 100.',
    notFound: 'Билет с таким номером не найден или его полёт ещё не засчитан.',
    details: 'Проверьте время и причину.',
    scheduleEmpty: 'Рейсов пока нет. Добавьте первый.',
    scheduleOverlap: 'Сохранено. Внимание: рейс пересекается по времени с другим вашим рейсом.',
    scheduleTime: 'Проверьте дату и время: время UTC, не дальше года вперёд.',
    scheduleAirport:
      'Такого аэропорта нет в списке. Нужен код ИКАО из четырёх букв, например LIRN.',
    scheduleSame: 'Вылет и прилёт должны быть в разных аэропортах.',
    scheduleAircraft: 'Для этого самолёта нет схемы салона.',
    scheduleCallsign: 'Позывной: от 2 до 12 латинских букв и цифр.',
    schedulePast: 'Это время уже прошло. Укажите будущее время или сохраните как черновик.',
    scheduleClosed: 'Этот рейс уже изменился. Обновите страницу.',
    scheduleFull: 'В списке 200 рейсов. Удалите старые.',
    scheduleSoldRoute: ({ tickets }) =>
      `На этот рейс продано билетов: ${tickets}. Маршрут изменить нельзя: отмените рейс и создайте новый.`,
    scheduleSold: ({ tickets }) =>
      `На этот рейс продано билетов: ${tickets}. Его нельзя снять с продажи или удалить, можно только отменить.`,
    scheduleConfirmType: ({ tickets, moved, otherClass, cancelled }) =>
      `Все билеты будут заменены новыми: ${tickets}. Другое место: ${moved}. Другой класс: ${otherClass}. ` +
      `Не хватит места, билет отменится: ${cancelled}. Чтобы подтвердить, нажмите «Сохранить» ещё раз.`,
    scheduleConfirmCancel: ({ tickets }) =>
      `Вместе с рейсом отменятся билеты: ${tickets}. Чтобы подтвердить, нажмите «Отменить рейс» ещё раз.`,
  },
  en: {
    loading: 'Loading…',
    auth: 'Sign in with Google to open the admin page.',
    denied: 'Access denied: this page is for the administrator only.',
    unavailable: 'The admin page is unavailable now. Try again later.',
    partDown: 'Could not load: the booking service does not answer.',
    empty: 'Nobody has a ticket for this flight yet.',
    none: 'There is no flight now. The aircraft appears here once a flight is planned.',
    noCabin: 'There is no cabin scheme for this aircraft.',
    past: 'The flight is over. These were its passengers.',
    pressSeat: 'Press a taken seat to see the passenger.',
    occupied: (taken, all) => `${taken} of ${all} taken`,
    issued: 'ticket issued',
    hide: 'Hide',
    show: 'Show',
    hiddenLabel: 'hidden',
    clubEmpty: 'No passengers yet.',
    saveFailed: 'Could not save. Try again.',
    flightFailed: 'Could not save. Check the time (HH:MM) and that a flight is planned.',
    saved: 'Saved.',
    resetDone: 'Everything comes from VATSIM again.',
    discountSaved: 'Discount saved.',
    discountRange: 'The discount is a whole number from 0 to 100.',
    notFound: 'No ticket with this number, or its flight is not credited yet.',
    details: 'Check the times and the reason.',
    scheduleEmpty: 'No flights yet. Add the first one.',
    scheduleOverlap: 'Saved. Note: this flight overlaps with another flight of yours.',
    scheduleTime: 'Check the date and time: UTC, at most a year ahead.',
    scheduleAirport: 'This airport is not in the list. Use a four-letter ICAO code such as LIRN.',
    scheduleSame: 'Departure and arrival must be different airports.',
    scheduleAircraft: 'There is no cabin scheme for this aircraft.',
    scheduleCallsign: 'Callsign: 2 to 12 Latin letters and digits.',
    schedulePast: 'This time has passed. Choose a later time or save a draft.',
    scheduleClosed: 'This flight has changed already. Reload the page.',
    scheduleFull: 'The list holds 200 flights. Delete old ones.',
    scheduleSoldRoute: ({ tickets }) =>
      `Tickets sold for this flight: ${tickets}. The route cannot change: cancel the flight and make a new one.`,
    scheduleSold: ({ tickets }) =>
      `Tickets sold for this flight: ${tickets}. It cannot be withdrawn or deleted, only cancelled.`,
    scheduleConfirmType: ({ tickets, moved, otherClass, cancelled }) =>
      `All tickets will be replaced: ${tickets}. Another seat: ${moved}. Another class: ${otherClass}. ` +
      `No seat left, ticket cancelled: ${cancelled}. Press “Save” again to confirm.`,
    scheduleConfirmCancel: ({ tickets }) =>
      `Tickets cancelled with the flight: ${tickets}. Press “Cancel flight” again to confirm.`,
  },
  it: {
    loading: 'Caricamento…',
    auth: 'Accedi con Google per aprire la pagina admin.',
    denied: 'Accesso negato: la pagina è solo per l’amministratore.',
    unavailable: 'La pagina admin non è disponibile ora. Riprova più tardi.',
    partDown: 'Caricamento non riuscito: il servizio di prenotazione non risponde.',
    empty: 'Nessuno ha ancora un biglietto per questo volo.',
    none: 'Ora non c’è un volo. L’aereo appare qui quando un volo è previsto.',
    noCabin: 'Per questo aereo non c’è lo schema della cabina.',
    past: 'Il volo è finito. Questi erano i suoi passeggeri.',
    pressSeat: 'Premi un posto occupato per vedere il passeggero.',
    occupied: (taken, all) => `Occupati ${taken} su ${all}`,
    issued: 'biglietto emesso',
    hide: 'Nascondi',
    show: 'Mostra',
    hiddenLabel: 'nascosto',
    clubEmpty: 'Ancora nessun passeggero.',
    saveFailed: 'Salvataggio non riuscito. Riprova.',
    flightFailed:
      'Salvataggio non riuscito. Controlla l’ora (HH:MM) e che ci sia un volo previsto.',
    saved: 'Salvato.',
    resetDone: 'Tutto viene di nuovo da VATSIM.',
    discountSaved: 'Sconto salvato.',
    discountRange: 'Lo sconto è un numero intero da 0 a 100.',
    notFound: 'Nessun biglietto con questo numero, o il volo non è ancora accreditato.',
    details: 'Controlla gli orari e il motivo.',
    scheduleEmpty: 'Ancora nessun volo. Aggiungi il primo.',
    scheduleOverlap: 'Salvato. Attenzione: questo volo si sovrappone a un altro tuo volo.',
    scheduleTime: 'Controlla data e ora: UTC, al massimo un anno in avanti.',
    scheduleAirport:
      'Aeroporto non in elenco. Usa un codice ICAO di quattro lettere, per esempio LIRN.',
    scheduleSame: 'Partenza e arrivo devono essere aeroporti diversi.',
    scheduleAircraft: 'Per questo aereo non c’è lo schema della cabina.',
    scheduleCallsign: 'Nominativo: da 2 a 12 lettere latine e cifre.',
    schedulePast: 'Questo orario è passato. Scegli un orario futuro o salva una bozza.',
    scheduleClosed: 'Questo volo è già cambiato. Ricarica la pagina.',
    scheduleFull: 'L’elenco contiene 200 voli. Elimina quelli vecchi.',
    scheduleSoldRoute: ({ tickets }) =>
      `Biglietti venduti per questo volo: ${tickets}. La rotta non può cambiare: cancella il volo e creane uno nuovo.`,
    scheduleSold: ({ tickets }) =>
      `Biglietti venduti per questo volo: ${tickets}. Non si può ritirare o eliminare, solo cancellare.`,
    scheduleConfirmType: ({ tickets, moved, otherClass, cancelled }) =>
      `Tutti i biglietti saranno sostituiti: ${tickets}. Altro posto: ${moved}. Altra classe: ${otherClass}. ` +
      `Senza posto, biglietto annullato: ${cancelled}. Premi di nuovo «Salva» per confermare.`,
    scheduleConfirmCancel: ({ tickets }) =>
      `Biglietti annullati con il volo: ${tickets}. Premi di nuovo «Cancella volo» per confermare.`,
  },
};
export const language = () =>
  copy[document.documentElement.lang] ? document.documentElement.lang : 'ru';

const calm = [
  '',
  'loading',
  'auth',
  'empty',
  'none',
  'noCabin',
  'past',
  'clubEmpty',
  'scheduleEmpty',
];
const done = ['saved', 'resetDone', 'discountSaved'];

// A line under a form or in a card; its code stays on the node, so another language can redraw it.
const details = new WeakMap(); // the numbers of a line, for the same redraw
export function note(node, code, data = details.get(node)) {
  if (data) details.set(node, data);
  node.dataset.note = code;
  const words = code ? copy[language()][code] : '';
  node.textContent = typeof words === 'function' ? words(data) : words;
  node.dataset.tone = calm.includes(code) || done.includes(code) ? '' : 'error';
}
