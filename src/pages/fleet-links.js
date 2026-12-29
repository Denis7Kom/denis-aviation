import { fleet } from '../data/aircraft.js';

export function fleetLink(index, view) {
  const query = new URLSearchParams({ aircraft: index });
  if (view) query.set('view', view);
  return (document.body?.dataset.siteRoot ?? '../') + 'fleet/?' + query + '#flying';
}
// The type of a flight as a link to its model, or as plain text without one (DA-FR-299).
export function aircraftMark(aircraft, words, name = aircraft) {
  const model = fleet.findIndex(({ code }) => code === aircraft);
  const mark = document.createElement(model < 0 ? 'span' : 'a');
  mark.textContent = name;
  if (model < 0) return mark;
  mark.href = fleetLink(model);
  mark.setAttribute('aria-label', `${words}: ${name}`);
  return mark;
}
export function savedAircraft() {
  const index = Number(window.DKAviation.read('dk-aviation-aircraft'));
  return Number.isInteger(index) && fleet[index] ? index : 0;
}
