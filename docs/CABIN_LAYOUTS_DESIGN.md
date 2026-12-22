# Version 2 cabin layouts

Decided by the owner on 22.12.2026 (#242): every aircraft type has the cabin of one real airline, whatever the callsign of the flight. Version 1 (#68, #116) had fictional rows and one standard for the toilets. Requirements DA-FR-107, DA-FR-108, DA-FR-158 and DA-FR-169. Acceptance TCS-BOOK-01, TCS-BOOK-11, TCS-BOOK-13. The data are in `src/data/cabin-layouts.js`, the drawing in `src/booking/aircraft-drawing.js`.

## Cabins

| Template | Cabin taken from                                                  | First         | Business                 | Comfort   | Economy           | Total | Toilets |
| -------- | ----------------------------------------------------------------- | ------------- | ------------------------ | --------- | ----------------- | ----: | ------: |
| B737     | [Delta 737-800](https://www.aerolopa.com/dl-73h)                  | —             | 1–4, 16                  | 10–18, 54 | 19–33, 90         |   160 |       3 |
| A320     | [Delta A320](https://www.aerolopa.com/dl-320)                     | —             | 1–4, 16                  | 10–12, 18 | 13–33, 123        |   157 |       3 |
| A321     | [Delta A321neo](https://www.aerolopa.com/dl-3ne)                  | —             | 1–5, 20                  | 10–20, 63 | 21–39, 111        |   194 |       4 |
| A330     | [Delta A330-900](https://www.aerolopa.com/dl-339)                 | —             | 1–8, 29                  | 20–23, 28 | 30–58, 224        |   281 |       8 |
| A350     | [British Airways A350-1000](https://www.aerolopa.com/ba-type-351) | —             | 1–11, 15–17, 56          | 20–26, 56 | 30–35, 40–59, 219 |   331 |       9 |
| B787     | [ANA 787-9](https://www.aerolopa.com/nh-789-2)                    | —             | 1–11, 40                 | 15–16, 14 | 20–42, 192        |   246 |       8 |
| B777-200 | [British Airways 777-200](https://www.aerolopa.com/ba-type-77l)   | —             | 1–14, 48                 | 15–19, 40 | 25–44, 184        |   272 |       8 |
| B777-300 | [ANA 777-300ER](https://www.aerolopa.com/nh-77w-1)                | 1–2, 8        | 5–20, 64                 | 25–27, 24 | 30–42, 116        |   212 |      10 |
| B747     | [Lufthansa 747-8](https://www.aerolopa.com/lh-74h)                | 1–3, 8        | 4–11 and upper 81–88, 80 | 21–25, 32 | 16–20, 27–49, 244 |   364 |      13 |
| A380     | [Emirates A380](https://www.aerolopa.com/ek-388m-m)               | upper 1–4, 14 | upper 6–26, 76           | 33–40, 56 | 52–88, 341        |   487 |      17 |

Taken from the source: rows of each class, number of seats of each class, seats across, number of toilets and the row they stand at, exits over the wing of the B737 and the A320.

Chosen by the project, because the source text does not give it:

- which rows are shorter than the others; they are chosen so that the number of seats is exactly that of the airline;
- the letters of seats: 1-2-1 is A/DG/K, 2-4-2 is AC/DEFG/HK, 2-3-2 is AC/DEG/HK, 3-3-3 is ABC/DFG/HJK, 3-4-3 is ABC/DEFG/HJK in every type;
- the kitchens except those of the B787, the doors, the toilets of the B777-300 behind row 42 (one in each lane), the exits over the wing of the A321;
- the split of Comfort and Economy of the A321: the source gives them together;
- in a wide cabin the first Economy row behind a pair of doors is an exit row and has extra legroom.

## Drawing

The aircraft is light: a white fuselage with windows and a cockpit, wings with flaps, two engines or four on the B747 and the A380, a tailplane. Doors are orange with an arrow. Toilets and kitchens stand where the plan has them. The number of a row is in the aisle. First and Business in a wide cabin are chairs inside their own walls. A cell of a seat is at least 24 by 24 px. On a wide page a short cabin is stretched to the width of the page, a long one scrolls sideways.

The A380 and the B747 have the switch «Нижний этаж / Верхний этаж» with the classes of each deck; the scheme opens on the deck of the chosen seat. The upper deck of the B747 is drawn without wings.

The outermost seats by the fuselage have the window attribute. Seats beside an aisle have the aisle attribute. A single seat beside both has both attributes. Other seats have the standard position. Exit-row and extra-legroom attributes can coexist. Each version has stable seat IDs; the service refuses a reservation made for another version. The class, the attributes and the price are in the accessible name of every seat.

## Type resolution

| Template | ICAO designators                                                             |
| -------- | ---------------------------------------------------------------------------- |
| B737     | B731, B732, B733, B734, B735, B736, B737, B738, B739, B37M, B38M, B39M, B3XM |
| B777-200 | B772, B77L                                                                   |
| B777-300 | B773, B77W                                                                   |
| B787     | B788, B789, B78X                                                             |
| A320     | A318, A319, A320, A19N, A20N                                                 |
| A321     | A321, A21N                                                                   |
| A330     | A332, A333, A338, A339                                                       |
| A350     | A359, A35K                                                                   |
| B747     | B741, B742, B743, B744, B748, B74S                                           |
| A380     | A388                                                                         |

Read the existing VATSIM flight-plan aircraft field, with `aircraft_short` preferred. Preserve the reported token for display and flight identity. Match normalized exact designators only and retain the existing `aircraft_faa` display fallback. An unknown, unsupported, or explicitly cargo-only code has no map. Mixed-use designators such as A332 identify the family; the feed cannot establish passenger versus converted cargo configuration from that code alone. B77F, A337 and aircraft outside the table have no map.

Sources for designator and layout conventions: [VATSIM data feed](https://vatsim.dev/api/data-api/get-network-data/), [ICAO Doc 8643](https://www.icao.int/operational-safety/doc-8643-aircraft-type-designators), [ICAO aircraft appendix](https://www.icao.int/sites/default/files/environmental-protection/CORSIA/Documents/CERT%202025/CERT-2025-Design-Development-and-Validation.pdf), [Boeing airport planning manuals](https://www.boeing.com/commercial/airports/plan-manuals), [Airbus A320 planning manual](https://www.airbus.com/sites/default/files/2023-05/Airbus-techdata-AC-A320_0523.pdf), [Airbus A350](https://www.aircraft.airbus.com/en/aircraft/a350/a350-1000). Manufacturer diagrams serve as structural references. The cabins are listed above with their sources.
