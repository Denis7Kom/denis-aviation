import { aircraftName, aircraftTypes } from '../data/aircraft-types.js';
import { flightTime, placeName } from '../data/airframe-words.js';
import { language, note } from './copy.js';

const text = {
  ru: {
    plan: 'Запланировать',
    fresh: 'новый аэропорт',
    miles: 'NM',
    air: 'в воздухе',
    reasons: {
      METAR_WINDY: 'сильный ветер',
      METAR_GUSTS: 'порывы ветра',
      METAR_CROSSWIND: 'боковой ветер',
      METAR_SIGHT: 'пониженная видимость',
      METAR_RVR: 'видимость на ВПП',
      METAR_CEILING: 'низкая облачность',
      METAR_FOGGY: 'туман',
      METAR_HEAVY_RAIN: 'сильный дождь',
      METAR_HEAVY_SNOW: 'сильный снег',
      METAR_THUNDERSTORM: 'гроза',
      VATSIM_ATC: 'диспетчеры онлайн',
      VATSIM_EVENT: 'событие VATSIM',
      VATSIM_POPULAR: 'популярен в VATSIM',
    },
  },
  en: {
    plan: 'Plan it',
    fresh: 'new airport',
    miles: 'NM',
    air: 'in the air',
    reasons: {
      METAR_WINDY: 'strong wind',
      METAR_GUSTS: 'gusts',
      METAR_CROSSWIND: 'crosswind',
      METAR_SIGHT: 'reduced visibility',
      METAR_RVR: 'runway visual range',
      METAR_CEILING: 'low ceiling',
      METAR_FOGGY: 'fog',
      METAR_HEAVY_RAIN: 'heavy rain',
      METAR_HEAVY_SNOW: 'heavy snow',
      METAR_THUNDERSTORM: 'thunderstorm',
      VATSIM_ATC: 'controllers online',
      VATSIM_EVENT: 'VATSIM event',
      VATSIM_POPULAR: 'popular on VATSIM',
    },
  },
  it: {
    plan: 'Pianifica',
    fresh: 'aeroporto nuovo',
    miles: 'NM',
    air: 'in volo',
    reasons: {
      METAR_WINDY: 'vento forte',
      METAR_GUSTS: 'raffiche',
      METAR_CROSSWIND: 'vento al traverso',
      METAR_SIGHT: 'visibilità ridotta',
      METAR_RVR: 'visibilità in pista',
      METAR_CEILING: 'nubi basse',
      METAR_FOGGY: 'nebbia',
      METAR_HEAVY_RAIN: 'pioggia forte',
      METAR_HEAVY_SNOW: 'neve forte',
      METAR_THUNDERSTORM: 'temporale',
      VATSIM_ATC: 'controllori online',
      VATSIM_EVENT: 'evento VATSIM',
      VATSIM_POPULAR: 'popolare su VATSIM',
    },
  },
};
const errors = {
  airport: 'scheduleAirport',
  aircraft: 'scheduleAircraft',
  hours: 'routeHours',
  'where2fly-noKey': 'routeNoKey',
  'where2fly-key': 'routeKey',
  'where2fly-busy': 'routeBusy',
  'where2fly-down': 'routeDown',
};
const FLAGS = ['controllers', 'event', 'popular', 'unvisited'];

const element = (tag, className, content) => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
};

// «Подбор маршрута»: where2fly finds airports, the owner takes one to the planner (DA-UC-59).
export function createRouteFinder(card, send, plan) {
  const find = (name) => card.querySelector('[data-routes-' + name + ']');
  const [form, list, status] = ['form', 'list', 'status'].map(find);
  const field = form.elements;
  let fleet = [];
  let found = null;
  field.aircraft.append(
    ...Object.entries(aircraftTypes).map(([code, name]) => new Option(name + ' · ' + code, code)),
  );
  const chosen = () => fleet.find(({ id }) => id === field.airframe.value);

  // An aircraft of the fleet gives its type and the place where it stands.
  field.airframe.addEventListener('change', () => {
    const item = chosen();
    if (!item) return;
    if (![...field.aircraft.options].some(({ value }) => value === item.aircraft))
      field.aircraft.append(new Option(item.aircraft, item.aircraft));
    field.aircraft.value = item.aircraft;
    field.departure.value = item.location;
  });
  field.aircraft.addEventListener('change', () => {
    if (chosen()?.aircraft !== field.aircraft.value) field.airframe.value = '';
  });

  function render() {
    const labels = text[language()];
    const { departure, aircraft, airframe, routes } = found ?? { routes: [] };
    list.replaceChildren(
      ...routes.map(({ airport, name, distance, minutes, reasons, fresh }) => {
        const row = element('li', 'plan', '');
        const place = placeName(airport, language());
        const facts = [
          place === airport ? name : place,
          aircraftName(aircraft),
          ...reasons.map((reason) => labels.reasons[reason]),
          fresh && labels.fresh,
        ];
        const button = element('button', 'button', labels.plan);
        button.type = 'button';
        button.setAttribute('aria-label', `${labels.plan}: ${departure} → ${airport}`);
        button.addEventListener('click', () =>
          plan({ departure, arrival: airport, aircraft, airframe }),
        );
        const buttons = element('div', 'admin-buttons', '');
        buttons.append(button);
        const miles = new Intl.NumberFormat(language()).format(distance);
        row.append(
          element('span', 'plan-time', `${miles} ${labels.miles}`),
          element(
            'span',
            'plan-state',
            `${flightTime(minutes * 60_000, language())} ${labels.air}`,
          ),
          element('strong', 'plan-route', `${departure} → ${airport}`),
          element('span', 'plan-type', facts.filter(Boolean).join(' · ')),
          buttons,
        );
        return row;
      }),
    );
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(form));
    for (const name of FLAGS) input[name] = field[name].checked;
    const { airframe } = input;
    found = null;
    render();
    card.inert = true;
    note(status, 'loading');
    let code;
    try {
      found = { ...(await send(input)), airframe };
      code = found.routes.length ? '' : 'routeNone';
    } catch (error) {
      code = errors[error.message] ?? 'saveFailed';
    }
    card.inert = false;
    render();
    note(status, code);
    (list.querySelector('button') ?? form.querySelector('[type=submit]')).focus();
  });

  return {
    render,
    setFleet(aircraft) {
      const { value } = field.airframe;
      fleet = aircraft.filter(({ state }) => state !== 'stored');
      const items = fleet.map(
        ({ id, registration, aircraft: type, location }) =>
          new Option(`${registration} · ${aircraftName(type)} · ${location}`, id),
      );
      field.airframe.replaceChildren(field.airframe.options[0], ...items);
      field.airframe.value = fleet.some(({ id }) => id === value) ? value : '';
    },
    wait() {
      found = null;
      note(status, '');
      render();
    },
  };
}
