// The points of the pre-flight checklist and when it may be signed (DA-FR-285, 286). The page shows
// it while the document is filled in, the booking service checks it once more before the release.
export const SECTIONS = {
  documents: { site: ['fresh', 'filed', 'time', 'type'], points: ['weather', 'notam'] },
  cabin: { site: [], points: ['baggage'], numbers: ['aboard'] },
  fuel: { site: [], points: [], numbers: ['fuel'] },
  weights: { site: ['weights'], points: ['balance'] },
  aircraft: { site: ['registration', 'place'], points: ['walkaround', 'doors', 'ice'] },
};
export const POINTS = Object.values(SECTIONS).flatMap(({ points }) => points);
export const MAX = { aboard: 999, fuel: 999_999, remark: 500 };

// The weights of the plan with the fuel that was really loaded instead of the planned one.
export function weightsOf(plan, fuel) {
  const more = Number.isInteger(fuel) && Number.isInteger(plan?.ramp) ? fuel - plan.ramp : 0;
  const { zfw = [], tow = [], ldw = [] } = plan?.weights ?? {};
  return [
    ['zfw', zfw, 0],
    ['tow', tow, more],
    ['ldw', ldw, more],
  ]
    .filter(([, pair]) => pair.length === 2 && pair.every(Number.isInteger))
    .map(([code, [value, limit], extra]) => ({ code, value: value + extra, limit }));
}

// `missing` stops the release. `doubts` do not when somebody has written a remark about them.
export function review(sheet, { tickets, plan, checks }) {
  const { done = [], aboard, fuel, remark = '' } = sheet ?? {};
  const states = Object.fromEntries(checks.map(({ code, state }) => [code, state]));
  const missing = POINTS.filter((point) => !done.includes(point));
  const doubts = Object.values(SECTIONS)
    .flatMap(({ site }) => site)
    .filter((code) => code !== 'weights' && states[code] !== 'ready');
  if (!Number.isInteger(aboard)) missing.push('aboard');
  else if (aboard > tickets) missing.push('aboardOver');
  else if (aboard < tickets) doubts.push('aboard');
  if (!Number.isInteger(fuel) || !fuel) missing.push('fuel');
  else if (!Number.isInteger(plan?.ramp)) doubts.push('fuel');
  else if (fuel < plan.ramp) missing.push('fuelLow');
  const weights = weightsOf(plan, fuel);
  if (weights.some(({ value, limit }) => value > limit)) missing.push('overweight');
  else if (weights.length < 3) doubts.push('weights');
  if (doubts.length && !remark.trim()) missing.push('remark');
  return { missing, doubts, ready: !missing.length };
}
