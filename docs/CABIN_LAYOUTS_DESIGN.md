# Version 5 cabin layouts

Decided by the owner on 22.12.2026 (#244): the cabins belong to Denis Aviation, one for every family, whatever the callsign of the flight. Version 5 (#253) takes the short Boeing 737 from the 737-500 and the 787 from the 787-10. Version 4 (#249) split the Boeing 737, gave the 777-200 three classes and the small cabin to Cessna. Version 3 was #244. Version 2 (#242) copied one airline for each type, version 1 (#68, #116) had fictional rows. Requirements DA-FR-107, 108, 110, 158, 169, 170. Acceptance TCS-BOOK-01, 11, 13, 14, 15, 16. The data are in `src/data/cabin-layouts.js`, the drawing in `src/booking/aircraft-drawing.js` and `src/booking/seat-art.js`.

## Cabins

| Template | Starting point                                                                                       | First         | Business                | Comfort   | Economy           | Total | Toilets |
| -------- | ---------------------------------------------------------------------------------------------------- | ------------- | ----------------------- | --------- | ----------------- | ----: | ------: |
| E190     | [Finnair Embraer 190](https://www.aerolopa.com/ay-e90)                                               | —             | —                       | —         | 1–25, 100         |   100 |       2 |
| B737     | [UTair 737-500](https://airseatmap.com/ru/airlines/utair-aviation/utair-aviation-boeing-737-500-735) | —             | —                       | —         | 1–21, 126         |   126 |       3 |
| B737-900 | [Smartwings 737-900ER](https://www.aerolopa.com/qs-739)                                              | —             | —                       | —         | 1–36, 212         |   212 |       3 |
| A320     | [easyJet A320](https://www.aerolopa.com/u2-320-2)                                                    | —             | —                       | —         | 1–30, 180         |   180 |       3 |
| A321     | [Turkish Airlines A321](https://www.aerolopa.com/tk-32r-2)                                           | —             | 1–4, 16                 | —         | 6–33, 164         |   180 |       3 |
| A330     | [Delta A330-900](https://www.aerolopa.com/dl-339)                                                    | —             | 1–7, 28                 | 20–23, 28 | 30–58, 224        |   280 |       7 |
| A350     | [British Airways A350-1000](https://www.aerolopa.com/ba-type-351)                                    | 1–2, 8        | 5–12, 14–16, 44         | 20–23, 32 | 30–35, 40–60, 228 |   312 |       8 |
| B787     | [KLM 787-10](https://www.aerolopa.com/kl-781-3cl)                                                    | 1–2, 8        | 3–9, 28                 | 11–14, 28 | 17–45, 252        |   316 |       7 |
| B777-200 | [British Airways 777-200ER, Gatwick](https://www.aerolopa.com/ba-77s)                                | —             | 1–3, 12                 | 10–16, 56 | 20–45, 252        |   320 |      10 |
| B777-300 | [ANA 777-300ER](https://www.aerolopa.com/nh-77w-1)                                                   | 1–2, 8        | 5–16, 48                | 25–27, 24 | 30–46, 156        |   236 |      10 |
| B747     | [Lufthansa 747-8](https://www.aerolopa.com/lh-74h)                                                   | 1–3, 8        | 4–9 and upper 81–87, 64 | 21–25, 40 | 16–20, 27–49, 254 |   366 |      12 |
| A380     | [Emirates A380](https://www.aerolopa.com/ek-388m-m)                                                  | upper 1–4, 14 | upper 6–26, 76          | 33–40, 56 | 52–88, 341        |   487 |      15 |

E190, A320, A321 and A380 keep the rows and the seats of each class. The table counts a combined lavatory as one room. The A330 is the airline's cabin without the lone seat 8A. The B737 has the 126 seats of the 737-500 of UTair and [airBaltic](https://seatmap.org/en/airlines/air-baltic/air-baltic-boeing-737-500-735) and the exit row 10 of airBaltic. The B737-900 keeps the rows, the number of seats, the exits 17 and 18 and the toilets of Smartwings. The number of seats of the A350, B787, B777-200, B777-300 and B747 is the project's own; the B787 keeps the 28 Comfort and 252 Economy seats, the exit row 30 and the placement of KLM’s service zones, with 8 seats of First and 28 of Business in place of 38 of Business; the 777-200 keeps the 252 Economy seats of British Airways.

The 737-800 and the MAX 8 (39.5 m) have the cabin of the 737-900 (42.1 m), because the 737-500 is only 31 m long.

By the owner's decision of 28.12.2026 (#295) three more types use a cabin that exists: the Airbus A340 that of the A330 (one fuselage; the drawing has four engines), the MD-11 that of the 777-200, the Boeing 757 that of the B737-900 (both have six seats across). The drawing of the MD-11 has no third engine in the tail.

The small cabin E190 serves every aircraft below the B737, whatever its real size: E-Jets, A220, CRJ and every civil Cessna. All of them are drawn as the Embraer 190, with the engines under the wing.

Chosen by the project, because the source text does not give it:

- which rows are shorter than the others, so that the number of seats is exactly the one above; the B737 has 21 full rows; in the B737-900 rows 27, at the door behind the wing, and 36 have no A and F;
- the letters of seats: 2-2 is AC/DF, 1-2-1 is A/DG/K, 2-4-2 is AC/DEFG/HK, 2-3-2 is AC/DEG/HK, 3-3-3 is ABC/DFG/HJK, 3-4-3 is ABC/DEFG/HJK in every type;
- most kitchens and doors, the second exit row of the A321 (21), the bar behind Business on the upper deck of the A380 with its place;
- in a wide cabin the first Economy row behind a pair of doors is an exit row and has extra legroom.

The booking reveal is staggered only on decks of up to 200 seats. Denser decks, including the 212-seat B739, are immediately interactive without hundreds of opacity animations. Reduced motion is always respected; aircraft geometry, capacity and tariffs are unchanged (#656).

## Special seats

| Seat                 | Where                                                                | Price |
| -------------------- | -------------------------------------------------------------------- | ----- |
| First row            | Economy behind a wall, a kitchen or a toilet, not at an exit         | +10 % |
| Quiet row            | two rows in the middle of a part of Economy, named in the data       | +3 %  |
| Last row             | Economy in front of a kitchen or a toilet; the back does not recline | −10 % |
| Right by the window  | Business 1-2-1, odd rows, seats A and K                              | —     |
| Side by side for two | Business 1-2-1, even rows, seats D and G                             | —     |

The highest premium applies once (DA-FR-110); the last row takes 10 % off the result. A special row has its own tint and a sign on the hull. The booking key lists exit, first and quiet rows; the last row is explained only on the seat itself and in the catalogue key (#654). The seat's words are on the ticket and in its accessible name.

## Drawing

The aircraft is light: a white fuselage with windows, six panes of the cockpit, a long tail cone with the fin seen from above. The wing starts at 34.5 % of the length and its chord at the fuselage is 22.5 %, close to real airliners, whatever the rows; the engines hang under it, two or four on the B747 and the A380, with a metal lip and a pylon. Doors are orange with an arrow, the seats of an exit row are orange too. Lavatories and galleys sit in the plan’s service zones. A combined lavatory is one larger enclosure with a single icon. Aisles remain open between separate service blocks. The number of a row is in the middle of every aisle, between the seats at both sides of it (DA-FR-292). Every class has its own chair: First is a closed room with a bed, an armchair, a table and a door; Business in a wide cabin is an open chair with a footrest, a table and a shell behind the back, by the window and by the aisle in turn; Business in a narrow cabin is an armchair with a footrest; Comfort has armrests and a headrest; Economy is plain. A taken seat of any class is a grey hatched rectangle. A cell of a seat is at least 24 by 24 px under a finger and 20 by 24 px under a mouse. On a wide page a short cabin is stretched to the width of the page; a long one is pressed together with its nose and tail, and when it still does not fit, the aircraft stands nose up as on a phone. The field of the aircraft has no slider of its own (DA-FR-246). On especially narrow inner fields, including the 286 px field of a 320 px screen, the drawing first compacts the unused lateral aisle and skin width so the window-side seat buttons remain inside the field without changing seat assignments (#627).

The A380 and the B747 have the switch «Нижний этаж / Верхний этаж» with the classes of each deck; the scheme opens on the deck of the chosen seat. The upper deck of the B747 is drawn without wings.

The outermost seats by the fuselage have the window attribute. Seats beside an aisle have the aisle attribute. A single seat beside both has both attributes. Other seats have the standard position. Window, aisle and middle are location labels and carry the same base price within their class. Exit-row and extra-legroom attributes can coexist. Each version has stable seat IDs; the service refuses a reservation made for another version. The class, the attributes and the price are in the accessible name of every seat.

## Type resolution

| Template | ICAO designators                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------- |
| E190     | E170, E75S, E75L, E190, E195, E290, E295, BCS1, BCS3, CRJ1, CRJ2, CRJ7, CRJ9, CRJX; Cessna: see below |
| B737     | B731, B732, B733, B734, B735, B736, B737, B37M                                                        |
| B737-900 | B738, B739, B38M, B39M, B3XM, B752, B753                                                              |
| B777-200 | B772, B77L, MD11                                                                                      |
| B777-300 | B773, B77W                                                                                            |
| B787     | 7                                                                                                     |
| A320     | A318, A319, A320, A19N, A20N                                                                          |
| A321     | 3                                                                                                     |
| A330     | 7                                                                                                     |
| A350     | 8                                                                                                     |
| B747     | 12                                                                                                    |
| A380     | 15                                                                                                    |

Cessna designators of the small cabin, from the [ICAO list](https://cfapps.icao.int/doc8643/8643_List3.cfm?mfc=CESSNA) without military, agricultural and one-off types: C120, C140, C150, C152, C162, C170, C172, C72R, C175, C177, C77R, C180, C182, C82R, C82S, C82T, C185, C195, C205, C206, T206, C207, C210, P210, T210, C240, COL3, COL4, C303, C310, C320, C335, C336, C337, P337, C340, C402, C404, C411, C414, C421, C425, C441, C208, F406, C02T, C04T, C06T, C07T, C10T, C14T, C21T, C500, C501, C510, C525, C25A, C25B, C25C, C25M, C526, C550, C551, C55B, C560, C56X, C650, C680, C68A, C700, C750.

Read the existing VATSIM flight-plan aircraft field, with `aircraft_short` preferred. Preserve the reported token for display and flight identity. Match normalized exact designators only and retain the existing `aircraft_faa` display fallback. An unknown, unsupported, or explicitly cargo-only code has no map. Mixed-use designators such as A332 identify the family; the feed cannot establish passenger versus converted cargo configuration from that code alone. B77F, A337 and aircraft outside the table have no map.

Sources for designator and layout conventions: [VATSIM data feed](https://vatsim.dev/api/data-api/get-network-data/), [ICAO Doc 8643](https://www.icao.int/operational-safety/doc-8643-aircraft-type-designators), [ICAO aircraft appendix](https://www.icao.int/sites/default/files/environmental-protection/CORSIA/Documents/CERT%202025/CERT-2025-Design-Development-and-Validation.pdf), [Boeing airport planning manuals](https://www.boeing.com/commercial/airports/plan-manuals), [Airbus A320 planning manual](https://www.airbus.com/sites/default/files/2023-05/Airbus-techdata-AC-A320_0523.pdf), [Airbus A350](https://www.aircraft.airbus.com/en/aircraft/a350/a350-1000). Manufacturer diagrams serve as structural references. The cabins are listed above with their sources.

## Version 6 cabin layouts

Version 6 applies to the aircraft below. Older reservations keep the version and family printed on their itinerary. This leaves the original maps available for existing flights and for aircraft that still use them, including B735, B773, MD-11, A340, the 737 MAX family and Cessna. The ICAO code on a ticket is preserved. B772 is the 777-200 family identifier used for the 777-200ER template.

| Aircraft           | First | Business | Comfort | Economy | Total | ESE / budget | Service reference                                                                                                                                                                                  |
| ------------------ | ----: | -------: | ------: | ------: | ----: | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B762 / B763 / B764 |     — |        — |      30 |     151 |   181 | 196 / 240    | [Boeing 767-200 planning arrangement](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/767_REV_K.pdf#page=36), [Delta 767-300ER](https://www.delta.com/us/en/aircraft/boeing/767-300er) |
| B788               |     — |       20 |      28 |     171 |   219 | 273 / 290    | [ANA 787-8](https://www.ana.co.jp/en/jp/guide/prepare/seatmap/international/b787_8/)                                                                                                               |
| B789               |     — |       28 |      42 |     180 |   250 | 327 / 340    | [ANA 787-9](https://www.ana.co.jp/en/jp/guide/prepare/seatmap/international/b787_9/)                                                                                                               |
| B78X               |     4 |       32 |      35 |     207 |   278 | 375.5 / 390  | [KLM 787-10](https://www.aerolopa.com/kl-781), [Boeing 787 planning manual](https://www.boeing.com/content/dam/boeing/boeingdotcom/commercial/airports/acaps/787_ACAP_Rev_Q.pdf#page=27)           |
| A332 / A338        |     — |       24 |       — |     184 |   208 | 256 / 280    | [Delta A330-200](https://www.delta.com/us/en/aircraft/airbus/a330-200)                                                                                                                             |
| A333 / A339        |     — |       20 |      32 |     192 |   244 | 300 / 320    | [Delta A330-300](https://www.delta.com/us/en/aircraft/airbus/a330-300), [Corsair A330-900](https://www.aerolopa.com/ss-339)                                                                        |
| A359               |     6 |       32 |       — |     210 |   248 | 342 / 360    | [Qatar A350-900](https://www.qatarairways.com/en-na/fleet/airbus-a350.html)                                                                                                                        |
| A35K               |    15 |       32 |      24 |     170 |   241 | 392 / 410    | [Qatar A350-1000](https://www.aerolopa.com/qr-351-1)                                                                                                                                               |
| B772               |     — |       42 |      24 |     190 |   256 | 331 / 350    | [British Airways 777-200ER](https://www.aerolopa.com/ba-77l)                                                                                                                                       |
| B77L               |    12 |       42 |       — |     170 |   224 | 335 / 350    | [Emirates 777-200LR](https://www.aerolopa.com/ek-77lk)                                                                                                                                             |
| B77W               |     8 |       48 |      32 |     190 |   278 | 398 / 420    | [ANA 777-300ER](https://www.aerolopa.com/nh-77w-1), [Boeing 777 door stations](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/777_2lr_3er_f.pdf#page=33)                              |
| CRJ7               |     — |        — |       — |      68 |    68 | —            | [CRJ700 planning manual](https://manualzz.com/doc/23680190/bombardier-crj-700-aircraft-airport-planning-manual)                                                                                    |
| BCS1 / BCS3        |     — |        — |       — |     115 |   115 | —            | [Delta A220-100](https://www.delta.com/us/en/aircraft/airbus/a220-100)                                                                                                                             |
| A319               |     — |       12 |       — |     114 |   126 | —            | [Delta A319](https://www.aerolopa.com/dl-319)                                                                                                                                                      |
| B736               |     — |        — |       — |     120 |   120 | —            | [Boeing 737NG planning manual](https://www.boeing.com/commercial/airports/plan-manuals)                                                                                                            |
| B737               |     — |        — |       — |     144 |   144 | —            | [Boeing 737NG planning manual](https://www.boeing.com/commercial/airports/plan-manuals)                                                                                                            |
| B738               |     — |       16 |       — |     150 |   166 | —            | [ANA B737-800](https://www.ana.co.jp/en/jp/guide/prepare/seatmap/domestic/)                                                                                                                        |

ESE means economy seat equivalents and is a project budget. The cabin geometry is schematic. The service references guide the positions of forward, mid-cabin and aft fixtures and cross-aisles, while Denis Aviation sets the classes and row counts. The common B767 uses the shorter -200 arrangement, including one pair of overwing hatches. Longer B767 variants can have different door options. The common A220 is drawn to the -100 template. The CRJ700 has a forward service/entry zone, two overwing rows and a rear lavatory.

The A350 First has three independent suites per row (1–1–1) and the A350 Economy uses 3–4–3. The B777 First uses 1–2–1 and its Business uses paired 2–2–2 seats. B767 Comfort uses 2–2–2, its Economy uses 2–3–2. The A330-300/-900 Comfort ends with a 2–0–2 row around a centre lavatory. The B767 rear Economy also uses a 2–0–2 row around the centre lavatory. No facility can be sold as a seat. In version 6 the drawing places pair-door markers in a dedicated cross-aisle and shows service fixtures beyond that clear strip.

### Rollout and rollback

Release Pages with both map versions before updating the independently deployed Worker. Use test flights to verify the displayed version, seat availability, quote and a pre-departure SkyMiles change. The Worker selects version 6 for a new sale where that map exists. To use version 5 for new, unbound sales during rollback set the Worker variable `CABIN_LAYOUT_V6=false`; types without a version 5 return unavailable. A flight with an existing reservation always keeps its stored version, including during rollback. Deployments that remove version 6 cannot serve such a flight. The aircraft-change operation continues to use the newest catalogue and should be tested separately before enabling a live release. Historical virtual-economy entries keep the original version 5 lookup; newly recorded flights carry the version used for their calculation.
