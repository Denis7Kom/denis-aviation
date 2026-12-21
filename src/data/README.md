# src/data

Static data modules. Changing seats, cabin positions or aircraft indices is a versioned change; see the notes in each file.

| File                               | Content                                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------- |
| `aircraft.js`                      | Renderer fleet catalog. Indices are persistent flight-log references: append, never reorder |
| `cabin-layouts.js`                 | Ten airline-neutral cabin templates and the aircraft type to template mapping               |
| `airports.js`, `airport-labels.js` | Airport list and labels for the destinations map                                            |
| `flights.js`, `sample-flights.js`  | Flight log entries and illustrative samples (not imported logs)                             |

Related: [fleet and cabins](../../docs/FLEET.md), [cabin layouts](../../docs/CABIN_LAYOUTS_DESIGN.md). Tests: `tests/cabin-layouts.cjs`, `tests/flight-core.cjs`.
