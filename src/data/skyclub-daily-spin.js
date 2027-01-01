// Sector units are half-percent increments. Server and wheel share exact geometry.
const values = {
  10: [10, 'blue-45'],
  20: [8, 'blue-57b'],
  35: [8, 'green-23'],
  50: [8, 'green-42'],
  75: [9, 'violet-48'],
  100: [7, 'violet-34'],
  200: [10, 'red-35'],
  500: [2, 'amber-74'],
};
let cursor = 0;
export const dailySectors = Object.freeze(
  [
    10, 35, 20, 75, 10, 50, 20, 100, 35, 10, 20, 50, 200, 10, 35, 75, 20, 10, 100, 50, 35, 20, 10,
    500,
  ].map((sm) => {
    const [units, color] = values[sm];
    const start = cursor;
    cursor += units;
    return Object.freeze({ sm, start, end: cursor, color });
  }),
);
export const dailyRewards = Object.freeze(
  Object.keys(values)
    .map(Number)
    .map((sm) => Object.freeze({ sm, color: values[sm][1] })),
);
export function dailySectorFor(unit) {
  return dailySectors.findIndex(({ start, end }) => unit >= start && unit < end);
}
export function dailyRotation(sector) {
  const { start, end } = dailySectors[sector];
  return 360 - ((start + end) / 400) * 360;
}
