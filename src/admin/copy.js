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
  },
};
export const language = () =>
  copy[document.documentElement.lang] ? document.documentElement.lang : 'ru';

const calm = ['', 'loading', 'auth', 'empty', 'none', 'noCabin', 'past', 'clubEmpty'];
const done = ['saved', 'resetDone', 'discountSaved'];

// A line under a form or in a card; its code stays on the node, so another language can redraw it.
export function note(node, code) {
  node.dataset.note = code;
  node.textContent = code ? copy[language()][code] : '';
  node.dataset.tone = calm.includes(code) || done.includes(code) ? '' : 'error';
}
