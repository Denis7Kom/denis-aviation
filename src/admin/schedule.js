import { aircraftName, aircraftTypes } from '../data/aircraft-types.js';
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
    end: {
      title: 'Отмена рейса',
      lead: ({ flight }) => `Рейс ${flight}.`,
      lost: 'Билетов к отмене',
      end: 'Все билеты на этот рейс будут отменены. Восстановить отменённый рейс нельзя.',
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
    end: {
      title: 'Flight cancellation',
      lead: ({ flight }) => `Flight ${flight}.`,
      lost: 'Tickets to be cancelled',
      end: 'All tickets for this flight will be cancelled. A cancelled flight cannot be restored.',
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
    end: {
      title: 'Cancellazione del volo',
      lead: ({ flight }) => `Volo ${flight}.`,
      lost: 'Biglietti da annullare',
      end: 'Tutti i biglietti per questo volo saranno annullati. Un volo cancellato non si può ripristinare.',
      sure: 'Cancella il volo',
    },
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
  const dialog = document.querySelector('[data-plan-dialog]');
  let flights = [];
  let editing = '';
  field.aircraft.append(
    ...Object.entries(aircraftTypes).map(([code, name]) => new Option(name + ' · ' + code, code)),
  );

  function close() {
    editing = '';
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

  // An official window names what happens to the tickets (DA-FR-192, 193); true when confirmed.
  function ask(action, input, { tickets, moved, otherClass, cancelled }) {
    const labels = text[language()];
    const words = labels[action];
    const known = flights.find(({ id }) => id === input.id);
    const time = action === 'save' ? Date.parse(`${input.date}T${input.time}Z`) : known.departsAt;
    const when = new Intl.DateTimeFormat(language(), {
      dateStyle: 'long',
      timeStyle: 'short',
      hourCycle: 'h23',
      timeZone: 'UTC',
    });
    const { departure, arrival } = known;
    const facts =
      action === 'save'
        ? [
            [words.rows[0], tickets - cancelled],
            [words.rows[1], moved],
            [words.rows[2], otherClass],
            [words.lost, cancelled],
          ]
        : [[words.lost, tickets]];
    const part = (name) => dialog.querySelector('[data-plan-' + name + ']');
    part('title').textContent = words.title;
    part('lead').textContent = words.lead({
      flight: `${departure} → ${arrival}, ${when.format(time)} UTC`,
      from: aircraftName(known.aircraft),
      to: aircraftName(input.aircraft),
    });
    part('facts').replaceChildren(
      ...facts.map(([label, value]) => {
        const row = element('div', '', '');
        row.append(element('dt', '', label), element('dd', '', String(value)));
        return row;
      }),
    );
    part('end').textContent = words.end;
    part('sure').textContent = words.sure;
    part('back').textContent = labels.back;
    dialog.returnValue = '';
    dialog.showModal();
    return new Promise((resolve) => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'sure'), {
        once: true,
      });
    });
  }

  async function run(action, input, done) {
    let question = null;
    card.inert = true;
    try {
      const result = await send({ action, ...input });
      flights = result.flights;
      if (action === 'save' || input.id === editing) close();
      note(status, result.overlap ? 'scheduleOverlap' : done);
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
        const extra = [aircraftName(aircraft), callsign, flight.note];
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
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(form));
    if (editing) input.id = editing;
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
};
