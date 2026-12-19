# Test strategy and acceptance scenarios

Reference: DA-TCS · Version: 0.1.0 · Status: Draft · Baseline: 3.11.1 / 60456ea5

This document specifies tests; it is not a test execution report. All future scenarios are **not executed**. Existing implementation claims in [RAD](RAD.md) are based on code inspection, not proof of deployed behavior. Source and precedence for future requirements: [owner refinements](FUTURE_VATSIM_PASSENGER_EXPERIENCE.md). Record environment, commit, configuration, date, operator, result and sanitized evidence for every run. Do not record credentials, tokens or real passenger data.

## Test levels and release gates

- Static checks: install locked dependencies with `npm ci`, then `npm run check`. Record Node version and command output. These do not prove cloud delivery.
- Domain/integration: test lifecycle, booking transactions and loyalty ledger against isolated data. Run `npm run test:firestore-rules` when rules are changed; exercise unauthorized reads and writes.
- Browser: test keyboard, screen reader, mobile and desktop, RU/EN/IT, reduced motion and PWA behavior in supported browser versions. Specify actual devices and browser versions in the result.
- Controlled end-to-end: only with authorized test accounts, a dedicated test flight, sanitized logs and test environment. Record any untested production integration as such.
- Phase-zero gate: direct page links and legacy anchors, shared sign-in, existing requests/chat/admin, fleet/3D, map and offline shell pass before passenger development.
- Release gate: relevant functional, security and regression cases pass; unresolved blockers, external API limits, rollback and cloud deployment status are documented and approved.

## Phase and data display

| ID | Setup and action | Expected result | Requirements |
| --- | --- | --- | --- |
| TCS-LIVE-01 | Supply live, offline, stale, unavailable and incomplete feed fixtures for the owner's CID. | Correct distinct state; missing fields hidden; timestamps and estimates labelled; no invented data. | DA-FR-101, 102; DA-NFR-006 |
| TCS-LIVE-02 | Reconnect a session, then simulate a disconnect without arrival evidence. | No duplicate flight or automatic completed status; authorized review can resolve uncertainty. | DA-FR-103 |
| TCS-LIVE-03 | Test available COM1 and COM2 separately, unmatched frequency, stale feed and absent fields. | Known frequency and optional controller identity only; no inferred speech; unknown values hidden. | DA-FR-104 |
| TCS-GATE-01 | Step through boarding, pushback, taxi-out, takeoff, climb, cruise, descent, approach, landing and taxi-in with known planned arrival stand. | Departure gate through pushback; no gate during taxi-out/takeoff; labelled planned arrival gate from climb through taxi-in until actual arrival gate is reliably established or confirmed. | DA-FR-105 |
| TCS-GATE-02 | Vary unknown planned stand, parked position, manual planned assignment, manual actual confirmation, override reset and offline state. | Unknown gate and offline live gate hidden; planned is never presented as actual; actual is shown only when supported; override provenance and history preserved. | DA-FR-105, 118 |
| TCS-WX-01 | Exercise phases and diversion using current, stale and unavailable METAR observations. | Departure weather through takeoff; none on climb/cruise; arrival weather from descent through parked arrival. Use current airport ICAO, observation time and explicit stale/unavailable status; do not imply simulator weather. | DA-FR-106; DA-NFR-006 |

## Booking and passenger experience

| ID | Setup and action | Expected result | Requirements |
| --- | --- | --- | --- |
| TCS-BOOK-01 | Select each supported aircraft configuration and cabin; traverse by keyboard and touch. | Only configured classes/seats offered; seat attributes, wing and WC are consistent with that configuration; disabled and selected states are accessible. | DA-FR-107, 108; DA-NFR-001 |
| TCS-BOOK-02 | Try booking before opening, during the allowed period, after cutoff, after takeoff and for a cancelled flight. | Trusted service permits only eligible states; a stale client cannot bypass the server. Exact cutoff awaits owner decision. | DA-FR-109; DA-NFR-003 |
| TCS-BOOK-03 | Two test users concurrently reserve the same seat; retry one request after timeout. | At most one successful active reservation; retried submission is idempotent and does not create another booking or charge. | DA-FR-109; DA-NFR-005 |
| TCS-BOOK-04 | Select standard, aisle, window, exit-row and extra-legroom seats; review fare and submit manipulated client values. | Correct approved pricing policy applied by trusted service; fictional amount fully discounted to zero. Premium values and overlapping attributes await decision; no payment collected. | DA-FR-110; DA-NFR-003, 008 |
| TCS-BOOK-05 | Complete booking and repeat after an error; access ticket as owner and a different user. | Confirmation animation follows successful reservation; retry preserves selections; unique reference and ticket saved to owner; other user cannot read it. Ticket carries discreet simulation notice. | DA-FR-111, 112; DA-NFR-004 |
| TCS-BOOK-06 | Run booking flow with reduced motion, narrow viewport, keyboard and all three locales. | All steps remain understandable and operable without motion; errors and focus are clear; translations preserve meaning. | DA-FR-112; DA-NFR-001, 002 |

## Loyalty, privacy and notifications

| ID | Setup and action | Expected result | Requirements |
| --- | --- | --- | --- |
| TCS-LOYAL-01 | Credit completed eligible flight twice, cancel another, then invalidate a credited flight. | One ledger credit per eligible passenger/flight; cancellation has no credit; invalidation produces auditable reversal. | DA-FR-114; DA-NFR-005 |
| TCS-LOYAL-02 | Calculate tiers immediately below and exactly at 1, 4, 10, 20, 40 and 80 verified hours. | Lower bound inclusive and upper bound exclusive; calculations use unrounded duration; display does not change calculation. | DA-FR-113, 114 |
| TCS-LOYAL-03 | Compare public leaderboard and personal map for consenting and non-consenting passengers, booked completed and cancelled journeys. | Public top three shows only allowed nickname, tier and hours; map includes eligible shared completed journeys only. Tie-breaking and airport-count details remain open. | DA-FR-115, 116; DA-NFR-004 |
| TCS-NOT-01 | Change departure and arrival gates for a booked passenger with notifications enabled, disabled and unsubscribed; replay same event. | Only authorized opted-in recipients receive a deduplicated event; preferences are respected. Actual delivery requires separate device/channel verification. | DA-FR-117; DA-NFR-004, 005 |
| TCS-NOT-02 | In isolated environment, follow a new request through existing Telegram notifier with authorized test data, including missing configuration and transient failure. | Confirm actual delivery or identify and record the precise failure; no sensitive data in logs; retry/deduplication behavior documented. Owner reports failure; cause and deployed configuration remain unverified. | DA-FR-NOT-001 |
| TCS-NOT-03 | Exercise browser push with permission granted/denied, open and closed tab, account switch and supported devices. | No cross-account delivery; report delivery by device and browser state, preserving known platform limitations. Reference existing issues #47–51. | DA-FR-014 |

## Regression and authorization

| ID | Setup and action | Expected result | Requirements |
| --- | --- | --- | --- |
| TCS-REG-01 | Navigate direct project-base URLs, refresh, back/forward and old anchor links across pages. | Routes and legacy links resolve on GitHub Pages; shared navigation, locale and authentication persist. | DA-FR-100; DA-NFR-007 |
| TCS-REG-02 | Exercise existing portfolio, fleet renderer, airport network, flight tools, gallery and resources on mobile and desktop. | Existing behaviors remain available; record actual browser and rendering limitations. | DA-FR-001 through 007 |
| TCS-REG-03 | Using separate test identities, submit, view, cancel and administer requests and exchange messages. | Existing validation, ownership, permissions and messages work; unauthorized access is rejected by backend rules. | DA-FR-008 through 013, 015, 016; DA-NFR-003 |
| TCS-REG-04 | Install app; update service worker, reload and repeat offline, then reconnect. | Correct app scope, cache upgrade and recovery; no stale account data exposed. Report unsupported environments. | DA-FR-017; DA-NFR-007 |
| TCS-SEC-01 | Non-admin attempts manifest read, gate change and booking controls directly; user requests another user's profile or ticket. | Backend denies access regardless of hidden UI; denied actions do not mutate data. | DA-FR-118; DA-NFR-003, 004 |
| TCS-SEC-02 | Inspect repository artifacts, logs and sanitized test reports. | No secrets, contact information, notification tokens or real request content committed or exposed. | DA-NFR-004 |

DA-FR-119 remains unresolved; define tests only when its optional scope is approved. Service quotas, browser support matrix, privacy retention and numerical performance targets require decisions before they can be measured.
