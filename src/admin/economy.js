import { aircraftName } from '../data/aircraft-types.js';
import { language, note } from './copy.js';

const SHOWN = 10;
const COSTS = ['fuel', 'crew', 'airports'];
const text = {
  ru: {
    ...{ revenue: 'Выручка', costs: 'Расходы', result: 'Результат', margin: 'Рентабельность' },
    ...{ fuel: 'Топливо', crew: 'Экипаж, обслуживание, лизинг', airports: 'Аэропорты' },
    count: (value) => `Рейсов: ${value}`,
    more: (value) => `И ещё ${value}`,
    uncounted: (value) => `Не посчитано рейсов: ${value}. Для их самолётов нет схемы салона.`,
  },
  en: {
    ...{ revenue: 'Revenue', costs: 'Costs', result: 'Result', margin: 'Margin' },
    ...{ fuel: 'Fuel', crew: 'Crew, maintenance, leasing', airports: 'Airports' },
    count: (value) => `Flights: ${value}`,
    more: (value) => `And ${value} more`,
    uncounted: (value) => `Flights not counted: ${value}. Their aircraft have no cabin scheme.`,
  },
  it: {
    ...{ revenue: 'Ricavi', costs: 'Costi', result: 'Risultato', margin: 'Margine' },
    ...{ fuel: 'Carburante', crew: 'Equipaggio, manutenzione, leasing', airports: 'Aeroporti' },
    count: (value) => `Voli: ${value}`,
    more: (value) => `E altri ${value}`,
    uncounted: (value) => `Voli non calcolati: ${value}. I loro aerei non hanno lo schema cabina.`,
  },
};

const element = (tag, className, ...content) => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...content);
  return node;
};
const costsOf = (flight) => COSTS.reduce((sum, name) => sum + flight[name], 0);
const route = ({ departure, arrival }) => `${departure} → ${arrival}`;
const keys = {
  month: ({ onAt }) => new Date(onAt).toISOString().slice(0, 7),
  route,
  aircraft: ({ aircraft }) => aircraft,
  flight: ({ id }) => id,
};

// «Экономика»: the virtual money of the airline, for the owner only (DA-FR-228).
export function createEconomy(card, load, send, mayChange = () => true) {
  const find = (name) => card.querySelector('[data-economy-' + name + ']');
  const [body, facts, costs, rows, rest, uncounted, status, form] = [
    ...['body', 'facts', 'costs', 'rows', 'rest', 'uncounted', 'status', 'form'].map(find),
  ];
  const choices = [...card.querySelectorAll('[data-economy-group]')];
  let data = null;
  let group = 'month';

  function nameOf([flight]) {
    const date = (options) =>
      new Intl.DateTimeFormat(language(), { ...options, timeZone: 'UTC' }).format(flight.onAt);
    if (group === 'month') return date({ month: 'long', year: 'numeric' });
    if (group === 'aircraft') return aircraftName(flight.aircraft);
    if (group === 'flight') return `${route(flight)}, ${date({ dateStyle: 'medium' })}`;
    return route(flight);
  }

  function render() {
    body.hidden = !data?.flights.length;
    uncounted.hidden = !data?.uncounted;
    if (!data) return;
    const words = text[language()];
    uncounted.textContent = data.uncounted ? words.uncounted(data.uncounted) : '';
    if (body.hidden) return;
    const money = new Intl.NumberFormat(language(), {
      ...{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 },
    });
    const percent = new Intl.NumberFormat(language(), {
      ...{ style: 'percent', maximumFractionDigits: 1 },
    });
    const sum = (flights, value) => flights.reduce((total, flight) => total + value(flight), 0);
    const result = (flights) => sum(flights, (flight) => flight.revenue - costsOf(flight));
    const { flights } = data;
    const revenue = sum(flights, (flight) => flight.revenue);
    const fact = (name, value) =>
      element('div', '', element('dt', '', words[name]), element('dd', '', value));
    facts.replaceChildren(
      fact('revenue', money.format(revenue)),
      fact('costs', money.format(sum(flights, costsOf))),
      fact('result', money.format(result(flights))),
      fact('margin', percent.format(result(flights) / revenue)),
    );
    costs.replaceChildren(
      ...COSTS.map((name) => fact(name, money.format(sum(flights, (flight) => flight[name])))),
    );
    for (const choice of choices)
      choice.setAttribute('aria-pressed', String(choice.dataset.economyGroup === group));
    // Months and flights stand by time, routes and types by the result.
    const groups = [...Map.groupBy(flights, keys[group]).values()];
    if (['route', 'aircraft'].includes(group)) groups.sort((a, b) => result(b) - result(a));
    rows.replaceChildren(
      ...groups.slice(0, SHOWN).map((items) => {
        const total = result(items);
        const value = element('b', '', money.format(total));
        value.dataset.tone = total < 0 ? 'loss' : '';
        const name = element('strong', '', nameOf(items));
        const count = group === 'flight' ? [] : [element('span', '', words.count(items.length))];
        return element('li', '', name, ...count, value);
      }),
    );
    rest.textContent = groups.length > SHOWN ? words.more(groups.length - SHOWN) : '';
  }

  function show(loaded) {
    data = loaded;
    const number = new Intl.NumberFormat(language(), { maximumFractionDigits: 3 });
    for (const [name, value] of Object.entries(data.rates))
      form.elements[name].value = number.format(value);
    form.hidden = !mayChange();
    note(status, data.flights.length ? '' : 'economyEmpty');
    render();
  }

  for (const choice of choices)
    choice.addEventListener('click', () => {
      group = choice.dataset.economyGroup;
      render();
    });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    card.inert = true;
    note(status, 'loading');
    let code = 'saved';
    let wrong = '';
    try {
      show(await send(Object.fromEntries(new FormData(form))));
    } catch (error) {
      wrong = /^rate-(\w+)$/.exec(error.message)?.[1] ?? '';
      code = wrong ? 'economyRate' : 'saveFailed';
    }
    card.inert = false;
    note(status, code);
    form.elements[wrong || 'load'].focus();
  });

  return {
    render,
    async load(isCurrent) {
      try {
        const loaded = await load();
        if (!isCurrent()) return false;
        show(loaded);
        return true;
      } catch {
        if (isCurrent()) note(status, 'partDown');
        return false;
      }
    },
    wait() {
      card.inert = false;
      data = null;
      form.hidden = true;
      note(status, 'loading');
      render();
    },
  };
}
