import { language } from './copy.js';

// The side panel of «Админка» (DA-FR-252, 253): one section at a time, counters and a summary.
const text = {
  ru: {
    next: 'Ближайший рейс',
    none: 'Нет рейсов',
    add: 'добавьте первый',
    sold: 'Билетов продано',
    on: (n) => `рейсов в плане: ${n}`,
    waiting: 'Ждут ответа',
    requests: 'новые заявки',
    unknown: 'не удалось узнать',
    flying: 'сейчас в полёте',
    past: 'время вылета прошло',
    in: (days, hours, minutes) =>
      'через ' + (days ? `${days} дн ${hours} ч` : `${hours} ч ${minutes} мин`),
  },
  en: {
    next: 'Next flight',
    none: 'No flights',
    add: 'add the first one',
    sold: 'Tickets sold',
    on: (n) => `flights in the plan: ${n}`,
    waiting: 'Waiting for a reply',
    requests: 'new requests',
    unknown: 'not known now',
    flying: 'in the air now',
    past: 'departure time has passed',
    in: (days, hours, minutes) =>
      'in ' + (days ? `${days} d ${hours} h` : `${hours} h ${minutes} min`),
  },
  it: {
    next: 'Prossimo volo',
    none: 'Nessun volo',
    add: 'aggiungi il primo',
    sold: 'Biglietti venduti',
    on: (n) => `voli in programma: ${n}`,
    waiting: 'In attesa di risposta',
    requests: 'nuove richieste',
    unknown: 'non disponibile ora',
    flying: 'ora in volo',
    past: 'orario di partenza passato',
    in: (days, hours, minutes) =>
      'tra ' + (days ? `${days} g ${hours} h` : `${hours} h ${minutes} min`),
  },
};
const FIRST = 'schedule';
// The right of the staff that opens a section; a section without one is for the owner (DA-FR-282).
const RIGHT = {
  ...{ schedule: 'schedule', briefing: 'schedule', manifest: 'passengers', fleet: 'fleet' },
  ...{ checklist: 'checklist', requests: 'requests', economy: 'economy' },
};
const MINUTE = 60_000;

export function nextFlight(flights) {
  return flights
    .filter(({ status }) => ['scheduled', 'published', 'departed'].includes(status))
    .toSorted((a, b) => a.departsAt - b.departsAt)[0];
}

export function timeLeft(flight, now, words) {
  if (flight.status === 'departed') return words.flying;
  const minutes = Math.floor((flight.departsAt - now) / MINUTE);
  if (minutes < 0) return words.past;
  return words.in(Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60);
}

export function createPanel(tools) {
  const links = [...tools.querySelectorAll('[data-section]')];
  const groups = [...tools.querySelectorAll('[data-group]')];
  const chips = [...tools.querySelectorAll('[data-open-group]')];
  const pick = tools.querySelector('[data-panel-pick]');
  const summary = tools.querySelector('[data-panel-summary]');
  const counts = {};
  let current = '';
  let selected = () => {};
  let flights = null;
  let requests = null;

  const linkOf = (name) => links.find((link) => link.dataset.section === name);
  const known = (hash) => {
    const name = hash.replace(/^#admin-/, '');
    return linkOf(name) && !linkOf(name).hidden ? name : '';
  };
  const first = () =>
    known(FIRST) || known('checklist') || links.find((link) => !link.hidden)?.dataset.section;

  function show(name, { scroll = true } = {}) {
    current = name;
    for (const link of links) {
      const chosen = link.dataset.section === name;
      if (chosen) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
      tools.querySelector('#admin-' + link.dataset.section).toggleAttribute('data-off', !chosen);
    }
    tools.dataset.shown = name;
    const group = linkOf(name).closest('[data-group]').dataset.group;
    for (const chip of chips)
      chip.setAttribute('aria-pressed', String(chip.dataset.openGroup === group));
    choices(group);
    selected(name);
    if (scroll && tools.getBoundingClientRect().top < 0) tools.scrollIntoView({ block: 'start' });
  }

  function choices(name) {
    const group = groups.find((item) => item.dataset.group === name);
    pick.replaceChildren(
      ...[...group.querySelectorAll('[data-section]:not([hidden])')].map((link) => {
        const count = counts[link.dataset.section];
        const label = link.querySelector('span').textContent + (count ? ` (${count})` : '');
        return new Option(label, link.dataset.section, false, link.dataset.section === current);
      }),
    );
  }

  // The address names the section, so that «Back» and a saved link open it.
  function go(name) {
    if (name !== current) history.pushState(null, '', '#admin-' + name);
    show(name);
  }

  function count(name, number) {
    counts[name] = number;
    const badge = linkOf(name).querySelector('em');
    badge.textContent = number || '';
    badge.hidden = !number;
    for (const chip of chips) {
      const inside = groups
        .find((item) => item.dataset.group === chip.dataset.openGroup)
        .querySelectorAll('[data-section]');
      // Only what waits for an answer is worth a mark on a group.
      const waiting = [...inside].some((link) => link.dataset.section === 'requests')
        ? counts.requests
        : 0;
      const mark = chip.querySelector('em');
      mark.textContent = waiting || '';
      mark.hidden = !waiting;
    }
    if (current) choices(linkOf(current).closest('[data-group]').dataset.group);
  }

  function render() {
    const words = text[language()];
    const fill = (name, label, value, hint) => {
      const [head, main, note] = summary.querySelector(`[data-sum="${name}"]`).children;
      head.textContent = label;
      main.textContent = value;
      note.textContent = hint;
    };
    const next = flights && nextFlight(flights);
    const coming = (flights ?? []).filter(({ status }) =>
      ['scheduled', 'published', 'departed'].includes(status),
    );
    fill(
      'next',
      words.next,
      !flights ? '…' : next ? `${next.departure} → ${next.arrival}` : words.none,
      !flights ? '' : next ? timeLeft(next, Date.now(), words) : words.add,
    );
    fill(
      'sold',
      words.sold,
      flights ? String(coming.reduce((sum, { tickets }) => sum + (tickets || 0), 0)) : '…',
      flights ? words.on(coming.length) : '',
    );
    fill(
      'requests',
      words.waiting,
      requests === null ? '…' : Number.isInteger(requests) ? String(requests) : '—',
      Number.isInteger(requests) || requests === null ? words.requests : words.unknown,
    );
    if (current) choices(linkOf(current).closest('[data-group]').dataset.group);
  }

  for (const link of links)
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      go(link.dataset.section);
    });
  for (const chip of chips)
    chip.addEventListener('click', () =>
      go(
        groups
          .find((item) => item.dataset.group === chip.dataset.openGroup)
          .querySelector('[data-section]:not([hidden])').dataset.section,
      ),
    );
  pick.addEventListener('change', () => go(pick.value));
  window.addEventListener('popstate', () => show(known(location.hash) || first()));
  show(known(location.hash) || first(), { scroll: false });

  return {
    go,
    render,
    onSelect(listener) {
      selected = listener;
    },
    // `null` for the owner, otherwise the rights of a member of the staff.
    allow(rights) {
      for (const link of links)
        link.hidden = Boolean(rights) && !rights.includes(RIGHT[link.dataset.section]);
      groups.forEach((group) => {
        const empty = !group.querySelector('[data-section]:not([hidden])');
        group.hidden = empty;
        chips.find((chip) => chip.dataset.openGroup === group.dataset.group).hidden = empty;
      });
      summary.querySelector('[data-sum="requests"]').hidden = Boolean(rights);
      show(known(location.hash) || first(), { scroll: false });
    },
    reset() {
      flights = requests = null;
      for (const name of ['schedule', 'manifest', 'checklist', 'requests']) count(name, 0);
      render();
    },
    setFlights(list) {
      flights = list;
      count('schedule', nextFlight(list) ? list.filter((f) => nextFlight([f])).length : 0);
      render();
    },
    setRequests(number) {
      requests = number;
      count('requests', Number.isInteger(number) ? number : 0);
      render();
    },
    // How many of the coming flights still wait for their release.
    setChecks(flights) {
      count('checklist', flights.filter(({ state }) => state !== 'released').length);
    },
    setAboard(number) {
      count('manifest', number);
    },
  };
}
