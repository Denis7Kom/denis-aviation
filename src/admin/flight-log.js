import { aircraftName } from '../data/aircraft-types.js';
import { flightTime } from '../data/airframe-words.js';
import { replayWords } from '../data/replay-words.js';
import { language, note } from './copy.js';

const PAGE = 10;
const text = {
  ru: { edit: 'Дополнить', more: 'Показать ещё', none: 'Не указан', rate: 'фут/мин' },
  en: { edit: 'Complete', more: 'Show more', none: 'Not given', rate: 'ft/min' },
  it: { edit: 'Completa', more: 'Mostra altri', none: 'Non indicato', rate: 'ft/min' },
};
const errors = {
  landing: 'logLanding',
  airframeType: 'logAirframe',
  notFound: 'logGone',
};

const element = (tag, className, content) => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
};

// «Журнал полётов»: the owner completes the flights that the service has logged (DA-FR-212).
export function createFlightLog(card, load, send, replay) {
  const find = (name) => card.querySelector('[data-log-' + name + ']');
  const [form, list, status, back, more, title] = [
    ...['form', 'list', 'status', 'back', 'more', 'title'].map(find),
  ];
  const field = form.elements;
  let flights = [];
  let aircraft = [];
  let shown = PAGE;
  let editing = '';

  const nameOf = (flight) => {
    const day = new Intl.DateTimeFormat(language(), { dateStyle: 'medium', timeZone: 'UTC' });
    return `${flight.departure} → ${flight.arrival}, ${day.format(flight.onAt)}`;
  };

  function close() {
    editing = '';
    form.hidden = true;
  }

  function choices(flight) {
    const own = aircraft.filter((item) => item.aircraft === flight.aircraft);
    field.airframe.replaceChildren(
      new Option(text[language()].none, ''),
      ...own.map((item) => new Option(item.registration, item.id)),
    );
    return own.find(({ registration }) => registration === flight.registration)?.id ?? '';
  }

  function open(flight) {
    editing = flight.id;
    const airframe = choices(flight);
    field.airframe.value = airframe;
    field.landingRate.value = flight.landingRate || '';
    title.textContent = nameOf(flight);
    note(status, '');
    form.hidden = false;
    field.landingRate.focus();
  }

  const editButton = (id) => list.querySelector(`[data-log-edit="${CSS.escape(id)}"]`);

  function render() {
    const labels = text[language()];
    const month = new Intl.DateTimeFormat(language(), {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    list.replaceChildren(
      ...flights.slice(0, shown).flatMap((flight, index) => {
        const row = element('li', 'plan', '');
        const facts = [
          aircraftName(flight.aircraft),
          flight.registration,
          flight.landingRate && `${flight.landingRate} ${labels.rate}`,
        ];
        const button = element('button', 'button', labels.edit);
        button.type = 'button';
        button.dataset.logEdit = flight.id;
        button.setAttribute('aria-label', `${labels.edit}: ${nameOf(flight)}`);
        button.addEventListener('click', () => open(flight));
        const buttons = element('div', 'admin-buttons', '');
        buttons.append(button);
        if (flight.replay) {
          const again = element('button', 'button', replayWords[language()].replay);
          again.type = 'button';
          again.setAttribute('aria-label', `${again.textContent}: ${nameOf(flight)}`);
          again.addEventListener('click', () =>
            replay.open({ id: flight.id, title: nameOf(flight) }),
          );
          buttons.append(again);
        }
        const day = new Intl.DateTimeFormat(language(), { dateStyle: 'medium', timeZone: 'UTC' });
        row.append(
          element('span', 'plan-time', day.format(flight.onAt)),
          element(
            'span',
            'plan-state',
            flight.offAt ? flightTime(flight.onAt - flight.offAt, language()) : '',
          ),
          element('strong', 'plan-route', `${flight.departure} → ${flight.arrival}`),
          element('span', 'plan-type', facts.filter(Boolean).join(' · ')),
          buttons,
        );
        // The name of the month stays in sight while its flights go by (DA-FR-236).
        const name = month.format(flight.onAt);
        if (index && month.format(flights[index - 1].onAt) === name) return [row];
        return [element('li', 'log-month', name), row];
      }),
    );
    more.hidden = flights.length <= shown;
    const flight = flights.find(({ id }) => id === editing);
    if (!flight) return;
    const { value } = field.airframe;
    choices(flight);
    field.airframe.value = value;
    title.textContent = nameOf(flight);
  }

  function show(loaded) {
    flights = loaded;
    note(status, flights.length ? '' : 'logEmpty');
    render();
  }

  more.addEventListener('click', () => {
    const next = flights[shown];
    shown += PAGE;
    render();
    editButton(next.id).focus();
  });
  back.addEventListener('click', () => {
    const id = editing;
    close();
    note(status, '');
    editButton(id)?.focus();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const id = editing;
    const input = { ...Object.fromEntries(new FormData(form)), id };
    card.inert = true;
    note(status, 'loading');
    let code = 'saved';
    try {
      const result = await send(input);
      close();
      show(result.flights);
    } catch (error) {
      code = errors[error.message] ?? 'saveFailed';
    }
    card.inert = false;
    note(status, code);
    if (code === 'saved') editButton(id)?.focus();
  });

  return {
    render,
    async load(isCurrent) {
      try {
        const result = await load();
        if (!isCurrent()) return false;
        show(result.flights);
        return true;
      } catch {
        if (isCurrent()) note(status, 'partDown');
        return false;
      }
    },
    setFleet(items) {
      aircraft = items;
      render();
    },
    wait() {
      card.inert = false;
      flights = [];
      shown = PAGE;
      close();
      note(status, 'loading');
      render();
    },
  };
}
