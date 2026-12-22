# Version 3 cabin layouts

Decided by the owner on 22.12.2026 (#244): the cabins belong to Denis Aviation, one for every family, whatever the callsign of the flight. Version 2 (#242) copied one airline for each type, version 1 (#68, #116) had fictional rows. Requirements DA-FR-107, 108, 110, 158, 169, 170. Acceptance TCS-BOOK-01, 11, 13, 14. The data are in `src/data/cabin-layouts.js`, the drawing in `src/booking/aircraft-drawing.js` and `src/booking/seat-art.js`.

## Cabins

| Template | Starting point                                                    | First         | Business                | Comfort   | Economy           | Total | Toilets |
| -------- | ----------------------------------------------------------------- | ------------- | ----------------------- | --------- | ----------------- | ----: | ------: |
| E190     | [Finnair Embraer 190](https://www.aerolopa.com/ay-e90)            | —             | —                       | —         | 1–25, 100         |   100 |       2 |
| B737     | [Ryanair 737-800](https://www.aerolopa.com/fr-738)                | —             | —                       | —         | 1–33, 189         |   189 |       3 |
| A320     | [easyJet A320](https://www.aerolopa.com/u2-320-2)                 | —             | —                       | —         | 1–30, 180         |   180 |       3 |
| A321     | [Turkish Airlines A321](https://www.aerolopa.com/tk-32r-2)        | —             | 1–4, 16                 | —         | 6–33, 164         |   180 |       4 |
| A330     | [Delta A330-900](https://www.aerolopa.com/dl-339)                 | —             | 1–8, 29                 | 20–23, 28 | 30–58, 224        |   281 |       8 |
| A350     | [British Airways A350-1000](https://www.aerolopa.com/ba-type-351) | 1–2, 8        | 5–12, 14–16, 44         | 20–23, 32 | 30–35, 40–60, 228 |   312 |       9 |
| B787     | [ANA 787-9](https://www.aerolopa.com/nh-789-2)                    | —             | 1–7, 28                 | 15–17, 21 | 20–43, 207        |   256 |       8 |
| B777-200 | [Asiana 777-200ER](https://www.aerolopa.com/oz-772-2)             | —             | 7–12, 24                | —         | 28–60, 278        |   302 |       9 |
| B777-300 | [ANA 777-300ER](https://www.aerolopa.com/nh-77w-1)                | 1–2, 8        | 5–16, 48                | 25–27, 24 | 30–46, 156        |   236 |      10 |
| B747     | [Lufthansa 747-8](https://www.aerolopa.com/lh-74h)                | 1–3, 8        | 4–9 and upper 81–87, 64 | 21–25, 40 | 16–20, 27–49, 254 |   366 |      13 |
| A380     | [Emirates A380](https://www.aerolopa.com/ek-388m-m)               | upper 1–4, 14 | upper 6–26, 76          | 33–40, 56 | 52–88, 341        |   487 |      17 |

E190, B737, A320, A321, B777-200, A330 and A380 keep the rows, the seats of each class and the toilets of the airline. The number of seats of the A350, B787, B777-300 and B747 is the project's own.

The small cabin E190 serves every aircraft below the B737, whatever its real size: E-Jets, A220 and CRJ. All of them are drawn as the Embraer 190, with the engines under the wing.

Chosen by the project, because the source text does not give it:

- which rows are shorter than the others, so that the number of seats is exactly the one above; in the B737 there is no row 13 and row 1 has only ABC;
- the letters of seats: 2-2 is AC/DF, 1-2-1 is A/DG/K, 2-4-2 is AC/DEFG/HK, 2-3-2 is AC/DEG/HK, 3-3-3 is ABC/DFG/HJK, 3-4-3 is ABC/DEFG/HJK in every type;
- most kitchens and doors, the second exit row of the A321 (21), the bar behind Business on the upper deck of the A380 with its place;
- in a wide cabin the first Economy row behind a pair of doors is an exit row and has extra legroom.

## Special seats

| Seat                 | Where                                                                | Price |
| -------------------- | -------------------------------------------------------------------- | ----- |
| First row            | Economy behind a wall, a kitchen or a toilet, not at an exit         | +10 % |
| Quiet row            | two rows in the middle of a part of Economy, named in the data       | +3 %  |
| Last row             | Economy in front of a kitchen or a toilet; the back does not recline | −10 % |
| Right by the window  | Business 1-2-1, odd rows, seats A and K                              | —     |
| Side by side for two | Business 1-2-1, even rows, seats D and G                             | —     |

The highest premium applies once (DA-FR-110); the last row takes 10 % off the result. A special row has its own tint, a sign on the hull and a line in the key. The seat's words are on the ticket and in its accessible name.

## Drawing

The aircraft is light: a white fuselage with windows and a cockpit, wings with flaps, two engines or four on the B747 and the A380, a tailplane. Doors are orange with an arrow. Toilets and kitchens stand where the plan has them. The number of a row is in the aisle. Every class has its own chair: First is a suite with a door, a screen and a table; Business in a wide cabin is a bed-seat with a table inside its own walls, by the window and by the aisle in turn; Business in a narrow cabin is an armchair with a footrest; Comfort has armrests and a headrest; Economy is plain. A cell of a seat is at least 24 by 24 px. On a wide page a short cabin is stretched to the width of the page, a long one scrolls sideways.

The A380 and the B747 have the switch «Нижний этаж / Верхний этаж» with the classes of each deck; the scheme opens on the deck of the chosen seat. The upper deck of the B747 is drawn without wings.

The outermost seats by the fuselage have the window attribute. Seats beside an aisle have the aisle attribute. A single seat beside both has both attributes. Other seats have the standard position. Exit-row and extra-legroom attributes can coexist. Each version has stable seat IDs; the service refuses a reservation made for another version. The class, the attributes and the price are in the accessible name of every seat.

## Type resolution

| Template | ICAO designators                                                                   |
| -------- | ---------------------------------------------------------------------------------- |
| E190     | E170, E75S, E75L, E190, E195, E290, E295, BCS1, BCS3, CRJ1, CRJ2, CRJ7, CRJ9, CRJX |
| B737     | B731, B732, B733, B734, B735, B736, B737, B738, B739, B37M, B38M, B39M, B3XM       |
| B777-200 | B772, B77L                                                                         |
| B777-300 | B773, B77W                                                                         |
| B787     | B788, B789, B78X                                                                   |
| A320     | A318, A319, A320, A19N, A20N                                                       |
| A321     | A321, A21N                                                                         |
| A330     | A332, A333, A338, A339                                                             |
| A350     | A359, A35K                                                                         |
| B747     | B741, B742, B743, B744, B748, B74S                                                 |
| A380     | A388                                                                               |

Read the existing VATSIM flight-plan aircraft field, with `aircraft_short` preferred. Preserve the reported token for display and flight identity. Match normalized exact designators only and retain the existing `aircraft_faa` display fallback. An unknown, unsupported, or explicitly cargo-only code has no map. Mixed-use designators such as A332 identify the family; the feed cannot establish passenger versus converted cargo configuration from that code alone. B77F, A337 and aircraft outside the table have no map.

Sources for designator and layout conventions: [VATSIM data feed](https://vatsim.dev/api/data-api/get-network-data/), [ICAO Doc 8643](https://www.icao.int/operational-safety/doc-8643-aircraft-type-designators), [ICAO aircraft appendix](https://www.icao.int/sites/default/files/environmental-protection/CORSIA/Documents/CERT%202025/CERT-2025-Design-Development-and-Validation.pdf), [Boeing airport planning manuals](https://www.boeing.com/commercial/airports/plan-manuals), [Airbus A320 planning manual](https://www.airbus.com/sites/default/files/2023-05/Airbus-techdata-AC-A320_0523.pdf), [Airbus A350](https://www.aircraft.airbus.com/en/aircraft/a350/a350-1000). Manufacturer diagrams serve as structural references. The cabins are listed above with their sources.
