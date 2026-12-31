# Fleet catalog and cabin configuration

Reference: DA-FLEET · Version: 0.1.6 · Status: Review draft

## Current renderer catalog

Source: [src/data/aircraft.js](../src/data/aircraft.js) at baseline 3.11.1 / 60456ea5. The values below are stored renderer parameters, not independently verified certified aircraft specifications.

| Persistent index | Code | Aircraft            | Length parameter                                | Span parameter |
| ---------------- | ---- | ------------------- | ----------------------------------------------- | -------------- |
| 0                | B77W | Boeing 777-300ER    | 73.9                                            | 64.8           |
| 1                | A339 | Airbus A330-900     | 63.7                                            | 64             |
| 2                | A333 | Airbus A330-300     | 63.7                                            | 60.3           |
| 3                | A35K | Airbus A350-1000    | 73.8                                            | 64.75          |
| 4                | B737 | Boeing 737-700      | 33.63                                           | 35.8           |
| 5                | A321 | Airbus A321-200     | 44.51                                           | 34.1           |
| 6                | A332 | Airbus A330-200     | 58.8                                            | 60.3           |
| 7                | B738 | Boeing 737-800      | 39.47                                           | 35.8           |
| 8                | E190 | Embraer E190        | 36.24                                           | 28.72          |
| 9                | CRJ7 | Bombardier CRJ700ER | 31.2 for the fuselage, 32.3 with the tail plane | 23.24          |

Models 2 and 4 have left the choice in the hangar on 2026-12-29 and stay for the flight log; `next` names the model shown instead.

The home page type catalog (DA-FR-261) lists 20 owner-provided aircraft-type captions from `src/data/hangar-types.js`. It is not a count of aircraft actually flown or of selectable 3D models. The interactive hangar (DA-FR-350) shows eight currently selectable 3D models: ten persistent renderer entries, minus the two replaced models above. The home link and hangar heading distinguish these counts in RU/EN/IT.

Existing indices are persistent flight-log references: append new renderer models instead of reordering them. Preserve the existing geometry and renderer invariants in [architecture](architecture.md).

## References of the models

What each model of the hangar is compared with (DA-FR-314). A photograph is opened at its source and is not copied into the repository. Dimensions below were read on 2026-12-29 in the linked articles; the documents of the manufacturers ([Airbus](https://www.aircraft.airbus.com/en/customer-care/fleet-wide-care/airport-operations-and-aircraft-characteristics/aircraft-characteristics), [Boeing](https://www.boeing.com/commercial/airports/plan-manuals)) have the last word and have **not** been read yet.

| Code | Shape: length and span in metres                                                                                     | Livery                                                                                                                          | Reference aircraft                                                                                                                                                                                                                       | Known differences and open checks                                                                                                                                                                                                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B77W | 73.86 and 64.80 ([source](https://en.wikipedia.org/wiki/Boeing_777))                                                 | Aeroflot, real                                                                                                                  | [RA-73131](https://www.jetphotos.com/photo/11137831)                                                                                                                                                                                     | The folds of the ribbon on the fin are simplified to one; the emblem under the name is a small sign                                                                                                                                                                  |
| A339 | 63.69 and 64.00 ([source](https://en.wikipedia.org/wiki/Airbus_A330neo))                                             | Condor «Island», green stripes, real                                                                                            | [D-ANRA](https://simpleflying.com/condor-2nd-airbus-a330neo-delivery/), [D-ANRE](https://commons.wikimedia.org/wiki/File:Condor_Airbus_A330-900_D-ANRE_departing_Boston_June_2025_4.jpg)                                                 | The bird of the badge is simplified; the web address is missing                                                                                                                                                                                                      |
| A333 | 63.66 or 63.69 and 60.30 ([source](https://en.wikipedia.org/wiki/Airbus_A330))                                       | American, real until 2020                                                                                                       | [N270AY](https://simpleflying.com/american-airlines-airbus-a330-update-2023/)                                                                                                                                                            | Not shown in the hangar any more: the A330-200 has taken its place                                                                                                                                                                                                   |
| A35K | 73.79 and 64.75 ([source](https://en.wikipedia.org/wiki/Airbus_A350))                                                | 100 years of Lufthansa, real                                                                                                    | [D-AIFA](https://newsroom.lufthansagroup.com/en/lufthansas-first-airbus-a350-1000-arrives-with-a-special-livery/) and [renders of the six aircraft](https://www.flightradar24.com/blog/aviation-news/lufthansa-100th-anniversary-fleet/) | The large crane on the hull is drawn with straight edges by eye; the crane of the fin is simplified                                                                                                                                                                  |
| B737 | 33.63, span not found ([source](https://en.wikipedia.org/wiki/Boeing_737_Next_Generation))                           | S7, own combination as far as known: [the history of its fleet](https://simpleflying.com/s7-airlines-history/) names no 737-700 | Paint: S7 737-800 [RA-73667](https://www.planespotters.net/airframe/boeing-737-800-ra-73667-s7-airlines/ejnook)                                                                                                                          | Not shown in the hangar any more: the 737-800 has taken its place                                                                                                                                                                                                    |
| A321 | 44.51 and 35.80 with sharklets ([source](https://en.wikipedia.org/wiki/Airbus_A321)); the model has fences and 34.10 | Spirit, real                                                                                                                    | [N587NK](https://www.jetphotos.com/info/A32X-2476) for the shape, [N657NK](https://www.airteamimages.com/airbus-a321_N657NK_spirit-airlines_377327) for the paint                                                                        | The model names CFM56-5B; [one source](https://theflight.info/airbus-a321-200-spirit-airlines-photos-and-description-of-the-plane/) gives IAE V2533-A5 for Spirit. The photographs of N657NK show sharklets (35.80 m); the fences and the span of the model are kept |
| A332 | 58.82 and 60.30 ([source](https://en.wikipedia.org/wiki/Airbus_A330))                                                | American, real until 2020                                                                                                       | [N286AY](<https://commons.wikimedia.org/wiki/File:American_Airlines_A330-200_(N286AY)_@_FRA,_Feb_2017.jpg>)                                                                                                                              | The head of the eagle in the flight symbol is simplified                                                                                                                                                                                                             |
| B738 | 39.47 and 35.79 with winglets ([source](https://en.wikipedia.org/wiki/Boeing_737_Next_Generation))                   | S7, real                                                                                                                        | [VP-BDF](https://commons.wikimedia.org/wiki/File:S7_Airlines,_VP-BDF,_Boeing_737-8Q8.jpg)                                                                                                                                                | The passengers on the hull are drawn freely, not traced                                                                                                                                                                                                              |
| E190 | 36.24 and 28.72 ([source](https://en.wikipedia.org/wiki/Embraer_E-Jet_family))                                       | Alitalia, real from 2011 to 2021                                                                                                | [EI-RNE](https://commons.wikimedia.org/wiki/File:Embraer_190-100STD,_Alitalia_CityLiner_JP7384049.jpg)                                                                                                                                   | Doors, windows, nose, fin and engine positions are measured on the photograph. «Alitalia» is set in another typeface                                                                                                                                                 |
| CRJ7 | 32.3 and 23.24 ([source](https://en.wikipedia.org/wiki/Bombardier_CRJ700_series))                                    | Delta Connection, real                                                                                                          | [N659CA](https://commons.wikimedia.org/wiki/File:N659CA_-_Bombardier_CRJ-700_-_Delta_Connection_at_Nashville_International_-_June_5,_2012.jpg)                                                                                           | Doors, windows, nose, fin and engine positions are measured on the photograph                                                                                                                                                                                        |

Letters are drawn from Manrope, the typeface of the site, and from the earlier marks; they are not the typefaces of the airlines.

Corrected on 2026-12-29 (DA-FR-352 to 354): stepped edges of the letters, hexagonal cabin windows, long and thin pylons, and the wings of the Boeing 777-300ER, A330 and A350, which stood about five metres too far aft. The place was read on a straight side photograph of the A330-200; the wheelbase of the Boeing 777-300ER, 31.2 m, is confirmed by a table of ICAO. The wheelbases used for the A330-200 (22.2 m), A330-900 (25.4 m) and A350-1000 (32.5 m) are **not** confirmed by a document yet.

Drawn on 2026-12-30 by photographs of the reference aircraft (DA-FR-410 to 414): noses and panes, the four liveries of DA-FR-412, registrations and antennas. Places were read by eye on photographs, to about 0.3 m; static ports and service panels are typical places, not those of the manual.

Doors are simplified (DA-FR-381): one path for all passenger doors, and all of them open together. That the cargo doors of the E190 open outward, and that those of the Boeing 737 open inward, is not confirmed by a document of the manufacturer. What is behind a door is a plain doorway without a cabin.

Still open: enlarged more than twice, the Boeing 737 has small ripples under the centre pane of the windscreen; the documents of the manufacturers could not be opened.

## Cabin configuration

Booking templates are independent of the existing 3D renderer catalog and its persistent indices. A family template means an original top-view fuselage and one standardized fictional seating plan, not an airline-specific replica. Preserve the actual reported aircraft variant in flight records, while selecting the matching shared template automatically. Do not expose implementation grouping in passenger-facing labels. A318/A319/A320 share the A320 template; a B737-800 uses the long B737-900 template; an A330-900 uses A330.

| Cabin template | Aircraft variants / families to map (verified aliases at implementation) | Release scope              |
| -------------- | ------------------------------------------------------------------------ | -------------------------- |
| B737           | Boeing 737-100 to 737-700, 737 MAX 7                                     | Initial                    |
| B777-200       | Boeing 777-200 passenger variants, including 200ER/LR, and MD-11         | Initial                    |
| B777-300       | Boeing 777-300 passenger variants, including 300ER                       | Initial                    |
| B787           | Boeing 787 passenger family                                              | Initial                    |
| A320           | Airbus A318, A319, A320, including applicable variants                   | Initial                    |
| A321           | Airbus A321 family                                                       | Initial                    |
| A330           | Airbus A330 family, including A330-900, and Airbus A340                  | Initial                    |
| A350           | Airbus A350 family                                                       | Initial                    |
| A380           | Airbus A380 (A388)                                                       | Added in #116              |
| B747           | Boeing 747 passenger variants (B741–B744, B748, B74S)                    | Added in #116              |
| B737-900       | Boeing 737-800, 737-900, 737 MAX 8, 9 and 10, Boeing 757                 | Added with the real cabins |
| E190           | Embraer E-Jets, Airbus A220, CRJ and civil Cessna aircraft               | Added with the real cabins |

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
