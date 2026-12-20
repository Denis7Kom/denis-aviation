# Test plan

Reference: DA-TP · Version: 0.2.0 · Status: Review draft

Scope includes regression of existing 3.11.1 behavior and staged acceptance of future features. The [test strategy](../TEST_STRATEGY.md) is the authoritative test case specification (TCS); [accessibility specification](../ACCESSIBILITY_SPEC.md) adds A11Y-01–10. No future case is marked passed until executed against an implemented requirement.

| Level                | Environment                                                | Entry criteria                                          | Exit criteria                                                    |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------- |
| Static and automated | CI, locked dependencies                                    | Approved change and exact commit                        | Required checks pass; unresolved failure blocks review           |
| Isolated integration | Emulator or approved test environment                      | Test identities and fixtures, appropriate configuration | Ownership, validation, concurrency and failure cases recorded    |
| Browser regression   | Documented desktop/mobile browsers                         | Reviewable UI and known version                         | Relevant scenarios including locales, PWA and accessibility pass |
| Live integration     | Separately authorized test environment or production check | Defined operator, safe fixture, rollback and approval   | End-to-end evidence or recorded verified blocker                 |

Record result, expected and actual behavior, tester, date, exact commit and environment. Use the [test report](TEST_REPORT.md) and [incident/summary templates](TEST_RECORD_TEMPLATES.md). Owner determines release readiness from evidence, not from percentage of passing mocks.

## 1. Introduction and references

Revision 0.2.0 (2026-12-20) expands the original plan into a formal test design. [RAD](../RAD.md) defines acceptance behavior; [SDD](../SDD.md) maps subsystem boundaries and persistent state; [SOW](../SOW.md) defines phase gates. Test case sheets and input partitions are maintained in [TCS](../TEST_STRATEGY.md).

## 2. System and features to test

| Test item                             | Coverage                                                                   | Excluded or deferred                                       |
| ------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Current portfolio and request service | All existing user flows, renderer, authorization, messages, locale and PWA | Historical results are not fresh production evidence       |
| Shared navigation / layout            | Direct paths, legacy links, session, keyboard, mobile, loading             | Numerical performance budget pending baseline              |
| Live flight services                  | Data freshness, identity, phase, gates, radios, weather                    | Actual provider fields/limits pending discovery            |
| Cabins and bookings                   | Versioned layout, eligibility, concurrency, retry, fare, ticket            | Real payments and actual travel excluded                   |
| Account / leaderboard                 | History, verified credit, reversal, tiers, consent                         | Optional features FR-119; tie and airport policies pending |
| Administration / notifications        | Role boundaries, gate change, manifest, preferences, delivery              | Production configuration checks only by authorization      |

## 3. Test approach

| Level                   | Method                                                                                    | Oracle                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Unit                    | Deterministic fixtures; category partition on phase, identity, seat and tier              | Pure domain output / invariant                                    |
| Integration             | Isolated emulator or approved test service with independent identities                    | Persisted state and role enforcement; no duplicate mutation       |
| System functional       | Browser plus approved service fixture                                                     | RAD scenario and case sheet                                       |
| System performance      | Representative device, baseline measurement and trace                                     | Approved numerical target after measurement; regressions reported |
| Pilot / acceptance      | Owner runs nominated user and admin flows in review environment                           | Acceptance criteria and recorded owner decision                   |
| Installation / recovery | Direct Pages links, install/update, offline and reconnect; restore approved test snapshot | Correct scope, safe retry, no private cached data                 |
| External integration    | Controlled test delivery and permitted source observations                                | Actual recipient result / observed response and timestamps        |

## 4. Pass/fail, suspension and resumption

A case passes only if all expected oracles are observed in its declared environment. A blocked or unexecuted case is not a pass. Suspend affected suites for unsafe test configuration, missing authorization, data leakage, corrupted fixtures, unavailable dependency or blocking build failure. Preserve sanitized evidence. Resume after the blocker is resolved, fixtures restored, commit/configuration recorded and the relevant prerequisite checks rerun. Critical identity, reservation or privacy failures block release. Owner must explicitly approve any documented deferral.

## 5. Test materials and responsibilities

| Material                               | Purpose / preparation                                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Fixed source fixtures                  | Fictional observations with known timestamps and phase transitions; no external traffic necessary for unit checks |
| Two passenger identities and one admin | Independent authorized test identities; never use real passenger data                                             |
| Versioned synthetic cabin              | Class/seat choices and occupied/available partitions; not actual aircraft configuration                           |
| Isolated storage                       | Controlled reset/cleanup; no production writes                                                                    |
| Browser matrix                         | Record versions and viewport, permissions, reduced motion and assistive tech                                      |
| Channel test fixture                   | Approved test Telegram recipient/device, consent and sanitized status; never print secret values                  |

Contributor prepares data and executes automated and scoped manual tests. Reviewer checks coverage and evidence. Owner approves controlled live checks, releases and any exceptions. Test deliverables: case sheets, execution report, incident record, summary and sanitized screenshots/log evidence. Schedule follows work package order; dates are not approved.

## 6. Category partition design

| Domain       | Input categories                         | Representative partitions / boundaries                                                                                | Case family        |
| ------------ | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Observation  | Identity, freshness, field presence      | Matched/unmatched CID; current/stale/unavailable; present/missing                                                     | LIVE-01–03         |
| Flight       | Phase, identity, outcome                 | Boarding/pushback/taxi/takeoff/climb/cruise/descent/arrival; reconnect; verified/unverified                           | LIVE-02, GATE, WX  |
| Seat         | Config, class, attributes, occupancy     | Eight approved families/unsupported; standard/window/aisle/exit/extra; combined attributes; free/reserved; concurrent | BOOK-01–04         |
| Booking      | Eligibility, principal, operation result | Before/open/pushback/auto-closed; owner/other/admin; same account different seats; success/conflict/timeout/retry     | BOOK-02–06, SEC-01 |
| Loyalty      | Outcome, cumulative time, uniqueness     | Cancelled/verified/reversed; exact tier threshold and just below; duplicate                                           | LOYAL-01–03        |
| Notification | Event, consent, channel, result          | Gate change/non-event; opted-in/out; duplicate; success/provider failure                                              | NOT-01–03          |
| UI / PWA     | Route, locale, motion, connection        | Direct/legacy; RU/EN/IT; full/reduced; offline/online; narrow/wide                                                    | REG, A11Y          |

Constraints prune impossible combinations: no real payment, no valid seat without configured cabin, no credit without eligible verified completion, no privileged mutation without trusted authorization. Exact boundaries dependent on owner decisions are blocked until specified; remaining partitions are testable independently.

Owner refinements: include family mapping, single-account-per-flight races, overlapping seat factors, optional private email and no initial passenger editing/cancellation. The aircraft substitution acceptance case is blocked pending a policy, and exact distance rate and taxi-out boundary need confirmation.
