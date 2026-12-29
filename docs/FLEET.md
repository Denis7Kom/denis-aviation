# Fleet catalog and cabin configuration

Reference: DA-FLEET · Version: 0.1.3 · Status: Review draft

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

## References of the models

What each model of the hangar is compared with (DA-FR-314). A photograph is opened at its source and is not copied into the repository. Dimensions below were read on 2026-12-29 in the linked articles; the documents of the manufacturers ([Airbus](https://www.aircraft.airbus.com/en/customer-care/fleet-wide-care/airport-operations-and-aircraft-characteristics/aircraft-characteristics), [Boeing](https://www.boeing.com/commercial/airports/plan-manuals)) have the last word and have **not** been read yet.

| Code | Shape: length and span in metres                                                                                     | Livery                                                                                                                            | Reference aircraft                                                                                                                                                | Known differences and open checks                                                                                                                                                                                                         |
| ---- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B77W | 73.86 and 64.80 ([source](https://en.wikipedia.org/wiki/Boeing_777))                                                 | Aeroflot, real                                                                                                                    | [RA-73131](https://www.jetphotos.com/photo/11137831)                                                                                                              | None recorded                                                                                                                                                                                                                             |
| A339 | 63.69 and 64.00 ([source](https://en.wikipedia.org/wiki/Airbus_A330neo))                                             | Aeroflot, own combination: no A330-900 was found in [its fleet](https://en.wikipedia.org/wiki/Aeroflot_fleet)                     | Shape: any A330-900. Paint: Aeroflot A330-300                                                                                                                     | The livery cannot be checked against a real A330-900 and is to be replaced by Condor «Island», green stripes, real: [D-ANRA](https://simpleflying.com/condor-2nd-airbus-a330neo-delivery/)                                                |
| A333 | 63.66 or 63.69 and 60.30 ([source](https://en.wikipedia.org/wiki/Airbus_A330))                                       | American, real until 2020                                                                                                         | [N270AY](https://simpleflying.com/american-airlines-airbus-a330-update-2023/)                                                                                     | Leaves the choice in the hangar for the A330-200                                                                                                                                                                                          |
| A35K | 73.79 and 64.75 ([source](https://en.wikipedia.org/wiki/Airbus_A350))                                                | American, own combination: [the order was cancelled in 2018](https://simpleflying.com/why-american-airlines-ditched-airbus-a350/) | Shape: any A350-1000. Paint: American A330                                                                                                                        | The livery cannot be checked against a real A350-1000 and is to be replaced by the centenary livery of Lufthansa, real: [D-AIFA](https://newsroom.lufthansagroup.com/en/lufthansas-first-airbus-a350-1000-arrives-with-a-special-livery/) |
| B737 | 33.63, span not found ([source](https://en.wikipedia.org/wiki/Boeing_737_Next_Generation))                           | S7, own combination as far as known: [the history of its fleet](https://simpleflying.com/s7-airlines-history/) names no 737-700   | Paint: S7 737-800 [RA-73667](https://www.planespotters.net/airframe/boeing-737-800-ra-73667-s7-airlines/ejnook)                                                   | Leaves the choice in the hangar for the 737-800                                                                                                                                                                                           |
| A321 | 44.51 and 35.80 with sharklets ([source](https://en.wikipedia.org/wiki/Airbus_A321)); the model has fences and 34.10 | Spirit, real                                                                                                                      | [N587NK](https://www.jetphotos.com/info/A32X-2476) for the shape, [N657NK](https://www.airteamimages.com/airbus-a321_N657NK_spirit-airlines_377327) for the paint | The model names CFM56-5B; [one source](https://theflight.info/airbus-a321-200-spirit-airlines-photos-and-description-of-the-plane/) gives IAE V2533-A5 for Spirit. Whether an A321 with fences wore the yellow livery is open             |

On 2026-12-29 the owner chose real liveries for the A330-900 (Condor) and the A350-1000 (Lufthansa, 100 years). They come with the new types; photographs are to be compared before painting.

Seen in the close views on 2026-12-29, by eye and without photographs, and not corrected yet:

- large letters of the liveries have stepped edges, and the cabin windows are hexagons;
- the nose of the Boeing 737 has creases under the windscreen;
- the pylons of the Boeing 737 and the Airbus A321 look long and thin.

The red and green navigation lights stood on the wrong wings and are corrected (DA-FR-319).

Planned models, appended after index 5:

| Code | Aircraft            | Livery                           | Reference aircraft                                                                                                                                                                                      |
| ---- | ------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A332 | Airbus A330-200     | American, real until 2020        | [N279AY](https://simpleflying.com/american-airlines-airbus-a330-update-2023/)                                                                                                                           |
| B738 | Boeing 737-800      | S7, real                         | [RA-73667](https://www.planespotters.net/airframe/boeing-737-800-ra-73667-s7-airlines/ejnook)                                                                                                           |
| E190 | Embraer E190        | Alitalia, real from 2011 to 2021 | [EI-RNB](https://www.airhistory.net/photo/514548/EI-RNB); EI-RND wore the SkyTeam livery                                                                                                                |
| CRJ7 | Bombardier CRJ700ER | Delta Connection, real           | N641CA of SkyWest, as named in [this repaint](https://forum.aerosoft.com/index.php?/files/file/5042-crj700er-delta-connection-n641ca-operated-by-skywest-airlines/); a photograph is still to be chosen |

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
