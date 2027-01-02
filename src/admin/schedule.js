import { aircraftName, aircraftTypes } from '../data/aircraft-types.js';
import { flightTime } from '../data/airframe-words.js';
import { manualArrivalWindow } from '../flight-lifecycle/manual-arrival.js';
import { confirm } from './confirm.js';
import { language, note } from './copy.js';
import { creditStatusButton, creditStatusText } from './credit-status.js';
import { createPlanner } from './schedule-planner.js';

const text = {
  ru: {
    draft: 'Черновик',
    scheduled: 'Запланирован',
    published: 'Опубликован',
    departed: 'В полёте',
    completed: 'Завершён',
    cancelled: 'Отменён',
    edit: 'Изменить',
    publish: 'Опубликовать',
    cancel: 'Отменить рейс',
    complete: 'Завершить',
    remove: 'Удалить',
    withdraw: 'Снять с публикации',
    prepare: 'Подготовка',
    onward: 'Следующий участок',
    goesOn: (route, time) => `Продолжение рейса ${route}, стоянка ${time}`,
    aboard: 'Кто на борту',
    tickets: 'Билетов',
    back: 'Вернуться',
    save: {
      title: 'Замена воздушного судна',
      lead: ({ flight, from, to }) => `Рейс ${flight}. ${from} заменяется на ${to}.`,
      rows: ['Билетов к переоформлению', 'С изменением места', 'С изменением класса обслуживания'],
      lost: 'Билетов к отмене из-за нехватки мест',
      end: 'Пассажирам будут оформлены новые билеты без доплаты. Уведомление о замене поступит по каналам, которые подключил пассажир: браузер, почта, Telegram.',
      sure: 'Подтвердить замену',
    },
    time: {
      title: 'Изменение времени вылета',
      lead: ({ flight }) => `Рейс ${flight}.`,
      rows: ['Новое время вылета', 'Прежнее время вылета'],
      end: 'Билеты и места сохраняются. Уведомление о новом времени поступит по каналам, которые подключил пассажир: браузер, почта, Telegram.',
      sure: 'Подтвердить время',
    },
    empty: {
      title: 'Отмена рейса',
      end: 'Билетов на этот рейс нет. Пассажиры увидят, что он отменён. Восстановить отменённый рейс нельзя.',
      sure: 'Отменить рейс',
    },
    completion: {
      title: 'Завершение рейса',
      rows: ['Начало рейса', 'Билетов'],
      moment: 'Время прилёта, UTC',
      estimated: 'Ориентировочный прилёт',
      arrivalRange: (from, to) => 'Допустимый диапазон: ' + from + ' — ' + to + '.',
      end: 'Рейс будет завершён сразу. Часы начислятся сразу по указанному времени прилёта. Если фактическое начало неизвестно, используется плановое время. Если текущее время вне допустимого диапазона, укажите дату и время прилёта. Изменить это потом нельзя.',
      sure: 'Завершить рейс',
    },
    removal: {
      title: 'Удаление рейса',
      end: 'Рейс исчезнет из «Моих рейсов» вместе с подготовкой. Билеты и часы пассажиров не изменятся. Вернуть его нельзя.',
      sure: 'Удалить рейс',
    },
    end: {
      title: 'Отмена рейса',
      lead: ({ flight }) => `Рейс ${flight}.`,
      lost: 'Билетов к отмене',
      end: 'Все билеты на этот рейс будут отменены. Уведомление об отмене поступит по каналам, которые подключил пассажир. Восстановить отменённый рейс нельзя.',
      sure: 'Отменить рейс',
    },
  },
  en: {
    draft: 'Draft',
    scheduled: 'Scheduled',
    published: 'Published',
    departed: 'In flight',
    completed: 'Completed',
    cancelled: 'Cancelled',
    edit: 'Edit',
    publish: 'Publish',
    cancel: 'Cancel flight',
    complete: 'Complete',
    remove: 'Delete',
    withdraw: 'Withdraw',
    prepare: 'Prepare',
    onward: 'Next leg',
    goesOn: (route, time) => `Goes on from ${route}, ${time} on the ground`,
    aboard: 'Who is on board',
    tickets: 'Tickets',
    back: 'Go back',
    save: {
      title: 'Change of aircraft',
      lead: ({ flight, from, to }) => `Flight ${flight}. ${from} is replaced by ${to}.`,
      rows: ['Tickets to be reissued', 'With a change of seat', 'With a change of travel class'],
      lost: 'Tickets to be cancelled for lack of seats',
      end: 'Passengers will be issued new tickets at no extra cost. They will be notified through the channels they have turned on: browser, email, Telegram.',
      sure: 'Confirm the change',
    },
    time: {
      title: 'New departure time',
      lead: ({ flight }) => `Flight ${flight}.`,
      rows: ['New departure time', 'Former departure time'],
      end: 'Tickets and seats are kept. Passengers will be notified of the new time through the channels they have turned on: browser, email, Telegram.',
      sure: 'Confirm the time',
    },
    empty: {
      title: 'Flight cancellation',
      end: 'This flight has no tickets. Passengers will see that it is cancelled. A cancelled flight cannot be restored.',
      sure: 'Cancel the flight',
    },
    completion: {
      title: 'Completion of the flight',
      rows: ['Flight start', 'Tickets'],
      moment: 'Arrival time, UTC',
      estimated: 'Estimated arrival',
      arrivalRange: (from, to) => 'Allowed range: ' + from + ' to ' + to + '.',
      end: 'The flight will be completed immediately. Hours are credited immediately using the specified arrival. If the actual start is unknown, the scheduled departure is used. If the current time is outside the allowed range, enter the arrival date and time. This cannot be changed later.',
      sure: 'Complete the flight',
    },
    removal: {
      title: 'Deletion of the flight',
      end: 'The flight and its preparation leave “My flights”. Tickets and hours of the passengers do not change. It cannot be brought back.',
      sure: 'Delete the flight',
    },
    end: {
      title: 'Flight cancellation',
      lead: ({ flight }) => `Flight ${flight}.`,
      lost: 'Tickets to be cancelled',
      end: 'All tickets for this flight will be cancelled. Passengers will be notified through the channels they have turned on. A cancelled flight cannot be restored.',
      sure: 'Cancel the flight',
    },
  },
  it: {
    draft: 'Bozza',
    scheduled: 'Pianificato',
    published: 'Pubblicato',
    departed: 'In volo',
    completed: 'Completato',
    cancelled: 'Cancellato',
    edit: 'Modifica',
    publish: 'Pubblica',
    cancel: 'Cancella volo',
    complete: 'Completa',
    remove: 'Elimina',
    withdraw: 'Ritira',
    prepare: 'Prepara',
    onward: 'Prossima tratta',
    goesOn: (route, time) => `Prosegue da ${route}, a terra ${time}`,
    aboard: 'Chi è a bordo',
    tickets: 'Biglietti',
    back: 'Indietro',
    save: {
      title: 'Cambio di aeromobile',
      lead: ({ flight, from, to }) => `Volo ${flight}. ${from} viene sostituito con ${to}.`,
      rows: ['Biglietti da riemettere', 'Con cambio di posto', 'Con cambio di classe'],
      lost: 'Biglietti da annullare per mancanza di posti',
      end: 'Ai passeggeri saranno emessi nuovi biglietti senza costi aggiuntivi. L’avviso arriverà sui canali attivati dal passeggero: browser, email, Telegram.',
      sure: 'Conferma il cambio',
    },
    time: {
      title: 'Nuovo orario di partenza',
      lead: ({ flight }) => `Volo ${flight}.`,
      rows: ['Nuovo orario di partenza', 'Orario precedente'],
      end: 'Biglietti e posti restano validi. L’avviso del nuovo orario arriverà sui canali attivati dal passeggero: browser, email, Telegram.',
      sure: 'Conferma l’orario',
    },
    empty: {
      title: 'Cancellazione del volo',
      end: 'Questo volo non ha biglietti. I passeggeri vedranno che è cancellato. Un volo cancellato non si può ripristinare.',
      sure: 'Cancella il volo',
    },
    completion: {
      title: 'Completamento del volo',
      rows: ['Inizio del volo', 'Biglietti'],
      moment: 'Orario di arrivo, UTC',
      estimated: 'Arrivo stimato',
      arrivalRange: (from, to) => 'Intervallo valido: da ' + from + ' a ' + to + '.',
      end: 'Il volo sarà completato subito. Le ore saranno accreditate subito in base all’orario di arrivo indicato. Se l’inizio effettivo è ignoto, si usa la partenza prevista. Se l’ora corrente è fuori dall’intervallo consentito, indica la data e l’ora di arrivo. Dopo non si può cambiare.',
      sure: 'Completa il volo',
    },
    removal: {
      title: 'Eliminazione del volo',
      end: 'Il volo e la sua preparazione spariscono da «I miei voli». Biglietti e ore dei passeggeri non cambiano. Non si può recuperare.',
      sure: 'Elimina il volo',
    },
    end: {
      title: 'Cancellazione del volo',
      lead: ({ flight }) => `Volo ${flight}.`,
      lost: 'Biglietti da annullare',
      end: 'Tutti i biglietti per questo volo saranno annullati. L’avviso arriverà sui canali attivati dal passeggero. Un volo cancellato non si può ripristinare.',
      sure: 'Cancella il volo',
    },
  },
};
// What the owner may do with a flight in each state (DA-FR-336). A flight with tickets is not
// withdrawn; an observed flight cannot be cancelled, but can be completed (DA-FR-332).
const actionsOf = {
  draft: ['edit', 'publish', 'prepare', 'onward', 'complete', 'remove'],
  scheduled: ['edit', 'publish', 'prepare', 'onward', 'complete', 'cancel', 'remove'],
  published: ['edit', 'prepare', 'onward', 'withdraw', 'complete', 'cancel'],
  departed: ['onward', 'complete', 'cancel'],
  completed: ['remove'],
  cancelled: ['remove'],
};
const allowed = (flight) => (name) =>
  !(flight.tickets && name === 'withdraw') && !(flight.flying && name === 'cancel');
const finished = ({ status }) => ['completed', 'cancelled'].includes(status);
const stamp = (time) => new Date(time).toISOString();
const when = (time) =>
  new Intl.DateTimeFormat(language(), {
    dateStyle: 'long',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'UTC',
  }).format(time) + ' UTC';
const MINUTE = 60_000;
const TURNAROUND = 60 * MINUTE;
const STEP = 5 * MINUTE;

// The flight after which the pilot goes on from the same airport within a day (DA-FR-216).
function flightBefore(flight, flights) {
  const [last] = flights
    .filter(
      (other) =>
        other.id !== flight.id &&
        other.status !== 'cancelled' &&
        other.arrival === flight.departure &&
        other.arrivesAt <= flight.departsAt &&
        flight.departsAt - other.arrivesAt <= 24 * 60 * MINUTE,
    )
    .toSorted((a, b) => b.arrivesAt - a.arrivesAt);
  return last;
}

const element = (tag, className, content) => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
};

// «Мои рейсы»: the owner's flight planner (DA-UC-48, DA-UC-49).
export function createSchedule(
  card,
  send,
  {
    showAboard,
    canSeeAboard,
    prepare,
    changed,
    readCreditProgress,
    canSeeCreditProgress = () => false,
    canUsePlanner = () => false,
    templatesApi,
    previewApi,
  },
) {
  const find = (name) => card.querySelector('[data-schedule-' + name + ']');
  const [form, list, add, status, back] = ['form', 'list', 'add', 'status', 'back'].map(find);
  const field = form.elements;
  let flights = [];
  let loadedOnce = false;
  let editing = '';
  // Grows with every answer of the service, so that an older list never replaces a newer one.
  let version = 0;
  const creditResults = new Map();
  field.aircraft.append(
    ...Object.entries(aircraftTypes).map(([code, name]) => new Option(name + ' · ' + code, code)),
  );

  // The type follows the aircraft, and another type takes the aircraft off (DA-FR-203).
  let fleet = [];
  field.airframe.addEventListener('change', () => {
    const item = fleet.find(({ id }) => id === field.airframe.value);
    if (item) chooseType(item.aircraft);
  });
  field.aircraft.addEventListener('change', () => {
    const item = fleet.find(({ id }) => id === field.airframe.value);
    if (item && item.aircraft !== field.aircraft.value) field.airframe.value = '';
  });

  // A type saved by its code only is kept, not replaced by the first of the list.
  function chooseType(code) {
    if (![...field.aircraft.options].some(({ value }) => value === code))
      field.aircraft.append(new Option(code, code));
    field.aircraft.value = code;
  }

  const readInput = () => {
    const value = Object.fromEntries(new FormData(form));
    if (editing) value.id = editing;
    return value;
  };
  const planner = createPlanner(card, {
    form,
    canUse: canUsePlanner,
    templatesApi,
    previewApi,
    canPreview: () =>
      !editing ||
      flights.some(
        (flight) =>
          flight.id === editing &&
          ['draft', 'scheduled'].includes(flight.status) &&
          !flight.wasPublic &&
          !flight.filedAt &&
          !flight.flight,
      ),
    input: readInput,
    apply(item) {
      if (!form.hidden) return;
      open();
      for (const key of ['departure', 'arrival', 'callsign', 'note', 'time'])
        field[key].value = item[key] ?? '';
      chooseType(item.aircraft);
      field.date.value = '';
      field.airframe.value = '';
      field.status.value = 'draft';
      planner.invalidate();
      planner.render();
    },
  });
  function close() {
    editing = '';
    form.hidden = true;
    add.hidden = false;
    planner.invalidate();
    planner.render();
  }

  function open(flight) {
    form.reset();
    editing = flight?.id ?? '';
    if (flight) {
      chooseType(flight.aircraft);
      for (const name of ['departure', 'arrival', 'callsign', 'note', 'status'])
        field[name].value = flight[name];
      field.airframe.value = flight.airframe ?? '';
      field.date.value = stamp(flight.departsAt).slice(0, 10);
      field.time.value = stamp(flight.departsAt).slice(11, 16);
    }
    note(status, '');
    form.hidden = false;
    add.hidden = true;
    field.date.focus();
    planner.invalidate();
    planner.render();
  }

  function ask(action, input, { tickets, moved, otherClass, cancelled }) {
    const labels = text[language()];
    const known = flights.find(({ id }) => id === input.id);
    const time = action === 'save' ? Date.parse(`${input.date}T${input.time}Z`) : known.departsAt;
    // Without another aircraft the service asks about the new time only (DA-FR-198).
    const words = labels[action === 'save' && moved === undefined ? 'time' : action];
    const route = `${known.departure} → ${known.arrival}`;
    const times = [
      [labels.time.rows[0], when(time)],
      [labels.time.rows[1], when(known.departsAt)],
    ];
    const facts = {
      [labels.time.title]: [...times, [labels.tickets, tickets]],
      [labels.end.title]: [[labels.end.lost, tickets]],
      [labels.save.title]: [
        ...(time === known.departsAt ? [] : times),
        [labels.save.rows[0], tickets - cancelled],
        [labels.save.rows[1], moved],
        [labels.save.rows[2], otherClass],
        [labels.save.lost, cancelled],
      ],
    };
    return confirm({
      ...words,
      lead: words.lead({
        flight: words === labels.time ? route : `${route}, ${when(time)}`,
        from: aircraftName(known.aircraft),
        to: aircraftName(input.aircraft),
      }),
      facts: facts[words.title],
      back: labels.back,
    });
  }

  // What cannot be taken back is asked in a window that names the consequences (DA-FR-336).
  function warn(name, { departure, arrival, departsAt, departedAt, arrivesAt, tickets = 0 }) {
    const labels = text[language()];
    const { rows, moment, arrivalRange, estimated, ...words } = labels[name];
    const prompt = {
      ...words,
      lead: labels.end.lead({ flight: `${departure} → ${arrival}, ${when(departsAt)}` }),
      back: labels.back,
    };
    if (name !== 'completion') return confirm(prompt);

    const start = departedAt || departsAt;
    const estimate = arrivesAt + (start - departsAt);
    const now = Date.now();
    const window = manualArrivalWindow(start, now, estimate);
    return confirm({
      ...prompt,
      facts: [
        [rows[0], when(start)],
        ...(Number.isFinite(estimate) ? [[estimated, when(estimate)]] : []),
        [rows[1], tickets],
      ],
      moment: { ...window, label: moment, hint: arrivalRange(when(window.min), when(window.max)) },
    });
  }

  async function run(action, input, done) {
    let question = null;
    version += 1;
    card.inert = true;
    try {
      const result = await send({ action, ...input });
      flights = result.flights;
      loadedOnce = true;
      if (action === 'save' || input.id === editing) close();
      note(
        status,
        result.away
          ? 'scheduleAway'
          : result.overlap
            ? 'scheduleOverlap'
            : result.lost
              ? 'scheduleLost'
              : done,
        result,
      );
      render();
      return true;
    } catch (error) {
      if (error.message !== 'confirm') {
        note(status, scheduleErrors[error.message] ?? 'saveFailed', error.details);
        return false;
      }
      question = error.details;
      // The number at the flight may be an old one.
      flights = flights.map((flight) =>
        flight.id === input.id ? { ...flight, tickets: question.tickets } : flight,
      );
      render();
      note(status, '');
    } finally {
      card.inert = false;
    }
    if (await ask(action, input, question))
      return run(action, { ...input, confirmed: question.tickets }, done);
    if (action === 'save') form.querySelector('[type=submit]').focus();
    return false;
  }

  // A route that is ready to be planned; the owner completes the form and saves (DA-FR-214, 216).
  function plan(route) {
    open();
    for (const name of ['departure', 'arrival', 'date', 'time'])
      field[name].value = route[name] ?? '';
    if (route.aircraft) chooseType(route.aircraft);
    field.airframe.value = route.airframe ?? '';
    planner.invalidate();
    card.scrollIntoView({ block: 'start' });
    const empty = ['date', 'departure', 'arrival'].find((name) => !field[name].value);
    field[empty ?? 'date'].focus({ preventScroll: true });
  }

  // Credit checks are deliberately on demand, not part of the one-minute planner refresh.
  function updateCreditRow(id) {
    const row = [...list.children].find((item) => item.dataset.flight === id);
    const target = row?.querySelector('[data-credit-progress]');
    if (target) target.textContent = creditStatusText(creditResults.get(id), language());
  }

  async function checkCredit(flight) {
    if (!canSeeCreditProgress() || !readCreditProgress || flight.status !== 'completed') return;
    if (creditResults.get(flight.id)?.loading) return;
    const entry = { loading: true };
    creditResults.set(flight.id, entry);
    updateCreditRow(flight.id);
    try {
      entry.data = await readCreditProgress(flight.id);
    } catch {
      entry.data = null;
    } finally {
      entry.loading = false;
      if (creditResults.get(flight.id) === entry && canSeeCreditProgress())
        updateCreditRow(flight.id);
    }
  }

  const act = {
    edit: open,
    onward({ arrival, aircraft, airframe, arrivesAt }) {
      const ready = stamp(Math.ceil((arrivesAt + TURNAROUND) / STEP) * STEP);
      plan({
        ...{ departure: arrival, aircraft, airframe },
        ...{ date: ready.slice(0, 10), time: ready.slice(11, 16) },
      });
    },
    publish: (flight) => restate(flight, 'published'),
    withdraw: (flight) => restate(flight, 'draft'),
    cancel: async (flight) => {
      const { id, tickets } = flight;
      const sure = tickets ? await ask('end', { id }, { tickets }) : await warn('empty', flight);
      return sure && run('end', { id, status: 'cancelled', confirmed: tickets }, 'saved');
    },
    complete: async (flight) => {
      const answer = await warn('completion', flight);
      const landed = answer?.time ? { blockOnAt: answer.time } : {};
      if (!answer) return false;
      const saved = await run('end', { id: flight.id, status: 'completed', ...landed }, 'saved');
      const completed = saved && flights.find(({ id }) => id === flight.id);
      if (completed) void checkCredit(completed);
      return saved;
    },
    remove: async (flight) =>
      (await warn('removal', flight)) && run('remove', { id: flight.id }, 'saved'),
  };

  function restate(flight, state) {
    const [date, time] = [
      stamp(flight.departsAt).slice(0, 10),
      stamp(flight.departsAt).slice(11, 16),
    ];
    return run('save', { ...flight, status: state, date, time }, 'saved');
  }

  function button(name, flight, labels) {
    const label = name === 'credit' ? creditStatusButton(language()) : labels[name];
    const node = element('button', 'button', label);
    node.type = 'button';
    node.dataset.action = name;
    const route = flight.departure + ' → ' + flight.arrival;
    node.setAttribute('aria-label', label + ': ' + route);
    node.addEventListener('click', async () => {
      if (name === 'aboard') return showAboard(flight.id);
      if (name === 'prepare') return prepare(flight.id, node);
      if (name === 'credit') return checkCredit(flight);
      if ((await act[name](flight)) && !add.hidden) add.focus();
    });
    return node;
  }

  function render() {
    planner.render();
    const labels = text[language()];
    const day = new Intl.DateTimeFormat(language(), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const coming = flights.filter((flight) => !finished(flight));
    const past = flights.filter(finished).reverse();
    for (const id of creditResults.keys())
      if (!past.some((flight) => flight.id === id && flight.status === 'completed'))
        creditResults.delete(id);
    list.replaceChildren(
      ...[...coming, ...past].map((flight) => {
        const { departsAt, departure, arrival, aircraft, callsign, status: state } = flight;
        const row = element('li', 'plan', '');
        row.dataset.state = state;
        row.dataset.flight = flight.id;
        const when = day.format(departsAt) + ' · ' + stamp(departsAt).slice(11, 16) + ' UTC';
        const before = flightBefore(flight, flights);
        const extra = [aircraftName(aircraft), flight.registration, callsign, flight.note];
        const buttons = element('div', 'admin-buttons', '');
        const credit = state === 'completed' && canSeeCreditProgress();
        const names = [
          ...(credit ? ['credit'] : []),
          ...actionsOf[state].filter(allowed(flight)),
          ...(flight.tickets && canSeeAboard() ? ['aboard'] : []),
        ];
        buttons.append(...names.map((name) => button(name, flight, labels)));
        const sold = flight.tickets ? `${labels.tickets}: ${flight.tickets}` : '';
        const progress = credit
          ? element('span', 'plan-type', creditStatusText(creditResults.get(flight.id), language()))
          : null;
        if (progress) {
          progress.dataset.creditProgress = '';
          progress.setAttribute('role', 'status');
        }
        row.append(
          element('span', 'plan-time', when),
          element('span', 'plan-state', labels[state]),
          element('strong', 'plan-route', departure + ' → ' + arrival),
          element('span', 'plan-type', extra.filter(Boolean).join(' · ')),
          ...(before
            ? [
                element(
                  'span',
                  'plan-type',
                  labels.goesOn(
                    `${before.departure} → ${before.arrival}`,
                    flightTime(departsAt - before.arrivesAt, language()),
                  ),
                ),
              ]
            : []),
          ...(sold ? [element('strong', 'plan-tickets', sold)] : []),
          ...(progress ? [progress] : []),
          buttons,
        );
        return row;
      }),
    );
    if (!flights.length && !status.dataset.note) note(status, 'scheduleEmpty');
    else if (flights.length && status.dataset.note === 'scheduleEmpty') note(status, '');
    if (loadedOnce) changed(flights);
  }

  add.addEventListener('click', () => open());
  back.addEventListener('click', () => {
    close();
    note(status, '');
    add.focus();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = readInput();
    if (await run('save', input, 'saved')) add.focus();
  });

  return {
    render,
    plan,
    resetPlanner: () => planner.reset(),
    wait() {
      creditResults.clear();
      planner.reset();
      flights = [];
      loadedOnce = false;
      card.inert = false;
      close();
      note(status, 'loading');
      list.replaceChildren();
    },
    show(loaded) {
      version += 1;
      flights = loaded;
      loadedOnce = true;
      note(status, '');
      render();
    },
    setFleet(aircraft) {
      fleet = aircraft;
      const chosen = field.airframe.value;
      const options = fleet
        .filter(({ state, id }) => state !== 'stored' || id === chosen)
        .map(({ id, registration, aircraft: code }) => new Option(`${registration} · ${code}`, id));
      field.airframe.replaceChildren(field.airframe.options[0], ...options);
      field.airframe.value = chosen;
      planner.render();
    },
    fail: () => note(status, 'partDown'),
    // The list follows the flights by itself (DA-FR-336): the form, an open window and the place of
    // the keyboard stay as they are.
    async refresh(read) {
      const before = version;
      const { flights: loaded } = await read();
      const busy = version !== before || card.inert || document.querySelector('dialog[open]');
      if (busy) return false;
      if (JSON.stringify(loaded) === JSON.stringify(flights)) return true;
      flights = loaded;
      const focused = list.contains(document.activeElement) ? document.activeElement : null;
      const { flight } = focused?.closest('[data-flight]')?.dataset ?? {};
      render();
      if (!focused) return true;
      const row = [...list.children].find((item) => item.dataset.flight === flight);
      const same = row?.querySelector(`[data-action="${focused.dataset.action}"]`);
      (same ?? row?.querySelector('button') ?? add).focus({ preventScroll: true });
      return true;
    },
  };
}

const scheduleErrors = {
  time: 'scheduleTime',
  airport: 'scheduleAirport',
  sameAirport: 'scheduleSame',
  aircraft: 'scheduleAircraft',
  callsign: 'scheduleCallsign',
  past: 'schedulePast',
  closed: 'scheduleClosed',
  notFound: 'scheduleClosed',
  full: 'scheduleFull',
  sold: 'scheduleSold',
  soldRoute: 'scheduleSoldRoute',
  airframe: 'scheduleAirframe',
  stored: 'scheduleStored',
  airframeType: 'scheduleAirframeType',
  filedType: 'scheduleFiledType',
  flying: 'scheduleFlying',
  departed: 'scheduleFlying',
  published: 'schedulePublished',
  crediting: 'scheduleCrediting',
  arrival: 'scheduleArrival',
};
