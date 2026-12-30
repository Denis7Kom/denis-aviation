// Which flight «Кто на борту» shows when nobody has chosen one (DA-FR-253, 390).
const LOST_FOR = 12 * 3600_000;

// The live flight is 'on' until it ends; one that ended or was lost within 12 hours is 'past'; an
// older record is nothing. A flight that was lost before it moved is not on either.
export function stateOf(live, now) {
  if (['planned', 'active'].includes(live?.status)) return 'on';
  if (!live || now - live.telemetryTime > LOST_FOR) return '';
  if (live.status === 'uncertain') return live.blockOffAt ? 'on' : '';
  return 'past';
}

export const nearestSold = (flights) =>
  flights
    .filter(({ status, tickets }) => status === 'published' && tickets)
    .toSorted((a, b) => a.departsAt - b.departsAt)[0];
