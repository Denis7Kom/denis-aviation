// Words of the replay of a flight, for «Кабинет» and «Админка» (DA-FR-223 to 225).
export const replayWords = {
  ru: {
    ...{ replay: 'Повтор рейса', play: 'Смотреть', pause: 'Пауза', restart: 'Сначала' },
    ...{ close: 'Закрыть', loading: 'Загружаем запись рейса…', slider: 'Момент рейса' },
    down: 'Запись рейса сейчас недоступна. Попробуйте позже.',
    source: 'Путь записан по данным VATSIM, время UTC. Пунктиром показан участок без данных.',
    map: (route) => `Карта пути ${route}`,
    ...{ time: 'Время UTC', phase: 'Этап', altitude: 'Высота', speed: 'Скорость' },
    ...{ distance: 'Пройдено', feet: 'фут', knots: 'уз', miles: 'NM' },
    phases: {
      ...{ unknown: 'Нет данных', gate: 'На стоянке', pushback: 'Буксировка' },
      ...{ taxiOut: 'Руление на вылет', takeoff: 'Взлёт', climb: 'Набор высоты' },
      ...{ cruise: 'Крейсерский полёт', descent: 'Снижение', approach: 'Заход на посадку' },
      ...{ landing: 'Посадка', taxiIn: 'Руление после посадки', parked: 'На стоянке' },
    },
    events: {
      ...{ offBlocks: 'Уход со стоянки', takeoff: 'Взлёт', cruise: 'Крейсер' },
      ...{ descent: 'Начало снижения', landing: 'Посадка', onBlocks: 'Прибытие на стоянку' },
    },
  },
  en: {
    ...{ replay: 'Flight replay', play: 'Play', pause: 'Pause', restart: 'Restart' },
    ...{ close: 'Close', loading: 'Loading the record of the flight…' },
    slider: 'Moment of the flight',
    down: 'The record of the flight is not available now. Please try later.',
    source: 'The track is recorded from VATSIM data, times in UTC. A dashed part has no data.',
    map: (route) => `Map of the track ${route}`,
    ...{ time: 'Time UTC', phase: 'Phase', altitude: 'Altitude', speed: 'Speed' },
    ...{ distance: 'Flown', feet: 'ft', knots: 'kt', miles: 'NM' },
    phases: {
      ...{ unknown: 'No data', gate: 'At the stand', pushback: 'Pushback' },
      ...{ taxiOut: 'Taxiing out', takeoff: 'Take-off', climb: 'Climb' },
      ...{ cruise: 'Cruise', descent: 'Descent', approach: 'Approach' },
      ...{ landing: 'Landing', taxiIn: 'Taxiing in', parked: 'At the stand' },
    },
    events: {
      ...{ offBlocks: 'Off blocks', takeoff: 'Take-off', cruise: 'Cruise' },
      ...{ descent: 'Start of descent', landing: 'Landing', onBlocks: 'On blocks' },
    },
  },
  it: {
    ...{ replay: 'Rivedi il volo', play: 'Guarda', pause: 'Pausa', restart: 'Dall’inizio' },
    ...{ close: 'Chiudi', loading: 'Caricamento della registrazione…' },
    slider: 'Momento del volo',
    down: 'La registrazione del volo non è disponibile ora. Riprova più tardi.',
    source: 'Percorso registrato dai dati VATSIM, orari UTC. Il tratteggio indica dati mancanti.',
    map: (route) => `Mappa del percorso ${route}`,
    ...{ time: 'Ora UTC', phase: 'Fase', altitude: 'Quota', speed: 'Velocità' },
    ...{ distance: 'Percorso', feet: 'ft', knots: 'kt', miles: 'NM' },
    phases: {
      ...{ unknown: 'Nessun dato', gate: 'Allo stand', pushback: 'Pushback' },
      ...{ taxiOut: 'Rullaggio in partenza', takeoff: 'Decollo', climb: 'Salita' },
      ...{ cruise: 'Crociera', descent: 'Discesa', approach: 'Avvicinamento' },
      ...{ landing: 'Atterraggio', taxiIn: 'Rullaggio in arrivo', parked: 'Allo stand' },
    },
    events: {
      ...{ offBlocks: 'Uscita dallo stand', takeoff: 'Decollo', cruise: 'Crociera' },
      ...{ descent: 'Inizio discesa', landing: 'Atterraggio', onBlocks: 'Arrivo allo stand' },
    },
  },
};
