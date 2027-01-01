import { createSeatMap, findSeat, seatFacts } from '../booking/seat-map.js';
import { resolveCabinLayout } from '../data/cabin-layouts.js';
import { confirm } from './confirm.js';
import { copy, language, note } from './copy.js';

function cell(content) {
  const node = document.createElement('td');
  node.append(content);
  return node;
}

// One aircraft and its passengers (DA-FR-177, 199).
function createFlightCard(card, cancel) {
  const find = (name) => card.querySelector('[data-admin-' + name + ']');
  const line = find('flight');
  const count = find('count');
  const message = find('flight-note');
  const details = find('manifest-details');
  const seatLine = find('seat');
  const table = find('table');
  const result = find('ticket-note');
  const body = find('rows');
  let data = null;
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

  function cancelButton(row, layout) {
    const { cancelTicket, ticketWindow: words } = copy[language()];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = cancelTicket;
    button.setAttribute('aria-label', `${cancelTicket}: ${row.seat}, ${row.passenger}`);
    button.addEventListener('click', async () => {
      const { callsign, departure, arrival, departsAt } = data.flight;
      const when = new Intl.DateTimeFormat(language(), {
        dateStyle: 'long',
        timeStyle: 'short',
        hourCycle: 'h23',
        timeZone: 'UTC',
      });
      const route = [callsign, `${departure} → ${arrival}`].filter(Boolean).join(' ');
      const seat = [row.seat, facts(row, layout).cabin].filter(Boolean).join(', ');
      const agreed = await confirm({
        ...words,
        lead: words.lead(route + (departsAt ? `, ${when.format(departsAt)} UTC` : '')),
        facts: [row.passenger, seat, row.reference].map((value, i) => [words.rows[i], value]),
      });
      if (!agreed) return;
      card.inert = true;
      const code = await cancel(row.reference);
      card.inert = false;
      note(result, code);
      result.focus();
    });
    return button;
  }

  function render() {
    const text = copy[language()];
    const { flight, rows, current } = data;
    const layout = resolveCabinLayout(flight.aircraft, flight);
    const date = new Intl.DateTimeFormat(language(), { dateStyle: 'medium', timeStyle: 'short' });
    const departureTime = new Intl.DateTimeFormat(language(), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'UTC',
      hourCycle: 'h23',
    });
    line.textContent = [flight.callsign, `${flight.departure} → ${flight.arrival}`, flight.aircraft]
      .filter(Boolean)
      .join(', ');
    details.textContent = [
      current ? text.currentManifest : '',
      flight.departsAt ? departureTime.format(flight.departsAt) + ' UTC' : '',
      flight.registration,
    ]
      .filter(Boolean)
      .join(' · ');
    details.hidden = !details.textContent;
    const seats = layout?.sections.flatMap(({ rows: lines }) =>
      lines.flatMap(({ blocks }) => blocks.flat()),
    );
    count.textContent = text.occupied(rows.length, seats?.length);
    note(message, !layout ? 'noCabin' : !rows.length ? 'empty' : '');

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
    find('cancel').hidden = !data.open;
    table.querySelectorAll('th').forEach((header, i) => {
      header.textContent = text.manifestHeaders[i];
    });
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
          ...(data.open ? [cell(cancelButton(row, layout))] : []),
        );
        return item;
      }),
    );
  }

  return {
    render,
    show(nextData) {
      const unchanged = data && JSON.stringify(data) === JSON.stringify(nextData);
      data = nextData;
      if (!unchanged) render();
    },
    destroy: scheme.destroy,
  };
}

// The overview keeps each aircraft's seat selection and map across automatic refreshes.
export function createAboard(card, cancel) {
  const list = card.querySelector('[data-admin-manifests]');
  const template = card.querySelector('[data-admin-manifest-template]');
  const message = card.querySelector('[data-admin-manifest-note]');
  const cards = new Map();
  let ids = new Map();

  function clear(id, entry) {
    entry.aircraft.destroy();
    entry.node.remove();
    cards.delete(id);
  }

  return {
    render() {
      for (const { aircraft } of cards.values()) aircraft.render();
    },
    show(manifests) {
      ids = new Map(
        manifests
          .filter(({ scheduleId }) => scheduleId)
          .map(({ id, scheduleId }) => [scheduleId, id]),
      );
      const seen = new Set(manifests.map(({ id }) => id));
      for (const [id, entry] of cards) if (!seen.has(id)) clear(id, entry);
      manifests.forEach((manifest, index) => {
        let entry = cards.get(manifest.id);
        if (!entry) {
          const node = template.content.firstElementChild.cloneNode(true);
          entry = { node, aircraft: createFlightCard(node, cancel) };
          cards.set(manifest.id, entry);
        }
        const place = list.children[index] ?? null;
        if (place !== entry.node) list.insertBefore(entry.node, place);
        entry.aircraft.show(manifest);
      });
      note(message, manifests.length ? '' : 'none');
    },
    focus(id) {
      const entry = cards.get(ids.get(id) ?? id);
      if (!entry) return false;
      entry.node.querySelector('[data-admin-flight]').focus({ preventScroll: true });
      entry.node.scrollIntoView({ block: 'start' });
      return true;
    },
    fail() {
      note(message, 'partDown');
    },
    wait() {
      ids.clear();
      for (const [id, entry] of cards) clear(id, entry);
      note(message, 'loading');
    },
  };
}
