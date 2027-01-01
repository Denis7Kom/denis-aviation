# Changelog

The complete list of changes of each version, with its pull requests, is in [GitHub Releases](https://github.com/Denis7Kom/denis-aviation/releases). This file tells in short what each published version brought. Versions are published automatically; a patch without a visible change is only in Releases.

## Unreleased

- Reduced Firestore reads when checking which displayed flights the signed-in passenger has booked.

- Show combined lavatories as one cabin room and give ordinary window, aisle and middle seats the same price.

- Added fleet-specific seat maps with door clearances, galleys and lavatories, and retained the original map on existing reservations.
- SkyClub 2.0 adds XP, unlimited levels, SkyMiles that do not expire, an opt-in ranking with time and metric filters, and virtual seat purchases with a takeoff charge and pre-takeoff refund. The Worker flags control the rollout.

## 4.24.x — 2026-12-28

- Fixed: the callsign and the status of the flight no longer cover the site header while the page scrolls (#303).

## 4.23.x — 2026-12-28

- The silhouette of the aircraft is in sight at once, the seats light up from the nose to the tail (#288).
- Fixed: the collector no longer loses a flight at cruise speed because the VATSIM feed is late (#292).

## 4.22.0 — 2026-12-22

- One beige ticket from the form to the PDF, with movement while it is issued (#285).

## 4.21.0 — 2026-12-22

- Names of passengers on the taken seats; privacy policy 2.1 (#282).

## 4.20.0 — 2026-12-22

- Administrator page «Админка»: the aircraft with its passengers and all tools of the owner (#279).

## 4.19.0 — 2026-12-22

- The name from the ticket is remembered for the next one; the nickname field is gone (#277).

## 4.18.0 — 2026-12-22

- New order of the Cabinet: journeys and tiers, tickets and requests, settings (#273).

## 4.17.0 and 4.17.1 — 2026-12-22

- A control tower instead of the radar game on Home (#267), withdrawn the same day; the radar is back (#270).

## 4.16.0 and 4.16.1 — 2026-12-22

- Land on the Home map, a small radar game, the privacy policy in English (#262, #264).

## 4.15.0 — 2026-12-22

- The arrival estimate counts climb, descent and approach (#259).

## 4.14.0 and 4.14.1 — 2026-12-22

- Cabins after the Boeing 737-500 and 787-10 (#254); readable small text (#257).

## 4.13.0 — 2026-12-22

- Two Boeing 737 cabins, new drawing of seats and aircraft (#250).

## 4.12.0 — 2026-12-22

- The aircraft at sunset when nobody flies, the podium above the clouds, tiers as a climb (#236, #238, #241).
- Own cabin for every aircraft family (#243, #245).
- Controllers, ATIS, diversions and the calendar of VATSIM events (#247).

## 4.11.0 — 2026-12-22

- Seat scheme of the whole aircraft, tearing ticket, weather in words (#228, #231).
- Gates and ticket discount set by the owner (#233).

## 4.10.0 — 2026-12-22

- Tickets for a planned flight, podium of passengers (#225).

## 4.9.0 and 4.9.1 — 2026-12-22

- Flight, booking and top passengers as one block (#219); ranking by hours, credited right after the landing (#222).

## 4.8.0 — 2026-12-22

- The nearest planned flight from the filed plan (#216).

## 4.7.0 and 4.7.1 — 2026-12-22

- The email provider stays active in quiet months (#210); layout of the Cabinet (#213).

## 4.6.0 — 2026-12-22

- Booking and club hours follow the VATSIM feed without the program on the owner's computer (#192).
- Ticket as a boarding pass with PDF and by email, notification channels (#199, #203, #207).
- Requests page in the style of the site (#191).

## 4.2.0 to 4.5.0 — 2026-12-21

- Privacy policy and consent, Telegram for passengers, notices about gates (#154, #155, #157).
- Sections as long pages, new Home, «Игра», SkyClub and administrator panel (#164, #166, #168, #170, #172).
- Menu item «Билеты», SkyClub podium, live card and boarding pass in one style (#181, #184, #189).

## 4.1.0 — 2026-12-21

- Navigation after the approved mockup E (#151).

## 4.0.0 — 2026-12-21

- Five sections with a personal Cabinet menu, Home order, «Симуляция», administrator panel (#133, #136, #138, #140, #142, #144). See the [release notes](docs/RELEASE_NOTES_4_0.md).
- Telegram alerts show the details of the request (#131).

## 3.13.0 and 3.13.1 — 2026-12-21

- Fare by distance and filed duration; no plan, no registration (#107).
- Planned, estimated and actual arrival times, route summary, pilot hours (#106, #115).
- Recovery of own tickets, top three passengers (#110, #112).
- Cabins of the Boeing 747 and Airbus A380 (#117); booking under the live flight on Home (#119).
- Node.js 24; one failed push no longer blocks the others; the notifier is deployed with the site (#97, #124, #126).

## 3.12.0 — 2026-12-20

- Separate pages with common RU/EN/IT navigation and offline support (#76).
- VATSIM live flight with radio, METAR and pilot hours (#77).
- MSFS 2020 collector, flight phases and gates (#78).
- Cabin maps, reservation service and private tickets (#80, #81).
- Passenger account, SkyClub hours, tiers and visited airports (#82).
- Engineering documentation, repository rules and templates (#65).

## 3.11.1 — 2026-12-15

The published [v3.11.1 release](https://github.com/Denis7Kom/denis-aviation/releases/tag/v3.11.1) identifies the addition of CodeQL, dependency review, Dependabot and security policy in [PR #57](https://github.com/Denis7Kom/denis-aviation/pull/57). See the [release comparison](https://github.com/Denis7Kom/denis-aviation/compare/v3.11.0...v3.11.1) for the recorded changes.
