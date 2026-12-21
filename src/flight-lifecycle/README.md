# src/flight-lifecycle

Flight phase rules shared by the live card and the collector. `phase.js` defines the ordered phases (gate to parked), when booking is allowed and how gates are shown. `store.js` reads the public flight and gate documents from Firestore. Design: [flight lifecycle and gates](../../docs/FLIGHT_LIFECYCLE_AND_GATES_DESIGN.md). Tests: `tests/flight-lifecycle.cjs`.
