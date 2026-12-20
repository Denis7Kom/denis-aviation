# Fleet catalog and cabin configuration

Reference: DA-FLEET · Version: 0.1.0 · Status: Review draft

## Current renderer catalog

Source: [src/data/aircraft.js](../src/data/aircraft.js) at baseline 3.11.1 / 60456ea5. The values below are stored renderer parameters, not independently verified certified aircraft specifications.

| Persistent index | Code | Aircraft         | Length parameter | Span parameter |
| ---------------- | ---- | ---------------- | ---------------- | -------------- |
| 0                | B77W | Boeing 777-300ER | 73.9             | 64.8           |
| 1                | A339 | Airbus A330-900  | 63.7             | 64             |
| 2                | A333 | Airbus A330-300  | 63.7             | 60.3           |
| 3                | A35K | Airbus A350-1000 | 73.8             | 64.75          |
| 4                | B737 | Boeing 737-700   | 33.63            | 35.8           |
| 5                | A321 | Airbus A321-200  | 44.51            | 34.1           |

Existing indices are persistent flight-log references: append new renderer models instead of reordering them. Preserve the existing geometry and renderer invariants in [architecture](architecture.md).

## Future cabin configuration — accepted scope (2026-12-20)

Booking templates are independent of the existing 3D renderer catalog and its persistent indices. A family template means an original top-view fuselage and one standardized fictional seating plan, not an airline-specific replica. Preserve the actual reported aircraft variant in flight records, while selecting the matching shared template automatically. Do not expose implementation grouping in passenger-facing labels. A318/A319/A320 share the A320 template; a B737-800 uses the B737 template; an A330-900 uses A330.

| Cabin template | Aircraft variants / families to map (verified aliases at implementation) | Release scope                            |
| -------------- | ------------------------------------------------------------------------ | ---------------------------------------- |
| B737           | Boeing 737 passenger variants, including 737-700/800                     | Initial                                  |
| B777-200       | Boeing 777-200 passenger variants, including 200ER/LR                    | Initial                                  |
| B777-300       | Boeing 777-300 passenger variants, including 300ER                       | Initial                                  |
| B787           | Boeing 787 passenger family                                              | Initial                                  |
| A320           | Airbus A318, A319, A320, including applicable variants                   | Initial                                  |
| A321           | Airbus A321 family                                                       | Initial                                  |
| A330           | Airbus A330 family, including A330-900                                   | Initial                                  |
| A350           | Airbus A350 family                                                       | Initial                                  |
| A380           | Airbus A380                                                              | Deferred; no initial reservation support |
| B747           | Boeing 747 passenger family                                              | Deferred; no initial reservation support |

The mapping is a domain specification, not a validated list of available VATSIM feed codes. Verify provider fields and normalize recognized type codes centrally. Unsupported, ambiguous or non-passenger aircraft have no assumed cabin template. Never substitute an arbitrary layout.

### Cabin plan and assets

One configuration per template at launch, independent of airline; new revisions are versioned, not retroactive. Use real published airline layouts as factual references if permitted, then draw original or appropriately licensed visual assets without carrier branding. Removing logos does not grant permission to copy a third-party diagram. Validate source rights, row/seat numbering and the layout before activation; do not claim that the standardized plan represents any specific airline's aircraft.

| Required                                                                                                                    | Deferred                                       |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Top-view original fuselage, numbered seats, cabin-class boundaries, aisles, WC labels, unlabelled wings                     | Galleys, bars, lounges and other special zones |
| Economy, Comfort, Business, First if supported by that template; distinguish with color and accessible text                 | Carrier-specific seating configurations        |
| Seat position/comfort attributes, meaningful legend, accessible alternative labels/list, available/occupied/selected states | A380 and B747 cabin templates                  |

For each of the eight configurations, establish seat count, unique row/letter IDs, supported classes, row placement, seat attributes, WC and wing positioning, reference provenance and validation fixtures. Exact layouts (including cabin distribution and capacity) still require approval; no numbers are fabricated. See [RAD](RAD.md), DA-FR-107–110, [test specification](TEST_STRATEGY.md), and #68.

### Pricing policy

The base fictional fare is distance-based. See [RAD](RAD.md#34-passenger-booking-business-rules) for the approved premium hierarchy, non-stacking rule and approved numerical parameters.
