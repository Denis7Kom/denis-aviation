# Version 1 cabin layouts

Approved for Issue #68; B747 and A380 added for Issue #116. Requirements DA-FR-107 and DA-FR-108. Acceptance TCS-BOOK-01, including DA-TF-BOOK-01-B.

## Layouts

All ten layouts are original, fictional standards for the simulator. The table gives inclusive row ranges from nose to tail. A dash means the class is absent. Each slash in a seat pattern represents an aisle. For example, row 10 with pattern ABC/DEF contains seats 10A through 10F.

| Template | First      | Business      | Comfort          | Economy            | Total |
| -------- | ---------- | ------------- | ---------------- | ------------------ | ----: |
| B737     | —          | 1–3 AB/EF     | 4–6 ABC/DEF      | 7–25 ABC/DEF       |   144 |
| B777-200 | —          | 1–7 A/DG/K    | 8–11 AC/DEFG/HK  | 12–34 ABC/DEFG/HJK |   290 |
| B777-300 | 1–2 A/DG/K | 3–10 A/DG/K   | 11–14 AC/DEFG/HK | 15–43 ABC/DEFG/HJK |   362 |
| B787     | —          | 1–7 A/DG/K    | 8–11 AC/DFG/HK   | 12–35 ABC/DFG/HJK  |   272 |
| A320     | —          | 1–3 AB/EF     | 4–6 ABC/DEF      | 7–23 ABC/DEF       |   132 |
| A321     | —          | 1–4 AB/EF     | 5–8 ABC/DEF      | 9–33 ABC/DEF       |   190 |
| A330     | —          | 1–7 A/DG/K    | 8–11 AC/DEFG/HK  | 12–36 AC/DEFG/HK   |   260 |
| A350     | 1–2 A/DG/K | 3–10 A/DG/K   | 11–14 AC/DEFG/HK | 15–44 ABC/DFG/HJK  |   342 |
| B747     | 1–2 A/DG/K | 3–10 AC/DG/HK | 11–20 AC/DEFG/HK | 21–52 ABC/DEFG/HJK |   456 |
| A380     | 1–3 A/DG/K | 4–14 AC/DG/HK | 15–26 AC/DEFG/HK | 27–60 ABC/DEFG/HJK |   514 |

## Seat and cabin details

| Template | Wing span along map (rows) | Exit rows | Rows with extra legroom | WC blocks                                            |
| -------- | -------------------------- | --------- | ----------------------- | ---------------------------------------------------- |
| B737     | 9–16                       | 11        | 4–6, 11                 | Left before 1, left and right after 25               |
| B777-200 | 12–24                      | 8, 24     | 8–11, 24                | Left before 1, left and right before 24 and after 34 |
| B777-300 | 15–29                      | 11, 29    | 11–14, 29               | Left before 1, left and right before 29 and after 43 |
| B787     | 13–25                      | 8, 25     | 8–11, 25                | Left before 1, left and right before 25 and after 35 |
| A320     | 8–15                       | 10        | 4–6, 10                 | Left before 1, left and right after 23               |
| A321     | 11–22                      | 12, 21    | 5–8, 12, 21             | Left before 1, left and right after 33               |
| A330     | 13–25                      | 8, 25     | 8–11, 25                | Left before 1, left and right before 25 and after 36 |
| A350     | 15–30                      | 11, 30    | 11–14, 30               | Left before 1, left and right before 30 and after 44 |
| B747     | 20–34                      | 12, 34    | 11–20, 34               | Left before 1, left and right before 34 and after 52 |
| A380     | 22–36                      | 14, 36    | 14, 15–26, 36           | Left before 1, left and right before 36 and after 60 |

WC blocks sit outside the row sequence. The map uses front-to-back row order, class headings, visible aisles, a fuselage outline, exit row space and text-free wing silhouettes. The outermost seats by the fuselage have the window attribute. Seats beside an aisle have the aisle attribute. A single seat beside both has both attributes. Other seats have the standard position. Exit-row and extra-legroom attributes can coexist. Each map version has stable seat IDs. Show seat class and attributes in localized accessible text along with color and a legend.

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

Read the existing VATSIM flight-plan aircraft field, with `aircraft_short` preferred. Preserve the reported token for display and flight identity. Match normalized exact designators only and retain the existing `aircraft_faa` display fallback. An unknown, unsupported, or explicitly cargo-only code has no map. Mixed-use designators such as A332 identify the family; the feed cannot establish passenger versus converted cargo configuration from that code alone. A380, B747, B77F, A337 and aircraft outside the table have no map. The preview has no booking action.

Sources for designator and layout conventions: [VATSIM data feed](https://vatsim.dev/api/data-api/get-network-data/), [ICAO Doc 8643](https://www.icao.int/operational-safety/doc-8643-aircraft-type-designators), [ICAO aircraft appendix](https://www.icao.int/sites/default/files/environmental-protection/CORSIA/Documents/CERT%202025/CERT-2025-Design-Development-and-Validation.pdf), [Boeing airport planning manuals](https://www.boeing.com/commercial/airports/plan-manuals), [Airbus A320 planning manual](https://www.airbus.com/sites/default/files/2023-05/Airbus-techdata-AC-A320_0523.pdf), [Airbus A350](https://www.aircraft.airbus.com/en/aircraft/a350/a350-1000). The counts, seat patterns and positions are project choices. Manufacturer diagrams serve as structural references.
