const ROWS = 5;

// The next flights of the schedule, the nearest first (DA-FR-259).
export const upcoming = (list, now) =>
  list
    .filter(({ departsAt, status }) => departsAt > now && status !== 'completed')
    .sort((a, b) => a.departsAt - b.departsAt)
    .slice(0, ROWS);
