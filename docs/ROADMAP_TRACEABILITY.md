# Roadmap and requirement traceability

> **4.45.2 — current reference.** Current requirement-by-requirement evidence is in [IMPLEMENTATION_INVENTORY.md](IMPLEMENTATION_INVENTORY.md), including unknown or ambiguous statuses. The historical work packages below remain planning records rather than unqualified statements of current completion.

Reference: DA-ROADMAP · Version: 0.1.1 · Status: Draft

This is a planning document, not a claim that work has been implemented or tested. [RAD](RAD.md) distinguishes existing, partial and future requirements; [test strategy](TEST_STRATEGY.md) gives proposed scenarios. The work packages below are linked to open implementation issues where approved scope exists. Compare scope with existing work before opening any additional issue; do not create an issue for a feature already delivered.

## Dependencies and proposed work packages

| Order | Work package                                          | Requirements                    | Dependencies and exit criteria                                                                                                                                                                                                                                                                                   |
| ----- | ----------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0     | Existing notification diagnosis                       | DA-FR-NOT-001, 014              | Existing push issues #47–51; Telegram is repaired: #66 is closed, the owner confirmed the delivery on 2026-12-21. For push reproduce with authorized test data, determine active configuration and failure point. Do not claim a fix from a mock test.                                                           |
| 1     | Multipage migration and regression (#67)              | DA-FR-100; DA-NFR-001, 002, 007 | See the [route and cache map](MULTIPAGE_NAVIGATION.md) for phase-zero implementation. Phase-zero scenarios TCS-REG-01 through 04 must pass before passenger system implementation.                                                                                                                               |
| 2     | External feed research and read-only live panel (#70) | DA-FR-101, 102, 104, 106        | Verify CID, sources, fields, terms, quotas and offline/stale behavior. Record alternatives if data is unavailable.                                                                                                                                                                                               |
| 3     | Flight identity, lifecycle and gates (#72)            | DA-FR-103, 105, 118             | Define session identity, completion evidence, manual planned versus actual gate, provenance, override and audit. Handle reconnect and diversion.                                                                                                                                                                 |
| 4     | Configurable fleet and cabin maps (#68)               | DA-FR-107, 108                  | Done: twelve cabins of version 5, automatic type mapping ([layouts](CABIN_LAYOUTS_DESIGN.md)).                                                                                                                                                                                                                   |
| 5     | Atomic booking and ticket (#74)                       | DA-FR-109 through 112           | Choose trusted backend, implement approved taxi-out cutoff and the fare of DA-FR-110: (km × EUR 0.07 + filed minutes × EUR 0.50) × approved factors (#89); defer substitution policy; one active seat/account/flight, optional email, ticket viewing only. Verify concurrency and access control before release. |
| 6     | Account, completed journeys and loyalty (#71)         | DA-FR-113, 114, 116             | Require reliable completion evidence; define ledger, reversal, visited-airport counting, retention and deletion.                                                                                                                                                                                                 |
| 7     | Public leaderboard (#73)                              | DA-FR-115                       | Decided by the owner (ADR-10): consent through the policy at sign-in, earliest achiever wins equal hours; implemented with TCS-LOYAL-03 and 06.                                                                                                                                                                  |
| 8     | Passenger notification preferences (#69)              | DA-FR-117                       | Gate-change events, user consent, unsubscribe, delivery limits and idempotency. Evaluate channels and cost before selection.                                                                                                                                                                                     |
| 9     | Optional features                                     | DA-FR-119                       | Email/PDF ticket, additional events and licensed photos are unresolved proposals, not committed scope.                                                                                                                                                                                                           |

The ordering indicates dependencies, not a release date or approval to implement. Implement individual work packages through separate issues, branches and pull requests in accordance with [AGENTS.md](../AGENTS.md). Database and cloud deployments need their own approved migration and rollback plans.

## Traceability matrix

| Requirement group                              | Design reference                                                                                                           | Acceptance scenarios                                                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| DA-FR-001–007                                  | [Engineering baseline](ENGINEERING_BASELINE.md), AS-IS [SDD](SDD.md)                                                       | TCS-REG-02                                                                                                                       |
| DA-FR-008–013, 015–016                         | Engineering baseline, AS-IS SDD                                                                                            | TCS-REG-03                                                                                                                       |
| DA-FR-014, DA-FR-125, DA-FR-126, DA-FR-NOT-001 | Engineering baseline; existing issues #47–51                                                                               | TCS-NOT-02 (DA-TF-NOT-02-C, -D), 03                                                                                              |
| DA-FR-017                                      | AS-IS SDD                                                                                                                  | TCS-REG-04                                                                                                                       |
| DA-FR-100                                      | [DPD](DPD.md), TO-BE SDD                                                                                                   | TCS-REG-01–04                                                                                                                    |
| DA-FR-101–103                                  | TO-BE SDD, DPD                                                                                                             | TCS-LIVE-01, 02                                                                                                                  |
| DA-FR-120                                      | RAD DA-UC-17; ETA rules in the live flight module (#88, #248)                                                              | TCS-LIVE-04                                                                                                                      |
| DA-FR-121                                      | RAD DA-SC-10, DA-UC-18; ADR-14; fare and plan check in the booking service (#89)                                           | TCS-BOOK-04, 07                                                                                                                  |
| DA-FR-122                                      | RAD DA-SC-11, DA-UC-19; ticket recovery in the booking flow (#86)                                                          | TCS-BOOK-05, 08                                                                                                                  |
| DA-FR-123                                      | RAD DA-SC-12, DA-UC-20; live flight route summary and pilot hours (#114)                                                   | TCS-LIVE-05                                                                                                                      |
| DA-FR-124                                      | RAD DA-SC-14, DA-UC-22; booking block on the home page (#118)                                                              | TCS-BOOK-09                                                                                                                      |
| DA-FR-127                                      | RAD DA-SC-16, DA-UC-23; five-section navigation and personal menu (#128)                                                   | TCS-NAV-01                                                                                                                       |
| DA-FR-139                                      | RAD DA-SC-26, DA-UC-32; sections as long pages without the tab row (#162)                                                  | TCS-NAV-02 (tests/navigation-structure.cjs)                                                                                      |
| DA-FR-140                                      | RAD DA-SC-27, DA-UC-24; home page as in mockup H (#165)                                                                    | TCS-HOME-01 (tests/home-explore.cjs)                                                                                             |
| DA-FR-141                                      | RAD DA-SC-28, DA-UC-32; one button system on the site, in the cabinet and admin (#177)                                     | TCS-BTN-01 (tests/button-system.cjs)                                                                                             |
| DA-FR-142                                      | RAD DA-SC-29, DA-UC-32; «Билеты» in the menu, club podium at the top of the cabinet (#179)                                 | TCS-NAV-03 (tests/navigation-structure.cjs, tests/club-current-tier.cjs)                                                         |
| DA-FR-143                                      | RAD DA-SC-30, DA-UC-20, DA-UC-24; live card and reservation in one style (#186)                                            | TCS-LIVE-07 (tests/live-flight-summary.cjs)                                                                                      |
| DA-FR-144                                      | RAD DA-SC-31, DA-UC-32; requests page in the site style (#187)                                                             | TCS-REQ-UI-01 (tests/navigation-structure.cjs)                                                                                   |
| DA-FR-145                                      | RAD DA-SC-32, DA-UC-33; ADR-15; flight followed from the VATSIM feed by the booking service (#188)                         | TCS-TRACK-01–03 (tests/network-tracker.cjs)                                                                                      |
| DA-FR-146                                      | RAD DA-SC-33, DA-UC-34; ticket as a boarding pass and a PDF file (#202)                                                    | TCS-PASS-01, TCS-PASS-02 (tests/boarding-pass.cjs)                                                                               |
| DA-FR-128                                      | RAD DA-SC-17, DA-UC-24; home page order and live block (#128)                                                              | TCS-LIVE-06, TCS-BOOK-10                                                                                                         |
| DA-FR-130 (manifest part)                      | RAD DA-SC-20, DA-UC-27; Admin panel part 1 (#139)                                                                          | TCS-ADM-02 (tests/admin-manifest.cjs)                                                                                            |
| DA-FR-130 (layout)                             | RAD DA-UC-27; admin panel as one page of cards, mockup I (#171)                                                            | TCS-ADM-02 (tests/admin-layout.cjs)                                                                                              |
| DA-FR-129                                      | RAD DA-SC-18, DA-UC-25; Game as the first part of Flights, mockup O (#128, #167)                                           | TCS-SIM-01 (tests/simulation-entry.cjs)                                                                                          |
| DA-FR-130                                      | RAD DA-SC-19, 20, DA-UC-26, 27; administrator panel (#128)                                                                 | TCS-ADM-01, 02                                                                                                                   |
| DA-FR-131                                      | RAD DA-SC-19, DA-UC-26; manual flight data rules (#128)                                                                    | TCS-ADM-01                                                                                                                       |
| DA-FR-132                                      | RAD DA-SC-21, DA-UC-16; Telegram alert with request details (#130)                                                         | TCS-NOT-02 (DA-TF-NOT-02-E)                                                                                                      |
| DA-FR-133, DA-FR-134                           | RAD DA-SC-22, DA-UC-28; consent sentence and privacy policy (#153)                                                         | TCS-NOT-04                                                                                                                       |
| DA-FR-135                                      | RAD DA-SC-23, DA-UC-29; Telegram link for passengers (#153)                                                                | TCS-NOT-05                                                                                                                       |
| DA-FR-136, DA-FR-138                           | RAD DA-SC-24, DA-UC-30; request status and reply notifications (#153)                                                      | TCS-NOT-06                                                                                                                       |
| DA-FR-137, DA-FR-138                           | RAD DA-SC-25, DA-UC-31; gate change notifications (#69, #153)                                                              | TCS-NOT-01, TCS-NOT-07                                                                                                           |
| DA-FR-147, DA-FR-150                           | RAD DA-SC-34, DA-UC-35; channel switches, removal of channels (#206)                                                       | TCS-NOT-08, TCS-NOT-11 (tests/notification-channels.cjs)                                                                         |
| DA-FR-148, DA-FR-149                           | RAD DA-SC-34, DA-UC-36; registration-open and ticket notices (#206)                                                        | TCS-NOT-09, TCS-NOT-10 (tests/notification-channels.cjs)                                                                         |
| DA-FR-151                                      | RAD DA-SC-35, DA-UC-37; service letter after 60 idle days (#209)                                                           | TCS-NOT-12 (tests/notification-channels.cjs)                                                                                     |
| DA-FR-152                                      | RAD DA-SC-36, DA-UC-38; nearest planned flight from the VATSIM pre-filed plan (#215)                                       | TCS-LIVE-08 (tests/live-flight-planned.cjs)                                                                                      |
| DA-FR-171, 172                                 | RAD DA-SC-45, 46, DA-UC-43, 44; controllers, ATIS, changed arrival airport (#246)                                          | TCS-LIVE-10, TCS-TRACK-06 (tests/live-flight-stations.cjs, network-tracker.cjs)                                                  |
| DA-FR-173                                      | RAD DA-SC-47, DA-UC-45; calendar of VATSIM events (#246)                                                                   | TCS-EVT-01 (tests/vatsim-events.cjs)                                                                                             |
| DA-FR-115, 153, 154                            | RAD DA-SC-07, DA-SC-37, DA-UC-10, DA-UC-39; one block on the home page, ticket tools in «Кабинет», ranking by hours (#221) | TCS-HUB-01, TCS-LOYAL-06, TCS-BTN-01 (tests/booking-block.cjs, live-flight-planned.cjs, ranking.cjs, button-system.cjs)          |
| DA-FR-155                                      | RAD DA-SC-38, DA-UC-33; hours credited right after the landing (#221)                                                      | TCS-TRACK-04 (tests/network-tracker.cjs)                                                                                         |
| DA-FR-156, 157                                 | RAD DA-SC-39, DA-UC-22, 33, 39; tickets from the filed plan, podium (#224)                                                 | TCS-TRACK-05, TCS-HUB-01, TCS-NOT-08 (tests/network-tracker.cjs, booking-plan.cjs, booking-block.cjs, notification-channels.cjs) |
| DA-FR-106, 158, 159, 160                       | RAD DA-SC-40, DA-UC-40; weather of both airports, seat scheme, ticket, SkyClub Points (#227)                               | TCS-WX-01, TCS-BOOK-11, TCS-HUB-01 (tests/live-flight.cjs, seat-map.cjs, booking-block.cjs)                                      |
| DA-FR-104–106                                  | DPD, owner refinements                                                                                                     | TCS-LIVE-03, TCS-GATE-01, 02, TCS-WX-01                                                                                          |
| DA-FR-107–112                                  | DPD, TO-BE SDD                                                                                                             | TCS-BOOK-01–06                                                                                                                   |
| DA-FR-113–116                                  | DPD, TO-BE SDD                                                                                                             | TCS-LOYAL-01–03                                                                                                                  |
| DA-FR-117                                      | DPD, TO-BE SDD                                                                                                             | TCS-NOT-01                                                                                                                       |
| DA-FR-118                                      | DPD, TO-BE SDD                                                                                                             | TCS-GATE-02, TCS-SEC-01                                                                                                          |
| DA-FR-119                                      | Owner refinements                                                                                                          | PDF file (#202), TCS-PASS-02; email (#206), TCS-NOT-10                                                                           |
| DA-NFR-001–010                                 | RAD and SDD                                                                                                                | Cross-cutting scenarios in test strategy; numeric targets and API terms remain open                                              |

## Decisions before implementation

1. Confirm VATSIM CID and verify source fields, terms, refresh limits and potential costs.
2. Select backend and test environment; decide lifecycle identity, completion evidence, recovery and audit retention.
3. Approve exact family layouts, airport coordinate data and rounding; defer aircraft substitution. Auto-close at taxi-out and numerical fare factors approved. Highest seat factor and one booking/account/flight accepted; self-service amendments/cancellation deferred.
4. Define public profile consent, leaderboard tie-breaking, airport counting, data retention and deletion.
5. Define supported browser/device matrix, performance targets, delivery channels and notification consent details.
6. Verify real airport stand data licensing and coverage; design fallback for unavailable or conflicting data.

## Open defects and issue hygiene

Browser push (#47–51): on 2026-12-21 a separate Microsoft Edge profile on the owner's computer subscribed on the live site and showed two notifications sent through the browser vendor's push service while the site was closed; `/push/config` answered 200. The delivery of a real request event through the notifier and FCM to a phone still needs the owner's accounts. Telegram alerts to the administrator work (confirmed by the owner on 2026-12-21, #66). Do not mark an issue complete solely because related code exists. Link evidence and executed test results to each implementation PR.

Accessibility requirements DA-A11Y-01–10 and cases A11Y-01–10 extend DA-NFR-001, 002 and 007; see [accessibility specification](ACCESSIBILITY_SPEC.md). Apply the relevant cases to #67 and each subsequent UI issue.

### Governance and cross-cutting coverage

- DA-NFR-001: TCS-BOOK-01, 06; A11Y-01–10.
- DA-NFR-002: TCS-BOOK-06 and A11Y-09; verify lazy-loading behavior during #67 using representative page performance evidence.
- DA-NFR-003: TCS-BOOK-02, 04; TCS-REG-03; TCS-SEC-01.
- DA-NFR-004: TCS-BOOK-05; TCS-LOYAL-03; TCS-NOT-01; TCS-SEC-01, 02.
- DA-NFR-005: TCS-BOOK-03; TCS-LOYAL-01; TCS-NOT-01.
- DA-NFR-006: TCS-LIVE-01; TCS-WX-01.
- DA-NFR-007: TCS-REG-01, 04.
- DA-NFR-008: TCS-BOOK-04, 05.
- DA-NFR-009: TCS-GOV-01.
- DA-NFR-010: TCS-GOV-02.

- #232: DA-SC-41 → DA-UC-41, DA-UC-40 → TCS-BOOK-12, TCS-ADM-03, DA-FR-161–167.
- #235: DA-SC-42 → DA-UC-42 → TCS-LIVE-09, DA-FR-168.
- #237: DA-SC-39 → DA-UC-39 → TCS-HUB-01, DA-FR-157 (look of the podium).
- #240: DA-UC-32 → TCS-NAV-03, DA-FR-142, DA-FR-167 (look of the climb).
- #242: DA-SC-43 → DA-UC-40 → TCS-BOOK-11, TCS-BOOK-13, DA-FR-107, 108, 158, 159, 169.
- #244: DA-SC-44 → DA-UC-40 → TCS-BOOK-11, TCS-BOOK-13, TCS-BOOK-14, DA-FR-107, 110, 158, 169, 170.
- #249: DA-SC-48 → DA-UC-40 → TCS-BOOK-11, TCS-BOOK-13, TCS-BOOK-15, DA-FR-107, 158, 169, 170.
- #253: DA-SC-49 → DA-UC-40 → TCS-BOOK-13, TCS-BOOK-16, DA-FR-169.
- #256: DA-SC-50 → DA-UC-32 → TCS-NAV-04, DA-FR-174.
- #261: DA-SC-51, DA-SC-52 → DA-UC-24, DA-UC-25 → TCS-HOME-01, TCS-HOME-02, TCS-NOT-04, DA-FR-134, 140.
- #266: tower picture, withdrawn by #269.
- #269: DA-SC-51 → DA-UC-24 → TCS-HOME-02, DA-FR-140 (the small radar game as in #261).
- #272: DA-SC-53 → DA-UC-46 → TCS-NAV-05, DA-FR-175, 127, 139, 141, 142, 147, 154.
- #275: DA-SC-54 → DA-UC-18, DA-UC-46 → TCS-BOOK-17, DA-FR-175, 176.
- #276: DA-SC-55 → DA-UC-27, DA-UC-41 → TCS-ADM-02, TCS-ADM-04, TCS-LOYAL-04, DA-FR-118, 130, 177.
- #281: DA-SC-56 → DA-UC-18 → TCS-BOOK-18, DA-FR-178, policy 2.1.
- #284: DA-SC-57 → DA-UC-34 → TCS-PASS-03, DA-FR-179; one beige ticket, GSAP from `vendor/gsap/`.
- #287: DA-SC-58 → DA-UC-40 → TCS-BOOK-19, DA-FR-180.
- #290: DA-SC-59 → DA-UC-47 → TCS-TRACK-07, DA-FR-181.
- #295: DA-SC-60 → DA-UC-40 → TCS-BOOK-13, DA-FR-169.
- #296: DA-SC-61 → DA-UC-33, DA-UC-47 → TCS-TRACK-08, DA-FR-155.
- #300: DA-SC-62, DA-SC-63, DA-SC-64, DA-SC-65 → DA-UC-48, DA-UC-49, DA-UC-50 → TCS-PLAN-01 to TCS-PLAN-06, DA-FR-182 to 186; `booking-service/schedule.js`, `src/admin/schedule.js`, `src/schedule/main.js`, `tests/flight-schedule.cjs`; DA-FOS map in [DA_FOS](DA_FOS.md).
- #303: DA-SC-66 → DA-UC-32 → TCS-NAV-06, DA-FR-187.
- #307: DA-SC-67, DA-SC-68, DA-SC-69, DA-SC-70, DA-SC-71 → DA-UC-51, DA-UC-52, DA-UC-53 → TCS-PRE-01 to TCS-PRE-07, DA-FR-188 to 196; `booking-service/prebooking.js`, `booking-service/schedule.js`, `booking-service/tracker.js`, `booking-service/worker.js`, `src/booking/main.js`, `src/booking/ticket-motion.js`, `src/account/tickets.js`, `src/admin/schedule.js`, `src/schedule/main.js`, `tests/prebooking.cjs`, `tests/cabinet-tickets.cjs`; DA-FOS map in [DA_FOS](DA_FOS.md).
- #314: DA-SC-69, DA-SC-70, DA-SC-71 → DA-UC-53 → TCS-PRE-04, 05, 08, DA-FR-192, 193, 194, 197; `telegram-notifier/change-notices.js`, `telegram-notifier/notice-text.js`, `booking-service/prebooking.js`, `src/admin/schedule.js`, `sw.js`, `tests/change-notices.cjs`.
- #317: DA-SC-72, DA-SC-73 → DA-UC-53, DA-UC-54 → TCS-PRE-09, TCS-PRE-10, DA-FR-192, 193, 198, 199; `booking-service/prebooking.js`, `booking-service/schedule.js`, `booking-service/admin.js`, `src/admin/aboard.js`, `src/admin/confirm.js`, `telegram-notifier/change-notices.js`, `telegram-notifier/notice-text.js`, `sw.js`, `tests/prebooking.cjs`, `tests/change-notices.cjs`.
- #319: DA-SC-74, DA-SC-75, DA-SC-76 → DA-UC-55, DA-UC-56 → TCS-FLT-01 to TCS-FLT-05, DA-FR-200 to 204; `booking-service/fleet.js`, `booking-service/schedule.js`, `src/fleet/main.js`, `src/admin/fleet.js`, `src/admin/schedule.js`, `tests/fleet.cjs`.
- #321: DA-SC-77, DA-SC-78 → DA-UC-57 → TCS-BRF-01 to TCS-BRF-04, DA-FR-205 to 208; `booking-service/simbrief.js`, `booking-service/briefing.js`, `booking-service/schedule.js`, `src/admin/briefing.js`, `src/schedule/main.js`, `tests/briefing.cjs`.
- #323: DA-SC-79, DA-SC-80 → DA-UC-58 → TCS-LOG-01 to TCS-LOG-04, DA-FR-209 to 212; `booking-service/flight-log.js`, `booking-service/night.js`, `booking-service/fleet.js`, `src/flight-log/`, `src/data/icao-countries.js`, `src/admin/flight-log.js`, `tests/flight-log.cjs`.
- #325: DA-SC-81, DA-SC-82 → DA-UC-59 → TCS-RTE-01 to TCS-RTE-03, DA-FR-213 to 215; `booking-service/where2fly.js`, `booking-service/route-finder.js`, `src/admin/route-finder.js`, `tests/route-finder.cjs`.
- #327: DA-SC-83 to DA-SC-86 → DA-UC-60 to DA-UC-62 → TCS-CON-01 to TCS-CON-04, TCS-VOT-01 to TCS-VOT-03, DA-FR-216 to 221; `booking-service/connections.js`, `booking-service/vote.js`, `src/schedule/`, `src/vote/main.js`, `src/admin/vote.js`, `tests/connections.cjs`, `tests/vote.cjs`.
- #329: DA-SC-87, DA-SC-88 → DA-UC-63 → TCS-RPL-01 to TCS-RPL-04, DA-FR-222 to 225; `booking-service/flight-track.js`, `src/replay/track.js`, `src/replay/player.js`, `tests/replay.cjs`.
- #331: DA-SC-89, DA-SC-90 → DA-UC-64 → TCS-ECO-01 to TCS-ECO-03, DA-FR-226 to 228; `booking-service/economy.js`, `src/admin/economy.js`, `tests/economy.cjs`.
- #339: DA-FR-156, DA-FR-218 → TCS-BOOK-20; `src/booking/main.js`, `tests/booking-start.cjs`.
- #348: DA-FR-127, DA-NFR-001 → TCS-NAV-07; `style.css`, `tests/list-arrows.cjs`.
- #338: DA-FR-157 → TCS-BOOK-21; `style.css`.
- #342: DA-SC-91 → DA-UC-65 → TCS-NOT-13, TCS-NOT-14, DA-FR-229, 230; `telegram-notifier/sale-notices.js`, `src/account/channels.js`, `tests/sale-notices.cjs`.
- #344: DA-SC-92 → DA-UC-58 → TCS-LOG-05, DA-FR-231; `tools/flight-collector/landing.mjs`, `SimReader.cs`, `src/flight-lifecycle/phase.js`, `firestore.rules`, `booking-service/flight-log.js`.
- #351: DA-SC-93 → DA-UC-66 → TCS-CMD-01 to TCS-CMD-03, DA-FR-232, 233, DA-NFR-012, 013; `src/palette/`, `src/motion/enter.ts`, `tsconfig.json`, `page-shell.js`, `tests/palette.cjs`.
- #352: DA-SC-94, DA-SC-95 → DA-UC-67 → TCS-MOV-01 to TCS-MOV-04, DA-FR-234 to 237; `src/motion/`, `vendor/gsap/`, `style.css`, `scripts/build-pages.mjs`, `src/live-flight/main.js`, `page-shell.js`, `tests/movement.cjs`.
- #353: DA-SC-96 → DA-UC-68 → TCS-GLB-01 to TCS-GLB-03, DA-FR-238, 239; `src/globe/`, `src/main.js`, `vendor/LICENSES.md`, `tests/globe.cjs`.
- #354: DA-SC-97 → DA-UC-63 → TCS-RPL-05, TCS-RPL-06, DA-FR-240, 241; `src/replay/route.ts`, `src/replay/world.ts`, `src/replay/player.js`, `vendor/maplibre-gl/`, `tests/replay-map.cjs`.
- #355: DA-SC-98 → DA-UC-69 → TCS-NET-01, TCS-NET-02, DA-FR-242, 243; `src/flight-log/routes.ts`, `src/flight-log/network.ts`, `src/pages/flights.html`, `tests/airport-network.cjs`.
- #356: DA-SC-99 → DA-UC-70 → TCS-TER-01, TCS-TER-02, DA-FR-244, 245; `src/console/line.ts`, `src/console/terminal.ts`, `src/pages/console.js`, `src/pages/about.html`, `tests/terminal.cjs`.
- #364: DA-UC-67 → TCS-MOV-04, DA-FR-234 to 237; correction of the colours of the seats: `style.css`, `tests/movement.cjs`.
- #366: DA-SC-100 → DA-UC-18 → TCS-BOOK-22, DA-FR-246, DA-FR-177; `src/booking/aircraft-drawing.js`, `src/booking/seat-map.js`, `style.css`, `tests/seat-map.cjs`.
- #370: DA-SC-101, 102 → DA-UC-71 → TCS-NAV-08, TCS-NAV-09, DA-FR-247 to 249; `scripts/build-pages.mjs`, `request-status.js`, `page-shell.js`, `style.css`, `tests/navbar-request-status.cjs`, `tests/navigation-structure.cjs`.
- #372: DA-SC-103 → DA-UC-72 → TCS-REQ-LIST-01, TCS-REQ-LIST-02, DA-FR-250, 251; `requests.js`, `requests.css`, `src/pages/requests.html`, `tests/request-status.cjs`, `tests/request-pagination.cjs`.
- #374: DA-SC-104 → DA-UC-73 → TCS-ADM-05, TCS-ADM-06, DA-FR-252, 253, DA-FR-130; `src/admin/panel.js`, `src/admin/main.js`, `src/pages/admin.html`, `style.css`, `tests/admin-panel.cjs`.
- #376: DA-SC-105, 106 → DA-UC-74 → TCS-NAV-10, TCS-REQ-LIST-03, DA-FR-254–256; `src/pages/routes.mjs`, `scripts/build-pages.mjs`, `src/pages/help.html`, `request-view.js`, `tests/navigation-structure.cjs`.
- #378: DA-SC-107 → DA-UC-75 → TCS-GUIDE-01, 02, DA-FR-257, 258; `site-guide.js`, `site-guide.css`, `src/pages/guide.html`, `tests/site-guide.cjs`.
- #380: DA-SC-108 → DA-UC-76 → TCS-HOME-04, 05, DA-FR-259 to 262; `src/home/`, `home.css`, `src/pages/home.html`, `tests/home-scenes.cjs`.
- #382: DA-SC-109 → DA-UC-77 → TCS-TOUCH-01, 02, TCS-SEC-03, DA-FR-263 to 267; `touch.css`, `assets/small/`, `scripts/build-pages.mjs`, `tests/touch-layout.cjs`.
- #388: DA-SC-110 → DA-UC-78 → TCS-GLASS-01 to 03, TCS-NAV-06, DA-FR-187, DA-FR-268 to 272; `glass.css`, `src/glass/`, `tests/glass.cjs`.
- #390: DA-SC-111, 112 → DA-UC-79 → TCS-ROUTE-01 to 03, DA-FR-175, DA-FR-273 to 276; `src/routes/`, `src/globe/turn.ts`, `src/scroll-box.ts`, `src/data/runways.js`, `tests/routes.cjs`.
- #391: DA-SC-113 → DA-UC-80 → TCS-CONTROL-01, TCS-FLOW-01, TCS-FOOTER-01, DA-FR-255, DA-FR-277 to 279; `src/motion/wheel.ts`, `src/motion/arrive.ts`, `src/pages/game.html`, `src/pages/footer.html`, `tests/flow.cjs`.
- #394: DA-SC-114 to 118 → DA-UC-81 to 83 → TCS-STAFF-01 to 05, TCS-CHECK-01 to 05, DA-FR-280 to 291; `booking-service/staff.js`, `booking-service/checklist.js`, `src/data/checklist.js`, `src/data/rights.js`, `src/admin/staff.ts`, `src/admin/checklist.ts`, `src/admin/plane.ts`, `src/admin/staff-requests.ts`, `admin.css`, `tests/staff.cjs`, `tests/checklist.cjs`, `tests/firestore-values.cjs`.
- #398: DA-SC-119 → DA-UC-40 → TCS-BOOK-23, DA-FR-292; `src/booking/aircraft-drawing.js`, `tests/seat-map.cjs`.
- #401: DA-SC-120 to 122 → DA-UC-74, 76 → TCS-REQ-LIST-03, TCS-HOME-06, TCS-VIEW-01, DA-FR-256, 261, 293; `requests.css`, `request-view.js`, `admin.css`, `assets/airway-chart.svg`, `src/data/hangar-types.js`, `scripts/build-pages.mjs`, `tests/home-explore.cjs`, `tests/navigation-structure.cjs`.
- #404: DA-SC-123 → DA-UC-74 → TCS-I18N-01, DA-FR-294; `requests.js`, `gallery-data.js`, `src/data/airport-labels.js`, `src/live-flight/city.js`, `tests/live-flight-summary.cjs`.
- #407: DA-SC-124 to 127 → DA-UC-84, 85 → TCS-SPEED-01, 02, TCS-HOURS-01, TCS-HINT-01, TCS-TIES-01, DA-FR-295 to 299; `aircraft-renderer.js`, `src/globe/scene.ts`, `sw.js`, `src/live-flight/pilot-history.js`, `booking-service/worker.js`, `src/fleet/ties.js`, `src/data/game-words.js`, `src/data/hangar-words.js`, `tests/measured-polish.cjs`, `tests/pwa.cjs`.
- #410: DA-SC-125 → DA-UC-84 → TCS-HOURS-01, DA-FR-296; `booking-service/pilot-hours.js`, `tests/measured-polish.cjs`.
- #412: DA-SC-128 → DA-UC-84 → TCS-SPEED-03, 04, DA-FR-300, 301; `style.css`, `vendor/fonts`, `src/schedule/main.js`, `src/vote/main.js`, `tests/steady-pages.cjs`.
- #48: DA-FR-147 → TCS-NOT-15; `src/account/channels.js`, `tests/push-switch.cjs`.
- #336: DA-NFR-011 → TCS-TRACK-09; `booking-service/vatsim.js`, `booking-service/firestore.js`, `tests/network-tracker.cjs`.
- #415: DA-SC-129 to 132 → DA-UC-71, 74 → TCS-NAV-11 to 13, DA-FR-302 to 305: `scripts/build-pages.mjs`, `page-shell.js`, `request-status.js`, `src/pages/account.html`, `src/account/`, `src/palette/entries.ts`.
- #417: DA-SC-133, 134 → DA-UC-84, 86 → TCS-COLOUR-01, 02, TCS-FIT-01, DA-FR-306 to 308; `style.css`, `site-guide.css`, `touch.css`, `docs/DESIGN_SYSTEM.md`, `docs/ACCESSIBILITY_SPEC.md`, `tests/colour-tokens.cjs`.
- #420: DA-SC-19 → DA-UC-26 → TCS-ADM-01, DA-FR-131; `src/admin/flight-data.js`, `src/admin/main.js`, `src/admin/copy.js`, `tests/admin-flight-data.cjs`.
- #422: DA-SC-82 → DA-UC-59 → TCS-RTE-03, DA-FR-215; `src/pages/admin.html`, `admin.css`, `tests/route-finder.cjs`.
- #424: DA-SC-135 → DA-UC-71 → TCS-NAV-14, DA-FR-309; `src/account/loading.js`, `src/account/main.js`, `src/account/requests.js`, `style.css`, `tests/cabinet.cjs`.
- #428: DA-UC-71 → TCS-NAV-05, DA-FR-154, 303; `src/pages/account.html`, `style.css`, `tests/cabinet.cjs`.
- #432: DA-FR-279; `src/pages/footer.html`, `tests/navigation-structure.cjs`.
- #429: DA-SC-136, 137 → DA-UC-87 → TCS-NOT-16, 17, DA-FR-149, 310, 311; `telegram-notifier/`, `sw.js`, `requests.js`, `assets/notices/`, `tests/purchase-notices.cjs`.
- #434: DA-SC-86 → DA-UC-62 → TCS-VOT-04, DA-FR-221; `src/vote/main.js`, `src/vote/rows.js`, `src/vote/choice.js`, `style.css`, `tests/vote.cjs`.
- #440: DA-SC-104 → DA-UC-73 → TCS-ADM-05, DA-FR-252; `admin.css`.
- Hangar references and views: DA-SC-138, 139 → DA-UC-88 → TCS-HANGAR-01, 02, DA-FR-314, 315; `docs/FLEET.md`, `src/aircraft/geometry.js`, `aircraft-renderer.js`, `src/main.js`, `style.css`, `src/pages/fleet.html`, `tests/aircraft-views.cjs`, `tests/aircraft-depth.cjs`.
- Hangar over the whole screen: DA-SC-140, 141 → DA-UC-89 → TCS-HANGAR-03 to 05, DA-FR-316 to 319; `src/aircraft/large-model.js`, `src/aircraft/geometry.js`, `aircraft-renderer.js`, `src/main.js`, `style.css`, `src/pages/fleet.html`, `tests/aircraft-large.cjs`.
- Eight aircraft and real liveries: DA-SC-180, 181 → DA-UC-90 → TCS-HANGAR-07 to 09, DA-FR-350 to 354; `src/data/aircraft.js`, `src/aircraft/geometry.js`, `src/aircraft/livery-marks.js`, `src/main.js`, `src/pages/fleet.html`, `src/pages/fleet-links.js`, `src/pages/console.js`, `src/palette/entries.ts`, `tests/aircraft-hangar.cjs`.
- Doors, comparison and the nose of the 737: DA-SC-200, 201 → DA-UC-90 → TCS-HANGAR-10 to 12, DA-FR-380 to 382; `src/aircraft/geometry.js`, `aircraft-renderer.js`, `src/data/aircraft.js`, `src/data/hangar-words.js`, `src/main.js`, `src/pages/fleet.html`, `style.css`, `tests/aircraft-doors.cjs`.
- Controls of the hangar in three groups: DA-SC-225, 226 → DA-UC-89 → TCS-HANGAR-13, 14, DA-FR-400 to 402; `src/pages/fleet.html`, `src/main.js`, `src/data/hangar-words.js`, `src/motion/arrive.ts`, `style.css`, `tests/hangar-controls.cjs`.
- #445: DA-SC-150 to 152 → DA-UC-53, 54, 83 → TCS-STAMP-01 to 03, DA-FR-320 to 322; `src/booking/boarding-pass.js`, `src/booking/ticket-view.js`, `src/booking/ticket-motion.js`, `src/account/main.js`, `booking-service/prebooking.js`, `booking-service/schedule.js`, `booking-service/checklist.js`, `booking-service/worker.js`, `tests/ticket-stamps.cjs`.
- #448: DA-SC-170, 171, 174 → DA-UC-92 → TCS-PWA-01, 02, TCS-REQ-RETRY-01, 02, TCS-HANGAR-06, DA-FR-340, 341, 344; DA-SC-172, 173 → DA-UC-93 → TCS-NOT-18 to 20, DA-FR-342, 343; DA-SC-175 → DA-UC-34 → TCS-PASS-06, DA-FR-345; `sw.js`, `requests.js`, `src/account/channels.js`, `src/booking/boarding-pass.js`, `src/main.js`, `telegram-notifier/browser-push.js`.
- #444: DA-SC-142 to 146 → DA-UC-71, 74 → TCS-NAV-15 to 17, TCS-FOOTER-01, DA-FR-247, 254, 255, 257, 279, 302, 305, 323 to 325; `scripts/build-pages.mjs`, `src/data/resources.mjs`, `src/profile/main.js`, `src/pages/`, `page-shell.js`, `request-status.js`, `src/palette/entries.ts`, `style.css`, `glass.css`, `tests/navigation-structure.cjs`, `tests/profile-ticket.cjs`.
- #451: DA-SC-153 → DA-UC-83 → TCS-STAMP-04, DA-FR-326; `src/booking/ticket-motion.js`, `src/booking/ticket-view.js`, `src/booking/boarding-pass.js`, `style.css`, `tests/ticket-stamps.cjs`.
- #450: DA-SC-160 to 168 → DA-UC-95, 96 → TCS-LOGIC-01 to 13, DA-FR-330 to 338; `booking-service/schedule.js`, `booking-service/tracker.js`, `booking-service/worker.js`, `booking-service/checklist.js`, `booking-service/prebooking.js`, `booking-service/account.js`, `src/flight-lifecycle/phase.js`, `src/admin/schedule.js`, `src/admin/confirm.js`, `src/admin/fleet.js`, `src/admin/vote.js`, `src/admin/main.js`, `flight-admin.js`, `requests.js`, `firestore.rules`, `tests/admin-logic.cjs`.
- #456: DA-SC-185 to 188 → DA-UC-29 → TCS-NOT-21 to 23, DA-FR-360 to 364; `telegram-notifier/passenger-telegram.js`, `telegram-notifier/worker.js`, `src/account/telegram.js`, `tests/passenger-telegram.cjs`, `tests/telegram-switch.cjs`.
- #457: DA-SC-190 to 194 → DA-UC-97 → TCS-STATE-01 to 03, DA-FR-370, 371; `booking-service/ticket-course.js`, `booking-service/account.js`, `src/account/ticket-state.js`, `src/account/tickets.js`, `src/account/main.js`, `style.css`, `tests/ticket-state.cjs`.
- #461: DA-SC-195 to 197 → DA-UC-74, 89 → TCS-NAV-11, 15, TCS-FOOTER-01, TCS-HANGAR-03, DA-FR-247, 254, 279, 302, 305, 323, 355; `src/pages/fleet.html`, `src/glass/main.ts`, `scripts/build-pages.mjs`, `src/pages/footer.html`, `style.css`, `tests/navigation-structure.cjs`.
- #473: DA-SC-195 → DA-UC-74 → TCS-NAV-11, DA-FR-247; `style.css`.
- #483: DA-SC-222 → DA-UC-74 → TCS-NAV-18, DA-FR-269; `scripts/build-pages.mjs`, `src/glass/drop.ts`, `glass.css`, `tests/navigation-structure.cjs`.
- #470: DA-SC-210 to 215 → DA-UC-98 → TCS-LOGIC-14 to 21, DA-FR-148, 253, 390 to 394; `booking-service/tracker.js`, `booking-service/account.js`, `booking-service/flight-log.js`, `booking-service/fleet.js`, `booking-service/schedule.js`, `booking-service/worker.js`, `booking-service/admin.js`, `telegram-notifier/flight-notices.js`, `telegram-notifier/sale-notices.js`, `src/admin/main.js`, `src/admin/fleet.js`, `tests/lost-flights.cjs`.
- #505: DA-SC-210 → DA-UC-98 → TCS-ADM-05, TCS-LOGIC-20, DA-FR-253, 390; `booking-service/admin.js`, `src/admin/aboard.js`, `tests/admin-manifest.cjs`.
- #479: DA-SC-218, 219 → DA-UC-74 → TCS-VIEW-02, 03, DA-FR-293, 397, 398; `style.css`, `requests.css`, `admin.css`, `assets/podium-sky.webp`, `assets/wave-far.svg`, `assets/wave-near.svg`, `docs/DESIGN_SYSTEM.md`, `tests/colour-tokens.cjs`.
- #478: DA-SC-220, 221 → DA-UC-99 → TCS-SPEED-05, DA-FR-395, 396; `page-shell.js`, `home-sky.js`, `src/main.js`, `glass.css`, `style.css`, `tests/light-view.cjs`.
- #485: DA-SC-230 → DA-UC-97 → TCS-STAMP-05, DA-FR-405, 146, 322, 370; `src/booking/boarding-pass.js`, `src/booking/ticket-view.js`, `tests/ticket-stamps.cjs`, `tests/boarding-pass.cjs`.
- Details of the aircraft in the hangar: DA-SC-235, 236 → DA-UC-90 → TCS-HANGAR-15 to 17, DA-FR-410 to 415; `src/aircraft/geometry.js`, `src/aircraft/livery-marks.js`, `aircraft-renderer.js`, `src/main.js`, `docs/FLEET.md`, `tests/aircraft-details.cjs`, `tests/aircraft-liveries.cjs`.

- #488: DA-SC-231 → DA-UC-51, 19 → DA-FR-406, 189, 218 → TCS-OWNED-01 to 03. Code: src/booking/own-flights.js, src/booking/main.js, src/schedule/main.js, src/home/departures.js; automated: tests/own-flights.cjs. Real signed-in browser acceptance pending.
- #510: DA-SC-231 → DA-FR-178, 406 → TCS-OWNED-04. Code: `booking-service/passenger-cabin.js`, `src/booking/main.js`, `src/booking/seat-map.js`, `src/live-flight/main.js`; policy 2.11.

- #499: TCS-GLASS-02, TCS-COLOUR-02 → tests/glass-hover.cjs; desktop and mobile Chromium fixture evidence; live acceptance pending.

- #525: DA-FR-155, 334, 391 → TCS-TRACK-04/08 and TCS-LOGIC-08/14; `tests/credit-recovery.cjs` adds long failure, retry fairness, deletion guard and archived identity coverage.

- #527: DA-FR-155, 391 and DA-NFR-006, 011 → TCS-TRACK-04/08 and `tests/minute-resilience.cjs`: feed and task failure isolation, prerequisite guards, no expiry from missing evidence.

- #530: DA-FR-115, 155 → TCS-LOYAL-06 and `tests/ranking-consistency.cjs`; Firestore booking transaction fixture covers the indexed dirty-marker retry.

- #531: DA-FR-111, 176 → TCS-BOOK-17 and `tests/stable-skyclub-name.cjs`; explicit profile rename, stable account identity and retry of already issued tickets.

- #535: DA-FR-155, 188–195, 209–212, 391 → `tests/booking-index-queries.cjs`, `tests/admin-manifest.cjs`, `tests/network-tracker.cjs`, and the isolated Firestore transaction suite. Verify targeted indexed reads, pagination, cancellation semantics and unchanged credit and log behavior.

- #538: DA-NFR-011 → TCS-TRACK-09, `tests/minute-read-budget.cjs`, `tests/network-tracker.cjs` and `tests/minute-resilience.cjs`; measure document counts and batch requests under synthetic stage dependencies.
- #652: DA-NFR-011 → TCS-TRACK-09, `booking-service/firestore.js`, `booking-service/worker.js`, `booking-service/diagnostics.js`, `tests/firestore-read-metrics.cjs`; count real REST read attempts, successful estimated document reads, retry and cache behavior without recording identifiers.

- #541: DA-NFR-009–011 → `tests/booking-diagnostics.cjs`, `tests/credit-recovery.cjs`, `tests/minute-resilience.cjs`; independent Booking Worker version, authorized one-read health and sanitized diagnostics, with unchanged error and retry contracts.

- #544: DA-FR-155, 334, 391 → `tests/admin-credit-progress.cjs` and `tests/admin-credit-status-ui.cjs`; actual aggregate credit status, retry queue, owner-only read and on-demand accessible status in the planner.

- #550: DA-FR-178/406, DA-NFR-003/004 → TCS-OWNED-04; policy 2.13 on new tickets only, `tests/booking.cjs`, `tests/prebooking.cjs`, and the cabin fixture in `scripts/browser-smoke.mjs`.

- #488 follow-up: DA-FR-189/218/406 → TCS-OWNED-01–04. The current-flight action has one renderer, matching prefiled plan identity and account-scoped ticket ownership; no new recurring reads. The same action opens an owned ticket on demand. `tests/own-flights.cjs`, `tests/booking-block.cjs`, `scripts/browser-smoke.mjs`.
- #588: DA-FR-406 → TCS-OWNED-02. Flight cards ask for ownership only for the displayed flight IDs. `tests/own-flights.cjs`, `tests/booking-recovery.cjs` and `tests/firestore-values.cjs` cover session isolation, aliases, cancellation, Firestore routing and the read count with a long ticket history.

- #556: DA-FR-146/159 → TCS-PASS-01/02/03/06; matching uppercase monospace city labels on preview, issued wide/tall SVG and PDF source; `tests/boarding-pass.cjs`, `scripts/browser-smoke.mjs`, `tests/pwa.cjs`.

- #559: DA-FR-220/221 → TCS-VOT-03/04; integer largest-remainder display shares shared by public/admin projections, with exact recorded counts and winner logic unchanged; `tests/vote.cjs`.

- #562: DA-FR-173 → TCS-EVT-01; UTC event times disambiguate next-day and multi-day end, with ongoing events shown relative to today; `tests/vatsim-events.cjs`.

- #565: DA-FR-106/146/173/189/221 → `tests/live-flight-summary.cjs`; shared supplementary city names for LEMG/GMMX, with the flown-airport list and unknown-airport fallback unchanged.

- #568: DA-FR-004, DA-A11Y-01/06/10 → A11Y-01/06/10, `tests/routes.cjs`; distinguish selected route action names using their existing localized city-pair text.

- #571: DA-A11Y-01/06/10 → A11Y-01/06/10, `tests/site-guide.cjs`, `scripts/browser-smoke.mjs`; decorative purchase guide numbering is excluded from assistive technology, preserving the ordered list.

- #574: DA-FR-261/350 → TCS-HOME-01, TCS-HANGAR-07; `tests/home-explore.cjs` distinguishes the type catalog from selectable 3D models and checks both source counts.

- #552: DA-FR-107–115, DA-FR-160 → [SkyClub economy](SKYCLUB_ECONOMY.md), `tests/skyclub-economy.cjs`.
- SkyClub 2.0 integration: DA-FR-109, 113–115, 160, 192, 197–199 → [rollout](SKYCLUB_2.md), `tests/skyclub-wallet.cjs`, `tests/skyclub-booking.cjs` and the Firestore emulator fixtures.

- #729: DA-FR-293, 395, 397, 398 and DA-NFR-002, DA-A11Y-09 → TCS-VIEW-04; `src/motion/fluid.ts`, `src/motion/requests-fluid.ts`, `requests.css`, `src/pages/requests.html`, `tests/requests-fluid.cjs`, `tests/pwa.cjs`.
