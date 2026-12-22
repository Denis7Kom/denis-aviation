// What a seat costs against an ordinary Economy seat (DA-FR-110). The service counts the fare with
// these numbers and the page shows them in the legend of the seat scheme.
const classFactors = { economy: 1, comfort: 1.5, business: 3, first: 6 };
const seatFactors = {
  standard: 1,
  aisle: 1,
  quiet: 1.03,
  window: 1.05,
  front: 1.1,
  exit: 1.1,
  extraLegroom: 1.2,
};

// The back of a seat in the last row does not recline.
const lastRow = 0.9;

// Only the highest premium of the seat applies.
export function fareFactor({ cabin, attributes }) {
  const premium = Math.max(1, ...attributes.map((id) => seatFactors[id] ?? 1));
  return classFactors[cabin] * premium * (attributes.includes('last') ? lastRow : 1);
}
