import { aircraftName, aircraftTypes } from '../data/aircraft-types.js';
import { flightTime } from '../data/airframe-words.js';
import { confirm } from './confirm.js';
import { language, note } from './copy.js';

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
    sure: 'Точно?',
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
    sure: 'Are you sure?',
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
    sure: 'Confermi?',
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
    end: {
      title: 'Cancellazione del volo',
      lead: ({ flight }) => `Volo ${flight}.`,
      lost: 'Biglietti da annullare',
      end: 'Tutti i biglietti per questo volo saranno annullati. L’avviso arriverà sui canali attivati dal passeggero. Un volo cancellato non si può ripristinare.',
      sure: 'Cancella il volo',
    },
  },
};
const actionsOf = {
  draft: ['edit', 'publish', 'prepare', 'onward', 'remove'],
  scheduled: ['edit', 'publish', 'prepare', 'onward', 'cancel', 'remove'],
  published: ['edit', 'prepare', 'onward', 'cancel', 'remove'],
  departed: ['onward', 'complete', 'cancel'],
  completed: ['remove'],
  cancelled: ['remove'],
};
const CONFIRMED = ['cancel', 'complete', 'remove'];
const finished = ({ status }) => ['completed', 'cancelled'].includes(status);
const stamp = (time) => new Date(time).toISOString();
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
export function createSchedule(card, send, { showAboard, prepare, changed }) {
  const find = (name) => card.querySelector('[data-schedule-' + name + ']');
  const [form, list, add, status, back] = ['form', 'list', 'add', 'status', 'back'].map(find);
  const field = form.elements;
  let flights = [];
  let editing = '';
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

  function close() {
    editing = '';
    form.hidden = true;
    add.hidden = false;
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
  }

  function ask(action, input, { tickets, moved, otherClass, cancelled }) {
    const labels = text[language()];
    const known = flights.find(({ id }) => id === input.id);
    const time = action === 'save' ? Date.parse(`${input.date}T${input.time}Z`) : known.departsAt;
    // Without another aircraft the service asks about the new time only (DA-FR-198).
    const words = labels[action === 'save' && moved === undefined ? 'time' : action];
    const format = new Intl.DateTimeFormat(language(), {
      dateStyle: 'long',
      timeStyle: 'short',
      hourCycle: 'h23',
      timeZone: 'UTC',
    });
    const when = (value) => format.format(value) + ' UTC';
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

  async function run(action, input, done) {
    let question = null;
    card.inert = true;
    try {
      const result = await send({ action, ...input });
      flights = result.flights;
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
    card.scrollIntoView({ block: 'start' });
    const empty = ['date', 'departure', 'arrival'].find((name) => !field[name].value);
    field[empty ?? 'date'].focus({ preventScroll: true });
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
    publish: (flight) =>
      run(
        'save',
        {
          ...flight,
          status: 'published',
          date: stamp(flight.departsAt).slice(0, 10),
          time: stamp(flight.departsAt).slice(11, 16),
        },
        'saved',
      ),
    cancel: async ({ id, tickets }) =>
      (!tickets || (await ask('end', { id }, { tickets }))) &&
      run('end', { id, status: 'cancelled', confirmed: tickets }, 'saved'),
    complete: ({ id }) => run('end', { id, status: 'completed' }, 'saved'),
    remove: ({ id }) => run('remove', { id }, 'saved'),
  };

  function button(name, flight, labels) {
    const node = element('button', 'button', labels[name]);
    node.type = 'button';
    const route = flight.departure + ' → ' + flight.arrival;
    node.setAttribute('aria-label', labels[name] + ': ' + route);
    node.addEventListener('click', async () => {
      if (name === 'aboard') return showAboard(flight.id);
      if (name === 'prepare') return prepare(flight.id, node);
      // The second press confirms what cannot be taken back; tickets are named in a window.
      const asks = name === 'cancel' && flight.tickets;
      if (CONFIRMED.includes(name) && !asks && !node.dataset.sure) {
        node.dataset.sure = 'true';
        node.textContent = labels.sure;
        node.setAttribute('aria-label', labels[name] + ': ' + route + '. ' + labels.sure);
        node.addEventListener('blur', render, { once: true });
        return;
      }
      if ((await act[name](flight)) && !add.hidden) add.focus();
    });
    return node;
  }

  function render() {
    const labels = text[language()];
    const day = new Intl.DateTimeFormat(language(), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const coming = flights.filter((flight) => !finished(flight));
    const past = flights.filter(finished).reverse();
    list.replaceChildren(
      ...[...coming, ...past].map((flight) => {
        const { departsAt, departure, arrival, aircraft, callsign, status: state } = flight;
        const row = element('li', 'plan', '');
        row.dataset.state = state;
        const when = day.format(departsAt) + ' · ' + stamp(departsAt).slice(11, 16) + ' UTC';
        const before = flightBefore(flight, flights);
        const extra = [aircraftName(aircraft), flight.registration, callsign, flight.note];
        const buttons = element('div', 'admin-buttons', '');
        const names = [...actionsOf[state], ...(flight.tickets ? ['aboard'] : [])];
        buttons.append(...names.map((name) => button(name, flight, labels)));
        const sold = flight.tickets ? `${labels.tickets}: ${flight.tickets}` : '';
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
          buttons,
        );
        return row;
      }),
    );
    if (!flights.length && !status.dataset.note) note(status, 'scheduleEmpty');
    else if (flights.length && status.dataset.note === 'scheduleEmpty') note(status, '');
    changed(flights);
  }

  add.addEventListener('click', () => open());
  back.addEventListener('click', () => {
    close();
    note(status, '');
    add.focus();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(form));
    if (editing) input.id = editing;
    if (await run('save', input, 'saved')) add.focus();
  });

  return {
    render,
    plan,
    wait() {
      flights = [];
      close();
      note(status, 'loading');
      list.replaceChildren();
    },
    show(loaded) {
      flights = loaded;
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
    },
    fail: () => note(status, 'partDown'),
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
};
