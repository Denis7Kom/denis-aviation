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
  start: {
    ru: 'Нажмите любой рычаг: модель покажет движение, а здесь появится, зачем он нужен.',
    en: 'Press any control: the model shows the movement and this line says what it is for.',
    it: 'Premi un comando: il modello mostra il movimento e qui leggi a cosa serve.',
  },
};

export const controlHint = (control, locale) => hints[control][locale];
