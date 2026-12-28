# Fleet catalog and cabin configuration

Reference: DA-FLEET · Version: 0.1.1 · Status: Review draft

## Current renderer catalog

Source: [src/data/aircraft.js](../src/data/aircraft.js) at baseline 3.11.1 / 60456ea5. The values below are stored renderer parameters, not independently verified certified aircraft specifications.

| Persistent index | Code                                                     | Aircraft                                                   | Length parameter           | Span parameter |
| ---------------- | -------------------------------------------------------- | ---------------------------------------------------------- | -------------------------- | -------------- |
| 0                | B77W                                                     | Boeing 777-300ER                                           | 73.9                       | 64.8           |
| 1                | A339                                                     | Airbus A330-900                                            | 63.7                       | 64             |
| 2                | A333                                                     | Airbus A330-300                                            | 63.7                       | 60.3           |
| 3                | A35K                                                     | Airbus A350-1000                                           | 73.8                       | 64.75          |
| 4                | E190                                                     | Embraer E-Jets, Airbus A220, CRJ and civil Cessna aircraft | Added with the real cabins |
| B737             | Boeing 737-100 to 737-700, 737 MAX 7                     | Initial                                                    |
| B737-900         | Boeing 737-800, 737-900, 737 MAX 8, 9 and 10, Boeing 757 | Added with the real cabins                                 |
| 5                | A321                                                     | Airbus A321-200                                            | 44.51                      | 34.1           |

Existing indices are persistent flight-log references: append new renderer models instead of reordering them. Preserve the existing geometry and renderer invariants in [architecture](architecture.md).

## Cabin configuration

Booking templates are independent of the existing 3D renderer catalog and its persistent indices. A family template means an original top-view fuselage and one standardized fictional seating plan, not an airline-specific replica. Preserve the actual reported aircraft variant in flight records, while selecting the matching shared template automatically. Do not expose implementation grouping in passenger-facing labels. A318/A319/A320 share the A320 template; a B737-800 uses the long B737-900 template; an A330-900 uses A330.

| Cabin template | Aircraft variants / families to map (verified aliases at implementation) | Release scope |
| -------------- | ------------------------------------------------------------------------ | ------------- |
| B737           | Boeing 737 passenger variants, including 737-700/800                     | Initial       |
| B777-200       | Boeing 777-200 passenger variants, including 200ER/LR, and MD-11         | Initial       |
| B777-300       | Boeing 777-300 passenger variants, including 300ER                       | Initial       |
| B787           | Boeing 787 passenger family                                              | Initial       |
| A320           | Airbus A318, A319, A320, including applicable variants                   | Initial       |
| A321           | Airbus A321 family                                                       | Initial       |
| A330           | Airbus A330 family, including A330-900, and Airbus A340                  | Initial       |
| A350           | Airbus A350 family                                                       | Initial       |
| A380           | Airbus A380 (A388)                                                       | Added in #116 |
| B747           | Boeing 747 passenger variants (B741–B744, B748, B74S)                    | Added in #116 |

The [version 5 cabin layouts](CABIN_LAYOUTS_DESIGN.md) record the supported VATSIM designators, class and seat counts, row plans and fixtures. The live preview resolves recognized designators centrally and keeps the original reported type on the flight panel. Unsupported aircraft do not have a default layout.

### Cabin plan and assets

One configuration per template at launch, independent of airline; new revisions are versioned, not retroactive. Use real published airline layouts as factual references if permitted, then draw original or appropriately licensed visual assets without carrier branding. Removing logos does not grant permission to copy a third-party diagram. Validate source rights, row/seat numbering and the layout before activation; do not claim that the standardized plan represents any specific airline's aircraft.

| Required                                                                                                                    | Deferred                                       |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Top-view original fuselage, numbered seats, cabin-class boundaries, aisles, WC labels, unlabelled wings                     | Galleys, bars, lounges and other special zones |
| Economy, Comfort, Business, First if supported by that template; distinguish with color and accessible text                 | Carrier-specific seating configurations        |
| Seat position/comfort attributes, meaningful legend, accessible alternative labels/list, available/occupied/selected states | —                                              |

The Home live panel offers a class filter, a visual map and a native seat list with localized seat details in RU/EN/IT. The preview is read-only. Availability and booking state belong to #74. See [RAD](RAD.md), DA-FR-107–110, and the [test specification](TEST_STRATEGY.md).

### Pricing policy

The base fictional fare counts the distance and the filed duration (#89). See [RAD](RAD.md#34-passenger-booking-business-rules) for the approved premium hierarchy, non-stacking rule and approved numerical parameters.
