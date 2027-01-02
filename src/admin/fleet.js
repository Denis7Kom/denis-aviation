import { aircraftName, aircraftTypes } from '../data/aircraft-types.js';
import { airframeWords, flightTime, placeName } from '../data/airframe-words.js';
import { confirm } from './confirm.js';
import { language, note } from './copy.js';

const text = {
  ru: {
    edit: 'Изменить',
    remove: 'Удалить',
    window: {
      title: 'Удаление борта',
      end: 'Борт исчезнет из авиапарка. Записи о прошлых рейсах останутся. Вернуть его можно, только добавив заново.',
      sure: 'Удалить борт',
      back: 'Вернуться',
    },
  },
  en: {
    edit: 'Edit',
    remove: 'Delete',
    window: {
      title: 'Deletion of the aircraft',
      end: 'The aircraft leaves the fleet. Records of past flights stay. To have it back you add it again.',
      sure: 'Delete the aircraft',
      back: 'Go back',
    },
  },
  it: {
    edit: 'Modifica',
    remove: 'Elimina',
    window: {
      title: 'Eliminazione dell’aereo',
      end: 'L’aereo lascia la flotta. I voli passati restano registrati. Per riaverlo bisogna aggiungerlo di nuovo.',
      sure: 'Elimina l’aereo',
      back: 'Indietro',
    },
  },
};
const errors = {
  registration: 'fleetRegistration',
  airport: 'scheduleAirport',
  hours: 'fleetHours',
  flights: 'fleetFlights',
  known: 'fleetKnown',
  identity: 'fleetIdentity',
  full: 'fleetFull',
  planned: 'fleetPlanned',
  flown: 'fleetFlown',
  notFound: 'fleetGone',
};

const element = (tag, className, content) => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
};

function clock(durationMs) {
  const minutes = Math.round(durationMs / 60_000);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

// «Авиапарк»: the owner keeps the individual aircraft (DA-UC-56, DA-FR-204).
export function createFleet(card, send, changed) {
  const find = (name) => card.querySelector('[data-fleet-' + name + ']');
  const [form, list, add, status, back] = ['form', 'list', 'add', 'status', 'back'].map(find);
  const field = form.elements;
  let aircraft = [];
  let editing = '';
  let seen = 0;
  field.aircraft.append(
    ...Object.entries(aircraftTypes).map(([code, name]) => new Option(name + ' · ' + code, code)),
  );

  function close() {
    editing = '';
    form.hidden = true;
    add.hidden = false;
  }

  function open(item) {
    form.reset();
    editing = item?.id ?? '';
    seen = item?.lastFlightAt ?? 0;
    field.aircraft.disabled = Boolean(item);
    if (item) {
      field.addon.value = item.addon ?? '';
      field.simulator.value = item.simulator ?? '';
      if (!Object.hasOwn(aircraftTypes, item.aircraft))
        field.aircraft.append(new Option(item.aircraft, item.aircraft));
      for (const name of ['registration', 'aircraft', 'location', 'name', 'flights'])
        field[name].value = item[name];
      field.hours.value = clock(item.durationMs);
      field.stored.value = item.state === 'stored' ? 'yes' : '';
    }
    note(status, '');
    form.hidden = false;
    add.hidden = true;
    field[item ? 'location' : 'registration'].focus();
  }

  async function run(action, input) {
    card.inert = true;
    note(status, 'loading');
    try {
      const result = await send({ action, ...input });
      close();
      show(result.aircraft);
      note(status, 'saved');
      return true;
    } catch (error) {
      note(status, errors[error.message] ?? 'saveFailed');
      return false;
    } finally {
      card.inert = false;
    }
  }

  function button(name, item, labels, press) {
    const node = element('button', 'button', labels[name]);
    node.type = 'button';
    node.setAttribute('aria-label', `${labels[name]}: ${item.registration}`);
    node.addEventListener('click', () => press(node));
    return node;
  }

  function render() {
    const labels = text[language()];
    const words = airframeWords[language()];
    list.replaceChildren(
      ...aircraft.map((item) => {
        const row = element('li', 'plan', '');
        row.dataset.state = item.state;
        const facts = [
          aircraftName(item.aircraft),
          item.name,
          item.addon,
          item.simulator,
          `${words.time}: ${flightTime(item.durationMs, language())}`,
          `${words.flights}: ${item.flights}`,
        ];
        const buttons = element('div', 'admin-buttons', '');
        buttons.append(
          button('edit', item, labels, () => open(item)),
          button('remove', item, labels, async () => {
            const lead = `${item.registration}, ${aircraftName(item.aircraft)}.`;
            if (!(await confirm({ ...labels.window, lead }))) return;
            if (await run('remove', { id: item.id })) add.focus();
          }),
        );
        row.append(
          element(
            'span',
            'plan-time',
            item.route?.join(' → ') ?? placeName(item.location, language()),
          ),
          element('span', 'plan-state', words[item.state]),
          element('strong', 'plan-route', item.registration),
          element('span', 'plan-type', facts.filter(Boolean).join(' · ')),
          buttons,
        );
        return row;
      }),
    );
  }

  function show(loaded) {
    aircraft = loaded;
    note(status, aircraft.length ? '' : 'fleetEmpty');
    render();
    changed(aircraft);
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
    input.stored = input.stored === 'yes';
    if (editing) Object.assign(input, { id: editing, seen, aircraft: field.aircraft.value });
    if (await run('save', input)) add.focus();
  });

  return {
    render,
    show,
    wait() {
      aircraft = [];
      card.inert = false;
      close();
      note(status, 'loading');
      render();
    },
    fail: () => note(status, 'partDown'),
    // A landing changes the place and the hours; an open form stays as it is (DA-FR-394).
    async refresh(read) {
      const { aircraft: loaded } = await read();
      const busy = !form.hidden || card.inert || card.contains(document.activeElement);
      if (busy) return false;
      if (JSON.stringify(loaded) !== JSON.stringify(aircraft)) show(loaded);
      return true;
    },
  };
}
