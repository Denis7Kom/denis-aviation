import { createSeatMap, findSeat, seatFacts } from '../booking/seat-map.js';
import { resolveCabinLayout } from '../data/cabin-layouts.js';
import { copy, language, note } from './copy.js';

const over = ['completed', 'closed'];

function cell(content) {
  const node = document.createElement('td');
  node.append(content);
  return node;
}

// The aircraft of the current flight with its passengers (DA-FR-177). Reading only.
export function createAboard(card) {
  const find = (name) => card.querySelector('[data-admin-' + name + ']');
  const line = find('flight');
  const count = find('count');
  const message = find('manifest-note');
  const seatLine = find('seat');
  const table = find('table');
  const body = find('rows');
  let data = null;
  let status = '';
  let chosen = '';
  const scheme = createSeatMap(find('scheme'), choose, { manifest: true });

  function choose(seat) {
    chosen = seat;
    render();
  }

  function facts(row, layout) {
    const seat = findSeat(layout, row.seat);
    return seat ? seatFacts(seat, language()) : { cabin: row.cabin, place: '' };
  }

  function render() {
    const text = copy[language()];
    const flight = data?.flight;
    const rows = data?.rows ?? [];
    const layout = flight ? resolveCabinLayout(flight.aircraft) : null;
    const date = new Intl.DateTimeFormat(language(), { dateStyle: 'medium', timeStyle: 'short' });
    line.textContent = flight
      ? [flight.callsign, `${flight.departure} → ${flight.arrival}`, flight.aircraft]
          .filter(Boolean)
          .join(', ')
      : '';
    const seats = layout?.sections.flatMap(({ rows: lines }) =>
      lines.flatMap(({ blocks }) => blocks.flat()),
    );
    count.textContent = seats ? text.occupied(rows.length, seats.length) : '';
    let code = '';
    if (!flight) code = 'none';
    else if (over.includes(status)) code = rows.length ? 'past' : 'none';
    else if (!layout) code = 'noCabin';
    else if (!rows.length) code = 'empty';
    note(message, code);

    const names = new Map(rows.map((row) => [row.seat, row.passenger]));
    if (!names.has(chosen)) chosen = '';
    scheme.show(layout, names, chosen, language());
    const picked = rows.find((row) => row.seat === chosen);
    seatLine.hidden = !rows.length || !layout;
    if (picked) {
      const { cabin, place } = facts(picked, layout);
      const name = document.createElement('strong');
      name.textContent = `${picked.seat}, ${picked.passenger}`;
      seatLine.replaceChildren(
        name,
        ` ${[cabin, place].filter(Boolean).join(', ')}; ${text.issued} ${date.format(picked.confirmedAt)}`,
      );
    } else seatLine.textContent = text.pressSeat;

    table.hidden = !rows.length;
    body.replaceChildren(
      ...rows.map((row) => {
        const item = document.createElement('tr');
        item.toggleAttribute('data-chosen', row.seat === chosen);
        item.append(
          cell(row.seat),
          cell(row.passenger),
          cell(facts(row, layout).cabin),
          cell(date.format(row.confirmedAt)),
          cell(row.reference),
        );
        return item;
      }),
    );
  }

  return {
    render,
    show(nextData, nextStatus) {
      data = nextData;
      status = nextStatus;
      render();
    },
    fail() {
      // What is already on the page stays: the next refresh comes in a minute.
      if (!data) note(message, 'partDown');
    },
    wait() {
      data = null;
      chosen = '';
      render();
      note(message, 'loading');
    },
  };
}
