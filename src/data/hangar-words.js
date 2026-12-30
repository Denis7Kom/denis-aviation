// What a control of the hangar does on a real aircraft (DA-FR-298).
const hints = {
  gear: {
    ru: 'Шасси. Стойки выпускают перед посадкой и убирают сразу после взлёта: в полёте они тормозят самолёт.',
    en: 'Landing gear. It goes down before landing and up right after take-off, because it slows the aircraft in flight.',
    it: 'Carrello. Si estende prima dell’atterraggio e si ritrae subito dopo il decollo, perché in volo frena l’aereo.',
  },
  flaps: {
    ru: 'Закрылки. Они увеличивают подъёмную силу крыла, поэтому самолёт может взлетать и садиться на меньшей скорости.',
    en: 'Flaps. They give the wing more lift, so the aircraft can take off and land at a lower speed.',
    it: 'Flap. Aumentano la portanza dell’ala, così l’aereo decolla e atterra a velocità più bassa.',
  },
  speedbrake: {
    ru: 'Воздушные тормоза. Панели на крыле поднимаются и гасят скорость и подъёмную силу: на снижении и сразу после касания полосы.',
    en: 'Speedbrakes. Panels on the wing rise to cut speed and lift: in the descent and right after touchdown.',
    it: 'Aerofreni. I pannelli sull’ala si alzano per ridurre velocità e portanza: in discesa e subito dopo il contatto con la pista.',
  },
  lights: {
    ru: 'Огни. Красный на левом крыле и зелёный на правом показывают другим, куда летит самолёт. Белые вспышки делают его заметным издалека.',
    en: 'Lights. Red on the left wing and green on the right show others which way the aircraft flies. White flashes make it visible from afar.',
    it: 'Luci. La rossa sull’ala sinistra e la verde sulla destra mostrano agli altri la direzione di volo. I lampi bianchi lo rendono visibile da lontano.',
  },
  doors: {
    ru: 'Двери. Их открывают на стоянке: слева входят пассажиры, справа грузят питание и багаж. Запасные выходы у крыла остаются закрытыми.',
    en: 'Doors. They open on the stand: passengers board on the left, catering and bags go in on the right. The emergency exits at the wing stay shut.',
    it: 'Porte. Si aprono in piazzola: a sinistra salgono i passeggeri, a destra si caricano pasti e bagagli. Le uscite di emergenza sull’ala restano chiuse.',
  },
  compare: {
    ru: 'Сравнение. Оба самолёта стоят в одном масштабе, рычаги двигают сразу оба. Размеры показаны в таблице.',
    en: 'Comparison. Both aircraft stand in the same scale, and the controls move both. The figures are in the table.',
    it: 'Confronto. I due aerei sono nella stessa scala e i comandi li muovono entrambi. Le misure sono nella tabella.',
  },
  view: {
    ru: 'Выберите сторону или деталь. Модель можно повернуть мышью или пальцем.',
    en: 'Choose a side or a detail. The model turns with the mouse or a finger.',
    it: 'Scegli un lato o un dettaglio. Il modello si ruota con il mouse o con un dito.',
  },
  pick: {
    ru: 'Выберите второй самолёт: он встанет рядом в том же масштабе.',
    en: 'Choose a second aircraft: it will stand beside this one in the same scale.',
    it: 'Scegli un secondo aereo: apparirà accanto a questo nella stessa scala.',
  },
  start: {
    ru: 'Нажмите любой рычаг: модель покажет движение, а здесь появится, зачем он нужен.',
    en: 'Press any control: the model shows the movement and this line says what it is for.',
    it: 'Premi un comando: il modello mostra il movimento e qui leggi a cosa serve.',
  },
};

export const controlHint = (control, locale) => hints[control][locale];
