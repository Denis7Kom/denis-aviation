import { fleet } from '../data/aircraft.js';

export function fleetLink(index, view) {
  const query = new URLSearchParams({ aircraft: index });
  if (view) query.set('view', view);
  return '../fleet/?' + query + '#flying';
}
export function savedAircraft() {
  const index = Number(window.DKAviation.read('dk-aviation-aircraft'));
  return Number.isInteger(index) && fleet[index] ? index : 0;
}
