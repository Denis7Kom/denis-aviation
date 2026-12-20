import { resolveCabinLayout } from '../data/cabin-layouts.js';

const copy = {
  ru: {
    title: 'Схема салона',
    example: 'Условная схема для симулятора. Места показаны для ознакомления.',
    unavailable: 'Для указанного типа самолёта схемы салона нет.',
    class: 'Класс салона',
    all: 'Все классы',
    seat: 'Место',
    choose: 'Выберите место для просмотра',
    exitLabel: 'Выход',
    economy: 'Эконом',
    comfort: 'Комфорт',
    business: 'Бизнес',
    first: 'Первый',
    standard: 'Стандартное место',
    window: 'У окна',
    aisle: 'У прохода',
    exit: 'Ряд у выхода',
    extraLegroom: 'Больше места для ног',
  },
  en: {
    title: 'Cabin map',
    example: 'Sample cabin for the simulator. Seat details are for reference.',
    unavailable: 'A cabin map is unavailable for the reported aircraft type.',
    class: 'Cabin class',
    all: 'All classes',
    seat: 'Seat',
    choose: 'Choose a seat to view details',
    exitLabel: 'Exit',
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'First',
    standard: 'Standard seat',
    window: 'Window',
    aisle: 'Aisle',
    exit: 'Exit row',
    extraLegroom: 'Extra legroom',
  },
  it: {
    title: 'Mappa della cabina',
    example: 'Cabina indicativa per il simulatore. I dettagli dei posti sono a scopo informativo.',
    unavailable: 'La mappa della cabina non è disponibile per il tipo di aeromobile indicato.',
    class: 'Classe di cabina',
    all: 'Tutte le classi',
    seat: 'Posto',
    choose: 'Scegli un posto per vedere i dettagli',
    exitLabel: 'Uscita',
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'Prima',
    standard: 'Posto standard',
    window: 'Finestrino',
    aisle: 'Corridoio',
    exit: 'Fila di uscita',
    extraLegroom: 'Più spazio per le gambe',
  },
};

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function describedSeat(seat, labels) {
  return [
    labels.seat + ' ' + seat.id,
    labels[seat.cabin],
    ...seat.attributes.map((id) => labels[id]),
  ].join(' · ');
}

export function createCabinPreview(root) {
  const disclosure = root.querySelector('details');
  const summary = disclosure.querySelector('summary');
  const unavailable = root.querySelector('[data-cabin-unavailable]');
  const content = root.querySelector('[data-cabin-content]');
  let layout = null;
  let labels = copy.ru;
  let drawnLayout = null;
  let drawnLabels = null;
  let cabinClass = '';
  let selected = '';

  function draw() {
    if (!disclosure.open || !layout || (drawnLayout === layout && drawnLabels === labels)) return;
    drawnLayout = layout;
    drawnLabels = labels;
    const legend = element('ul', '', 'cabin-legend');
    const classSelect = element('select');
    classSelect.append(new Option(labels.all, ''));
    for (const { cabin } of layout.sections) {
      const item = element('li', labels[cabin]);
      item.dataset.cabinClass = cabin;
      legend.append(item);
      classSelect.append(new Option(labels[cabin], cabin));
    }
    classSelect.value = cabinClass;
    const seatSelect = element('select');
    const seatDetails = element('p', '', 'cabin-seat-detail');
    seatDetails.setAttribute('role', 'status');
    const controls = element('div', '', 'cabin-controls');
    const classLabel = element('label', labels.class);
    const seatLabel = element('label', labels.seat);
    classLabel.append(classSelect);
    seatLabel.append(seatSelect);
    controls.append(classLabel, seatLabel);

    const viewport = element('div', '', 'cabin-viewport');
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', labels.title);
    viewport.tabIndex = 0;
    const diagram = element('div', '', 'cabin-diagram');
    const map = element('div', '', 'cabin-fuselage');
    const economy = layout.sections.at(-1).rows[0].blocks;
    map.style.setProperty('--cabin-columns', economy.map((block) => block.length + 'fr').join(' '));
    diagram.append(map);
    viewport.append(diagram);
    content.replaceChildren(element('p', labels.example), legend, controls, seatDetails, viewport);
    let buttons = [];

    function showSeat(id) {
      const prior = buttons.find((button) => button.getAttribute('aria-pressed') === 'true');
      prior?.setAttribute('aria-pressed', 'false');
      const current = buttons.find((button) => button.value === id);
      selected = current?.value ?? '';
      seatSelect.value = selected;
      seatDetails.textContent = current?.getAttribute('aria-label') ?? labels.choose;
      if (current) current.setAttribute('aria-pressed', 'true');
    }

    function startAt(button) {
      const previous = map.querySelector('button[tabindex="0"]');
      if (previous) previous.tabIndex = -1;
      if (button) button.tabIndex = 0;
    }

    function drawRows() {
      const fragment = document.createDocumentFragment();
      buttons = [];
      seatSelect.replaceChildren(new Option(labels.choose, ''));
      const wc = new Map(layout.wc);
      function addWc(row) {
        const placement = wc.get(row);
        if (!placement) return;
        const fixture = element('div', '', 'cabin-wc');
        fixture.append(element('span', 'WC'));
        if (placement === 'both') fixture.append(element('span', 'WC'));
        fragment.append(fixture);
      }
      for (const section of layout.sections) {
        if (cabinClass && section.cabin !== cabinClass) continue;
        const heading = element('h3', labels[section.cabin], 'cabin-class-heading');
        heading.dataset.cabinClass = section.cabin;
        fragment.append(heading);
        for (const row of section.rows) {
          addWc(row.number);
          if (row.exit) fragment.append(element('div', labels.exitLabel, 'cabin-exit'));
          const line = element('div', '', 'cabin-row');
          line.dataset.cabinClass = section.cabin;
          line.dataset.row = row.number;
          if (row.wing) {
            const [start, end] = layout.wings;
            const depth = (row.number - start) / (end - start);
            const extension = (part) => 0.4 + 2.3 * (part < 0.7 ? part / 0.7 : (1 - part) / 0.3);
            const nextDepth = Math.min(1, depth + 1 / (end - start));
            line.style.setProperty('--wing-top', extension(depth) + 'rem');
            line.style.setProperty('--wing-bottom', extension(nextDepth) + 'rem');
            line.classList.add('cabin-wing');
          }
          for (const block of row.blocks) {
            const group = element('div', '', 'cabin-seat-group');
            for (const seat of block) {
              const button = element('button', seat.id, 'cabin-seat');
              button.type = 'button';
              button.value = seat.id;
              button.tabIndex = -1;
              const description = describedSeat(seat, labels);
              button.setAttribute('aria-label', description);
              button.setAttribute('aria-pressed', 'false');
              buttons.push(button);
              group.append(button);
              seatSelect.append(new Option(description, seat.id));
            }
            line.append(group);
          }
          fragment.append(line);
        }
      }
      if (!cabinClass || cabinClass === layout.sections.at(-1).cabin) addWc(layout.lastRow + 1);
      map.replaceChildren(fragment);
      showSeat(selected);
      startAt(buttons.find((button) => button.value === selected) ?? buttons[0]);
    }

    classSelect.addEventListener('change', () => {
      cabinClass = classSelect.value;
      drawRows();
    });
    seatSelect.addEventListener('change', () => {
      showSeat(seatSelect.value);
      startAt(buttons.find((button) => button.value === selected) ?? buttons[0]);
    });
    map.addEventListener('click', (event) => {
      const button = event.target.closest('.cabin-seat');
      if (button) {
        startAt(button);
        showSeat(button.value);
      }
    });
    map.addEventListener('keydown', (event) => {
      const button = event.target.closest('.cabin-seat');
      if (!button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const index = buttons.indexOf(button);
      let next;
      if (event.key === 'ArrowLeft') next = buttons[index - 1];
      if (event.key === 'ArrowRight') next = buttons[index + 1];
      if (event.key === 'Home') next = buttons[0];
      if (event.key === 'End') next = buttons.at(-1);
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        const row = Number(button.closest('[data-row]').dataset.row);
        const adjacent = map.querySelector(
          '[data-row="' + (row + (event.key === 'ArrowUp' ? -1 : 1)) + '"]',
        );
        const center = button.offsetLeft + button.offsetWidth / 2;
        next = Array.from(adjacent?.querySelectorAll('button') ?? []).reduce((best, candidate) => {
          const distance = (seat) => Math.abs(seat.offsetLeft + seat.offsetWidth / 2 - center);
          return !best || distance(candidate) < distance(best) ? candidate : best;
        }, null);
      }
      if (!next) return;
      event.preventDefault();
      startAt(next);
      next.focus();
    });
    drawRows();
  }

  disclosure.addEventListener('toggle', draw);

  return (observation, locale) => {
    const next =
      observation.status === 'live' ? resolveCabinLayout(observation.data.aircraft) : null;
    labels = copy[locale];
    if (layout !== next) {
      if (content.contains(document.activeElement)) summary.focus();
      layout = next;
      cabinClass = '';
      selected = '';
      drawnLayout = null;
      content.replaceChildren();
      disclosure.open = false;
    }
    disclosure.hidden = !layout;
    unavailable.hidden = observation.status !== 'live' || Boolean(layout);
    if (!unavailable.hidden) unavailable.textContent = labels.unavailable;
    summary.textContent = labels.title;
    draw();
  };
}
