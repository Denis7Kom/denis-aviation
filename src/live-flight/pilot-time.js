export function recordedPilotMinutes(sessions) {
  const intervals = sessions
    .map(({ start, end }) => {
      const first = Date.parse(start);
      const last = Date.parse(end);
      if (!Number.isFinite(first) || !Number.isFinite(last) || last < first) {
        throw new Error('Pilot history contains an invalid interval');
      }
      return [first, last];
    })
    .sort((a, b) => a[0] - b[0]);

  let milliseconds = 0;
  let previousEnd = -Infinity;
  for (const [start, end] of intervals) {
    milliseconds += Math.max(0, end - Math.max(start, previousEnd));
    previousEnd = Math.max(end, previousEnd);
  }
  return Math.floor(milliseconds / 60_000);
}
