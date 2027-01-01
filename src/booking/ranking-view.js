import { XP_PER_LEVEL } from '../data/skyclub-economy.js';
import { skyclubPoints } from '../data/skyclub-points.js';

function node(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// Pilot wings for one step of the podium; the metal comes from the style of the step.
function wings(place) {
  const badge = node('span', '', 'podium-wings');
  badge.setAttribute('aria-hidden', 'true');
  const wing =
    '<path d="M100 27C118 15 140 11 158 13 150 25 126 32 102 35Z"/>' +
    '<path d="M103 38C120 36 134 32 148 28 140 40 122 46 102 47Z"/>' +
    '<path d="M101 50C113 50 124 47 134 43 127 54 113 59 97 58Z"/>';
  badge.innerHTML =
    `<svg viewBox="0 0 160 76"><defs><linearGradient id="podium-metal-${place}" x2="0" y2="1">` +
    '<stop class="metal-high"/><stop class="metal-mid" offset=".5"/>' +
    '<stop class="metal-low" offset="1"/></linearGradient></defs>' +
    `<g fill="url(#podium-metal-${place})">${wing}<g transform="matrix(-1 0 0 1 160 0)">${wing}</g>` +
    '<circle cx="80" cy="38" r="27"/></g><circle class="podium-ring" cx="80" cy="38" r="21"/>' +
    '<path class="podium-star" d="M80 22l4.7 10.1 11 1.3-8.1 7.5 2.2 10.9-9.8-5.5-9.8 5.5 ' +
    '2.2-10.9-8.1-7.5 11-1.3z"/></svg>';
  return badge;
}

const words = {
  ru: {
    title: 'Рейтинг пассажиров',
    period: 'Период',
    metric: 'Показатель',
    all: 'Всё время',
    week: 'Неделя',
    month: 'Месяц',
    hours: 'Налёт',
    flights: 'Рейсы',
    xp: 'XP',
    historical: 'Исторический топ',
    card: 'Карточка пассажира',
    choose: 'Выберите имя пассажира для подробностей',
    close: 'Закрыть карточку',
    totalHours: 'Общий налёт',
    totalXP: 'Общий опыт',
    place: 'Место в топе',
    next: 'До LVL',
    private: 'Баланс SkyMiles приватный',
    error: 'Не удалось загрузить рейтинг',
    retry: 'Повторить',
  },
  en: {
    title: 'Passenger ranking',
    period: 'Period',
    metric: 'Metric',
    all: 'All time',
    week: 'Week',
    month: 'Month',
    hours: 'Flight hours',
    flights: 'Flights',
    xp: 'XP',
    historical: 'Historical ranking',
    card: 'Passenger card',
    choose: 'Choose a passenger name for details',
    close: 'Close card',
    totalHours: 'Total flight hours',
    totalXP: 'Total XP',
    place: 'Rank',
    next: 'To LVL',
    private: 'SkyMiles balance is private',
    error: 'Could not load the ranking',
    retry: 'Try again',
  },
  it: {
    title: 'Classifica passeggeri',
    period: 'Periodo',
    metric: 'Metrica',
    all: 'Da sempre',
    week: 'Settimana',
    month: 'Mese',
    hours: 'Ore di volo',
    flights: 'Voli',
    xp: 'XP',
    historical: 'Classifica storica',
    card: 'Scheda passeggero',
    choose: 'Scegli un nome per i dettagli',
    close: 'Chiudi scheda',
    totalHours: 'Ore totali',
    totalXP: 'XP totali',
    place: 'Posizione',
    next: 'Al LVL',
    private: 'Saldo SkyMiles privato',
    error: 'Classifica non disponibile',
    retry: 'Riprova',
  },
};

const publicCard = (item) => item && !item.legacy && Number.isSafeInteger(item.level);

export function createRankingView(root, changeFilter) {
  let drawn = '';
  let selected = -1;
  let pinned = false;
  let suppressFocus = false;

  function show({ passengers, language, version, period, metric, periods, labels }) {
    const key = JSON.stringify([passengers, language, version, period, metric, periods]);
    if (key === drawn) return;
    drawn = key;
    selected = -1;
    pinned = false;
    const v2 = version === 2;
    const text = words[language];
    const format = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
    const hours = (duration) => format.format(duration / 3_600_000) + ' ' + labels.hoursUnit;
    root.hidden = !passengers && !v2;
    root.classList.toggle('ranking-v2', v2);
    root.replaceChildren();
    if (root.hidden) return;
    const top = passengers ?? [];
    const heading = node('h3', v2 ? text.title : labels.topPassengers);
    root.append(heading);

    const cards = new Map();
    const card = node('aside', '', 'rank-card');
    card.id = 'skyclub-passenger-card';
    card.setAttribute('aria-label', text.card);
    const hint = node('p', text.choose, 'rank-card-hint');
    const cardArea = node('div', '', 'rank-card-area');
    card.hidden = true;
    cardArea.append(hint, card);
    function open(index, pin = false) {
      selected = index;
      pinned = pin;
      for (const [i, button] of cards) {
        const current = i === index;
        button.setAttribute('aria-expanded', String(current));
        button.closest('li').toggleAttribute('data-selected', current);
      }
      const item = index >= 0 ? top[index] : null;
      card.hidden = !publicCard(item);
      hint.hidden = !card.hidden;
      card.replaceChildren();
      if (card.hidden) return;
      const title = node('h4', text.card, 'rank-card-label');
      const close = node('button', '×', 'rank-close');
      close.type = 'button';
      close.setAttribute('aria-label', text.close);
      function closeCard(restore = false) {
        const previous = cards.get(selected);
        open(-1);
        if (restore && previous) {
          suppressFocus = true;
          previous.focus();
          suppressFocus = false;
        }
      }
      close.addEventListener('click', () => closeCard(true));
      card.onkeydown = (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeCard(true);
        }
      };
      const header = node('div', '', 'rank-card-head');
      header.append(title, close);
      const identity = node('div', '', 'rank-card-identity');
      const initials = item.nickname
        .trim()
        .split(/\s+/u)
        .slice(0, 2)
        .map((part) => Array.from(part)[0] ?? '')
        .join('')
        .toLocaleUpperCase(language);
      const person = node('div');
      person.append(
        node('b', item.nickname),
        node('span', 'LVL ' + item.level + ' · ' + item.tier),
      );
      identity.append(node('span', initials, 'rank-avatar'), person);
      card.append(header, identity);
      const details = item.details;
      if (details && Number.isSafeInteger(details.levelXp)) {
        const progressLine = node('div', '', 'rank-progress-line');
        progressLine.append(
          node('span', text.next + ' ' + (item.level + 1)),
          node('b', format.format(details.levelXp) + ' / ' + XP_PER_LEVEL + ' XP'),
        );
        const progress = node('progress');
        progress.max = XP_PER_LEVEL;
        progress.value = details.levelXp;
        progress.setAttribute('aria-label', progressLine.textContent);
        card.append(progressLine, progress);
      }
      const facts = node('dl', '', 'rank-card-facts');
      const fact = (label, value) => {
        const group = node('div');
        group.append(node('dt', label), node('dd', value));
        facts.append(group);
      };
      fact(details ? text.totalHours : text.hours, hours(details?.durationMs ?? item.durationMs));
      fact(text.flights, format.format(details?.completedFlights ?? item.completedFlights));
      if (details || Number.isFinite(item.xp))
        fact(details ? text.totalXP : text.xp, format.format(details?.xp ?? item.xp) + ' XP');
      fact(text.place, '#' + (index + 1));
      card.append(facts, node('p', text.private, 'rank-private'));
    }

    if (v2) {
      root.append(
        node('p', 'SkyClub 2.0 · ' + text[metric] + ' · ' + text[period], 'rank-subtitle'),
      );
      const filters = node('div', '', 'rank-filters');
      function group(name, options, value) {
        const list = node('div', '', 'rank-segment');
        list.setAttribute('role', 'group');
        list.setAttribute('aria-label', text[name]);
        for (const option of options) {
          const button = node('button', text[option], 'rank-filter');
          button.type = 'button';
          button.dataset.rankFilter = name;
          button.dataset.value = option;
          button.setAttribute('aria-pressed', String(option === value));
          button.disabled = name === 'period' && !periods.includes(option);
          button.addEventListener('click', async () => {
            if (option === value && passengers) return;
            root.setAttribute('aria-busy', 'true');
            try {
              if (await changeFilter(name, option))
                root.querySelector(`[data-rank-filter="${name}"][data-value="${option}"]`)?.focus();
            } finally {
              root.removeAttribute('aria-busy');
            }
          });
          list.append(button);
        }
        return list;
      }
      filters.append(
        group('period', ['all', 'week', 'month'], period),
        group('metric', ['hours', 'flights', 'xp'], metric),
      );
      root.append(filters);
      if (!passengers) {
        const error = node('p', text.error, 'rank-error');
        error.setAttribute('role', 'status');
        const retry = node('button', text.retry, 'button');
        retry.type = 'button';
        retry.addEventListener('click', () => changeFilter('period', period));
        root.append(error, retry);
        return;
      }
    } else root.append(node('p', labels.topLead, 'podium-lead'));

    const rows = node('ol', '', 'podium');
    for (let index = 0; index < 3; index++) {
      const place = index + 1;
      const item = top[index];
      const row = node('li');
      row.dataset.place = place;
      const holder = node('div', '', 'podium-holder');
      if (v2 && publicCard(item)) {
        const name = node('button', '', 'rank-name');
        name.type = 'button';
        name.setAttribute('aria-expanded', 'false');
        name.setAttribute('aria-controls', card.id);
        name.append(node('b', item.nickname), node('span', 'LVL ' + item.level, 'rank-level'));
        cards.set(index, name);
        name.addEventListener('pointerenter', (event) => {
          if (event.pointerType === 'mouse') open(index);
        });
        name.addEventListener('focus', () => {
          if (!suppressFocus) open(index);
        });
        name.addEventListener('click', () => {
          if (selected === index && pinned) open(-1);
          else open(index, true);
        });
        name.addEventListener('keydown', (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            open(-1);
          }
        });
        const value =
          metric === 'hours'
            ? hours(item.durationMs)
            : metric === 'xp'
              ? format.format(item.xp) + ' XP'
              : format.format(item.completedFlights);
        holder.append(
          name,
          node('span', item.tier, 'rank-tier'),
          node('strong', value, 'rank-score'),
        );
      } else if (item && v2) {
        holder.append(
          node('b', item.nickname, 'rank-name-static'),
          node('span', item.tier, 'rank-tier'),
          node('strong', hours(item.durationMs), 'rank-score'),
          node('small', text.historical, 'rank-history'),
        );
      } else if (item) {
        holder.append(
          node('b', item.nickname),
          node('span', item.tier),
          node('strong', format.format(skyclubPoints(item.durationMs))),
          node('small', 'SkyClub Points · ' + hours(item.durationMs)),
        );
      } else {
        row.dataset.free = '';
        holder.append(node('b', labels.topFree));
      }
      const block = node('span', String(place), 'podium-step');
      block.setAttribute('aria-hidden', 'true');
      row.append(wings(place), holder, block);
      rows.append(row);
    }
    if (!v2) {
      root.append(rows);
      return;
    }
    const body = node('div', '', 'rank-body');
    body.append(rows);
    if (cards.size) {
      body.classList.add('rank-has-card');
      body.append(cardArea);
    }
    root.append(body);
  }
  return { show };
}
