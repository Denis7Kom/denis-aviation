import { language, note } from './copy.js';

// Types a visitor can meet on the site; the service checks the code again (DA-FR-183).
export const aircraftTypes = {
  A318: 'Airbus A318',
  A319: 'Airbus A319',
  A320: 'Airbus A320',
  A20N: 'Airbus A320neo',
  A321: 'Airbus A321',
  A21N: 'Airbus A321neo',
  A332: 'Airbus A330-200',
  A333: 'Airbus A330-300',
  A338: 'Airbus A330-800',
  A339: 'Airbus A330-900',
  A342: 'Airbus A340-200',
  A343: 'Airbus A340-300',
  A345: 'Airbus A340-500',
  A346: 'Airbus A340-600',
  A359: 'Airbus A350-900',
  A35K: 'Airbus A350-1000',
  A388: 'Airbus A380-800',
  BCS1: 'Airbus A220-100',
  BCS3: 'Airbus A220-300',
  B736: 'Boeing 737-600',
  B737: 'Boeing 737-700',
  B738: 'Boeing 737-800',
  B739: 'Boeing 737-900',
  B37M: 'Boeing 737 MAX 7',
  B38M: 'Boeing 737 MAX 8',
  B39M: 'Boeing 737 MAX 9',
  B744: 'Boeing 747-400',
  B748: 'Boeing 747-8',
  B752: 'Boeing 757-200',
  B753: 'Boeing 757-300',
  B772: 'Boeing 777-200',
  B77L: 'Boeing 777-200LR',
  B773: 'Boeing 777-300',
  B77W: 'Boeing 777-300ER',
  B788: 'Boeing 787-8',
  B789: 'Boeing 787-9',
  B78X: 'Boeing 787-10',
  MD11: 'McDonnell Douglas MD-11',
  E170: 'Embraer E170',
  E190: 'Embraer E190',
  E195: 'Embraer E195',
  E290: 'Embraer E190-E2',
  E295: 'Embraer E195-E2',
  CRJ7: 'Bombardier CRJ700',
  CRJ9: 'Bombardier CRJ900',
  C172: 'Cessna 172',
  C208: 'Cessna 208 Caravan',
};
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
    aboard: 'Кто на борту',
    tickets: 'Билетов',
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
    aboard: 'Who is on board',
    tickets: 'Tickets',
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
    aboard: 'Chi è a bordo',
    tickets: 'Biglietti',
  },
};
const actionsOf = {
  draft: ['edit', 'publish', 'remove'],
  scheduled: ['edit', 'publish', 'cancel', 'remove'],
  published: ['edit', 'cancel', 'remove'],
  departed: ['complete', 'cancel'],
  completed: ['remove'],
  cancelled: ['remove'],
};
const CONFIRMED = ['cancel', 'complete', 'remove'];
const finished = ({ status }) => ['completed', 'cancelled'].includes(status);
const stamp = (time) => new Date(time).toISOString();

const element = (tag, className, content) => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
};

// «Мои рейсы»: the owner's flight planner (DA-UC-48, DA-UC-49).
export function createSchedule(card, send, showAboard) {
  const find = (name) => card.querySelector('[data-schedule-' + name + ']');
  const [form, list, add, status, back] = ['form', 'list', 'add', 'status', 'back'].map(find);
  const field = form.elements;
  let flights = [];
  let editing = '';
  // The number of tickets named to the owner for the values that are in the form now.
  let asked = null;
  field.aircraft.append(
    ...Object.entries(aircraftTypes).map(([code, name]) => new Option(name + ' · ' + code, code)),
  );

  function close() {
    editing = '';
    asked = null;
    form.hidden = true;
    add.hidden = false;
  }

  function open(flight) {
    form.reset();
    editing = flight?.id ?? '';
    if (flight) {
      // A type saved by its code only is kept, not replaced by the first of the list.
      if (!Object.hasOwn(aircraftTypes, flight.aircraft))
        field.aircraft.append(new Option(flight.aircraft, flight.aircraft));
      for (const name of ['departure', 'arrival', 'aircraft', 'callsign', 'note', 'status'])
        field[name].value = flight[name];
      field.date.value = stamp(flight.departsAt).slice(0, 10);
      field.time.value = stamp(flight.departsAt).slice(11, 16);
    }
    note(status, '');
    form.hidden = false;
    add.hidden = true;
    field.date.focus();
  }

  async function run(action, input, done) {
    card.inert = true;
    try {
      const result = await send({ action, ...input });
      flights = result.flights;
      if (action === 'save' || input.id === editing) close();
      note(status, result.overlap ? 'scheduleOverlap' : done);
      render();
      return true;
    } catch (error) {
      const tickets = error.details?.tickets;
      if (error.message === 'confirm' && action === 'save') {
        asked = tickets;
        note(status, 'scheduleConfirmType', error.details);
        return false;
      }
      if (error.message === 'confirm') {
        // A ticket was bought meanwhile: the number at the flight is a new one.
        flights = flights.map((flight) =>
          flight.id === input.id ? { ...flight, tickets } : flight,
        );
        render();
      }
      note(status, scheduleErrors[error.message] ?? 'saveFailed', error.details);
      return false;
    } finally {
      card.inert = false;
    }
  }

  const act = {
    edit: open,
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
    cancel: ({ id, tickets }) =>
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
      // The second press confirms what cannot be taken back.
      if (CONFIRMED.includes(name) && !node.dataset.sure) {
        node.dataset.sure = 'true';
        node.textContent = labels.sure;
        if (name === 'cancel' && flight.tickets) note(status, 'scheduleConfirmCancel', flight);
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
        const extra = [aircraftTypes[aircraft] ?? aircraft, callsign, flight.note];
        const buttons = element('div', 'admin-buttons', '');
        const names = [...actionsOf[state], ...(flight.tickets ? ['aboard'] : [])];
        buttons.append(...names.map((name) => button(name, flight, labels)));
        const sold = flight.tickets ? `${labels.tickets}: ${flight.tickets}` : '';
        row.append(
          element('span', 'plan-time', when),
          element('span', 'plan-state', labels[state]),
          element('strong', 'plan-route', departure + ' → ' + arrival),
          element('span', 'plan-type', extra.filter(Boolean).join(' · ')),
          ...(sold ? [element('strong', 'plan-tickets', sold)] : []),
          buttons,
        );
        return row;
      }),
    );
    if (!flights.length && !status.dataset.note) note(status, 'scheduleEmpty');
    else if (flights.length && status.dataset.note === 'scheduleEmpty') note(status, '');
  }

  add.addEventListener('click', () => open());
  back.addEventListener('click', () => {
    close();
    note(status, '');
    add.focus();
  });
  form.addEventListener('input', () => {
    asked = null;
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(form));
    if (editing) input.id = editing;
    if (asked) input.confirmed = asked;
    if (await run('save', input, 'saved')) add.focus();
  });

  return {
    render,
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
  confirm: 'scheduleConfirmCancel',
};
