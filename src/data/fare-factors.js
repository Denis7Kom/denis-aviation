// What a seat costs against an ordinary Economy seat (DA-FR-110). The service counts the fare with
// these numbers and the page shows them in the legend of the seat scheme.
const classFactors = { economy: 1, comfort: 1.5, business: 3, first: 6 };
const seatFactors = { standard: 1, aisle: 1, window: 1.05, exit: 1.1, extraLegroom: 1.2 };

// Only the highest premium of the seat applies.
export function fareFactor({ cabin, attributes }) {
  return classFactors[cabin] * Math.max(1, ...attributes.map((id) => seatFactors[id]));
}
