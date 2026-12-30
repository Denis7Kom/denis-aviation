/**
 * Fleet indices are persistent references in the flight log. Append; do not reorder.
 * `next` marks a model that is no longer shown in the hangar (DA-FR-350).
 */
export const fleet = [
  { code: 'B77W', name: 'Boeing 777-300ER', len: 73.9, span: 64.8, r: 3.1, winglet: 0 },
  { code: 'A339', name: 'Airbus A330-900', len: 63.7, span: 64, r: 2.82, winglet: 3 },
  { code: 'A333', name: 'Airbus A330-300', len: 63.7, span: 60.3, r: 2.82, winglet: 1.4, next: 6 },
  { code: 'A35K', name: 'Airbus A350-1000', len: 73.8, span: 64.75, r: 2.98, winglet: 3.4 },
  { code: 'B737', name: 'Boeing 737-700', len: 33.63, span: 35.8, r: 1.88, winglet: 2.4, next: 7 },
  { code: 'A321', name: 'Airbus A321-200', len: 44.51, span: 34.1, r: 1.975, winglet: 0.75 },
  { code: 'A332', name: 'Airbus A330-200', len: 58.8, span: 60.3, r: 2.82, winglet: 1.4 },
  { code: 'B738', name: 'Boeing 737-800', len: 39.47, span: 35.8, r: 1.88, winglet: 2.4 },
  { code: 'E190', name: 'Embraer E190', len: 36.24, span: 28.72, r: 1.505, winglet: 1.9 },
  // `overall` is the published length to the tips of the tailplane; the fuselage is shorter.
  {
    code: 'CRJ7',
    name: 'Bombardier CRJ700ER',
    len: 31.2,
    overall: 32.3,
    span: 23.24,
    r: 1.345,
    winglet: 1.6,
  },
];

/** A model that has left the hangar keeps its place in the list and opens the one that replaced it. */
export const hangarIndex = (index) => fleet[index]?.next ?? (fleet[index] ? index : 0);
