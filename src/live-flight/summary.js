// Route progress by flight phase and whole recorded pilot hours for the live flight card.
const PROGRESS = {
  gate: 0,
  pushback: 0.03,
  taxiOut: 0.06,
  takeoff: 0.1,
  climb: 0.2,
  cruise: 0.5,
  descent: 0.8,
  approach: 0.9,
  landing: 0.95,
  taxiIn: 0.98,
  parked: 1,
};

export function routeProgress(phase) {
  return Object.hasOwn(PROGRESS, phase) ? PROGRESS[phase] : null;
}

export function recordedHours(minutes) {
  return Number.isSafeInteger(minutes) && minutes >= 0 ? Math.floor(minutes / 60) : null;
}
