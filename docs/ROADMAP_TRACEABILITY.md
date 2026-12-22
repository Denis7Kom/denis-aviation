# Roadmap and requirement traceability

Reference: DA-ROADMAP · Version: 0.1.0 · Status: Draft

This is a planning document, not a claim that work has been implemented or tested. [RAD](RAD.md) distinguishes existing, partial and future requirements; [test strategy](TEST_STRATEGY.md) gives proposed scenarios. The work packages below are linked to open implementation issues where approved scope exists. Compare scope with existing work before opening any additional issue; do not create an issue for a feature already delivered.

## Dependencies and proposed work packages

| Order | Work package                                          | Requirements                    | Dependencies and exit criteria                                                                                                                                                                                                                       |
| ----- | ----------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0     | Existing notification diagnosis                       | DA-FR-NOT-001, 014              | Existing push issues #47–51; Telegram diagnosis is tracked separately in #66. Reproduce with authorized test data, determine active configuration and failure point. Do not claim a fix from a mock test.                                            |
| 1     | Multipage migration and regression (#67)              | DA-FR-100; DA-NFR-001, 002, 007 | See the [route and cache map](MULTIPAGE_NAVIGATION.md) for phase-zero implementation. Phase-zero scenarios TCS-REG-01 through 04 must pass before passenger system implementation.                                                                   |
| 2     | External feed research and read-only live panel (#70) | DA-FR-101, 102, 104, 106        | Verify CID, sources, fields, terms, quotas and offline/stale behavior. Record alternatives if data is unavailable.                                                                                                                                   |
| 3     | Flight identity, lifecycle and gates (#72)            | DA-FR-103, 105, 118             | Define session identity, completion evidence, manual planned versus actual gate, provenance, override and audit. Handle reconnect and diversion.                                                                                                     |
| 4     | Configurable fleet and cabin maps (#68)               | DA-FR-107, 108                  | Implement eight approved family templates, automatic type mapping, and validate exact seat layouts/accessibility; A380/B747 deferred.                                                                                                                |
| 5     | Atomic booking and ticket (#74)                       | DA-FR-109 through 112           | Choose trusted backend, implement approved taxi-out cutoff and EUR 0.07/km × approved factors; defer substitution policy; one active seat/account/flight, optional email, ticket viewing only. Verify concurrency and access control before release. |
| 6     | Account, completed journeys and loyalty (#71)         | DA-FR-113, 114, 116             | Require reliable completion evidence; define ledger, reversal, visited-airport counting, retention and deletion.                                                                                                                                     |
| 7     | Public leaderboard (#73)                              | DA-FR-115                       | Decided by the owner (ADR-10): consent through the policy at sign-in, earliest achiever wins equal hours; implemented with TCS-LOYAL-03 and 06.                                                                                                      |
| 8     | Passenger notification preferences (#69)              | DA-FR-117                       | Gate-change events, user consent, unsubscribe, delivery limits and idempotency. Evaluate channels and cost before selection.                                                                                                                         |
| 9     | Optional features                                     | DA-FR-119                       | Email/PDF ticket, additional events and licensed photos are unresolved proposals, not committed scope.                                                                                                                                               |

The ordering indicates dependencies, not a release date or approval to implement. Implement individual work packages through separate issues, branches and pull requests in accordance with [AGENTS.md](../AGENTS.md). Database and cloud deployments need their own approved migration and rollback plans.

## Traceability matrix

| Requirement group                              | Design reference                                                                                   | Acceptance scenarios                                                                |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| DA-FR-001–007                                  | [Engineering baseline](ENGINEERING_BASELINE.md), AS-IS [SDD](SDD.md)                               | TCS-REG-02                                                                          |
| DA-FR-008–013, 015–016                         | Engineering baseline, AS-IS SDD                                                                    | TCS-REG-03                                                                          |
| DA-FR-014, DA-FR-125, DA-FR-126, DA-FR-NOT-001 | Engineering baseline; existing issues #47–51                                                       | TCS-NOT-02 (DA-TF-NOT-02-C, -D), 03                                                 |
| DA-FR-017                                      | AS-IS SDD                                                                                          | TCS-REG-04                                                                          |
| DA-FR-100                                      | [DPD](DPD.md), TO-BE SDD                                                                           | TCS-REG-01–04                                                                       |
| DA-FR-101–103                                  | TO-BE SDD, DPD                                                                                     | TCS-LIVE-01, 02                                                                     |
| DA-FR-120                                      | RAD DA-UC-17; ETA rules in the live flight module (#88)                                            | TCS-LIVE-04                                                                         |
| DA-FR-121                                      | RAD DA-SC-10, DA-UC-18; ADR-14; fare and plan check in the booking service (#89)                   | TCS-BOOK-04, 07                                                                     |
| DA-FR-122                                      | RAD DA-SC-11, DA-UC-19; ticket recovery in the booking flow (#86)                                  | TCS-BOOK-05, 08                                                                     |
| DA-FR-123                                      | RAD DA-SC-12, DA-UC-20; live flight route summary and pilot hours (#114)                           | TCS-LIVE-05                                                                         |
| DA-FR-124                                      | RAD DA-SC-14, DA-UC-22; booking block on the home page (#118)                                      | TCS-BOOK-09                                                                         |
| DA-FR-127                                      | RAD DA-SC-16, DA-UC-23; five-section navigation and personal menu (#128)                           | TCS-NAV-01                                                                          |
| DA-FR-139                                      | RAD DA-SC-26, DA-UC-32; sections as long pages without the tab row (#162)                          | TCS-NAV-02 (tests/navigation-structure.cjs)                                         |
| DA-FR-140                                      | RAD DA-SC-27, DA-UC-24; home page as in mockup H (#165)                                            | TCS-HOME-01 (tests/home-explore.cjs)                                                |
| DA-FR-141                                      | RAD DA-SC-28, DA-UC-32; one button system on the site, in the cabinet and admin (#177)             | TCS-BTN-01 (tests/button-system.cjs)                                                |
| DA-FR-142                                      | RAD DA-SC-29, DA-UC-32; «Билеты» in the menu, club podium at the top of the cabinet (#179)         | TCS-NAV-03 (tests/navigation-structure.cjs, tests/club-current-tier.cjs)            |
| DA-FR-143                                      | RAD DA-SC-30, DA-UC-20, DA-UC-24; live card and reservation in one style (#186)                    | TCS-LIVE-07 (tests/live-flight-summary.cjs)                                         |
| DA-FR-144                                      | RAD DA-SC-31, DA-UC-32; requests page in the site style (#187)                                     | TCS-REQ-UI-01 (tests/navigation-structure.cjs)                                      |
| DA-FR-145                                      | RAD DA-SC-32, DA-UC-33; ADR-15; flight followed from the VATSIM feed by the booking service (#188) | TCS-TRACK-01–03 (tests/network-tracker.cjs)                                         |
| DA-FR-146                                      | RAD DA-SC-33, DA-UC-34; ticket as a boarding pass and a PDF file (#202)                            | TCS-PASS-01, TCS-PASS-02 (tests/boarding-pass.cjs)                                  |
| DA-FR-128                                      | RAD DA-SC-17, DA-UC-24; home page order and live block (#128)                                      | TCS-LIVE-06, TCS-BOOK-10                                                            |
| DA-FR-130 (manifest part)                      | RAD DA-SC-20, DA-UC-27; Admin panel part 1 (#139)                                                  | TCS-ADM-02 (tests/admin-manifest.cjs)                                               |
| DA-FR-130 (layout)                             | RAD DA-UC-27; admin panel as one page of cards, mockup I (#171)                                    | TCS-ADM-02 (tests/admin-layout.cjs)                                                 |
| DA-FR-129                                      | RAD DA-SC-18, DA-UC-25; Game as the first part of Flights, mockup O (#128, #167)                   | TCS-SIM-01 (tests/simulation-entry.cjs)                                             |
| DA-FR-130                                      | RAD DA-SC-19, 20, DA-UC-26, 27; administrator panel (#128)                                         | TCS-ADM-01, 02                                                                      |
| DA-FR-131                                      | RAD DA-SC-19, DA-UC-26; manual flight data rules (#128)                                            | TCS-ADM-01                                                                          |
| DA-FR-132                                      | RAD DA-SC-21, DA-UC-16; Telegram alert with request details (#130)                                 | TCS-NOT-02 (DA-TF-NOT-02-E)                                                         |
| DA-FR-133, DA-FR-134                           | RAD DA-SC-22, DA-UC-28; consent sentence and privacy policy (#153)                                 | TCS-NOT-04                                                                          |
| DA-FR-135                                      | RAD DA-SC-23, DA-UC-29; Telegram link for passengers (#153)                                        | TCS-NOT-05                                                                          |
| DA-FR-136, DA-FR-138                           | RAD DA-SC-24, DA-UC-30; request status and reply notifications (#153)                              | TCS-NOT-06                                                                          |
| DA-FR-137, DA-FR-138                           | RAD DA-SC-25, DA-UC-31; gate change notifications (#69, #153)                                      | TCS-NOT-01, TCS-NOT-07                                                              |
| DA-FR-147, DA-FR-150                           | RAD DA-SC-34, DA-UC-35; channel switches, removal of channels (#206)                               | TCS-NOT-08, TCS-NOT-11 (tests/notification-channels.cjs)                            |
| DA-FR-148, DA-FR-149                           | RAD DA-SC-34, DA-UC-36; registration-open and ticket notices (#206)                                | TCS-NOT-09, TCS-NOT-10 (tests/notification-channels.cjs)                            |
| DA-FR-151                                      | RAD DA-SC-35, DA-UC-37; service letter after 60 idle days (#209)                                   | TCS-NOT-12 (tests/notification-channels.cjs)                                        |
| DA-FR-152                                      | RAD DA-SC-36, DA-UC-38; nearest planned flight from the VATSIM pre-filed plan (#215)               | TCS-LIVE-08 (tests/live-flight-planned.cjs)                                         |
| DA-FR-104–106                                  | DPD, owner refinements                                                                             | TCS-LIVE-03, TCS-GATE-01, 02, TCS-WX-01                                             |
| DA-FR-107–112                                  | DPD, TO-BE SDD                                                                                     | TCS-BOOK-01–06                                                                      |
| DA-FR-113–116                                  | DPD, TO-BE SDD                                                                                     | TCS-LOYAL-01–03                                                                     |
| DA-FR-117                                      | DPD, TO-BE SDD                                                                                     | TCS-NOT-01                                                                          |
| DA-FR-118                                      | DPD, TO-BE SDD                                                                                     | TCS-GATE-02, TCS-SEC-01                                                             |
| DA-FR-119                                      | Owner refinements                                                                                  | PDF file (#202), TCS-PASS-02; email (#206), TCS-NOT-10                              |
| DA-NFR-001–010                                 | RAD and SDD                                                                                        | Cross-cutting scenarios in test strategy; numeric targets and API terms remain open |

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
