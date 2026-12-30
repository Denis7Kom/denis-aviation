# Object Design Document (ODD)

> **4.45.2 — current reference.** Current module boundaries and invariants: booking/main.js orchestrates UI, seat-map.js renders selection, recovery.js filters private ticket records; booking-service/worker.js authorizes and atomically reserves; account.js owns private journeys and ledger, tracker.js settles lifecycle; schedule.js owns published-flight state. See [current baseline](CURRENT_BASELINE.md). Older conceptual contracts below are design history.

Reference: DA-ODD · Version: 0.2.0 · Date: 2026-12-20 · Status: Draft  
Baseline: 3.11.1 / 60456ea5. The previous operations content is consolidated in [RELEASE](RELEASE.md). This document specifies object design, not operational deployment.

## 1. Purpose and references

Refine the boundary/control/entity objects in [RAD](RAD.md) into candidate responsibilities, interfaces and design invariants. [SDD](SDD.md) describes subsystem design; [ICD](ICD.md) defines interface semantics and [DATA_MODEL](DATA_MODEL.md) describes relationships. Names are conceptual, not approved implementation paths.

## 2. Existing object and module design

| Source module                      | Observed responsibility                      | Preservation obligation                                                     |
| ---------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------- |
| src/main.js                        | Existing application interactions and state  | Split only behind tested behavior and stable references                     |
| src/data/aircraft.js               | Aircraft definitions                         | Preserve indices and distinguish actual variants from future cabin families |
| src/aircraft/geometry.js           | Geometry construction                        | Preserve geometry invariants; no DOM/timer dependency                       |
| aircraft-renderer.js               | Rendering                                    | Preserve supported controls, fallback and visual behavior                   |
| requests.js                        | Current request UI, authentication, and chat | Keep private request domain independent of passenger booking                |
| functions/domain.mjs and index.mjs | Optional trusted request behavior            | Verify active mode; do not silently change existing contract                |
| telegram-notifier/worker.js        | Scheduled notification delivery              | Preserve processing state; diagnose separately                              |

## 3. Proposed control contracts

| Conceptual operation     | Inputs                                                             | Preconditions                                      | Postcondition / failure                                                                            |
| ------------------------ | ------------------------------------------------------------------ | -------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Normalize observation    | Permitted provider response, source and observation time           | Known source contract                              | Typed availability/freshness; missing data never synthesized                                       |
| Reconcile flight         | Existing identity and observations                                 | Approved identity matching policy                  | Stable flight reference or review state; no completion solely on disconnect                        |
| Project flight display   | Flight state, gate and METAR                                       | Known current phase or uncertain state             | RAD phase visibility and provenance rules                                                          |
| Resolve stand            | Airport, parked evidence, manual override                          | Approved geometry or authorized input              | Planned/actual distinction; ambiguity not actual                                                   |
| List cabin options       | Versioned approved family configuration                            | Known flight/configuration                         | Available classes and seats; missing configuration blocks booking                                  |
| Quote fictional fare     | Class, seat attributes, approved price policy                      | Configured seat                                    | Fully discounted price, total zero                                                                 |
| Reserve seat             | Authorized principal, flight, seat, operation key, allowed details | Current server eligibility, approved configuration | Atomic unique flight/seat and account/flight reservation and reference or no mutation on rejection |
| Retrieve booking result  | Principal and operation identity                                   | Same authorized owner                              | Existing result or explicit unknown/pending                                                        |
| Project ticket           | Authorized booking reference                                       | Confirmed reservation                              | Minimal own ticket; no real travel entitlement                                                     |
| Credit completed journey | Booking and verified completion duration                           | Eligible verified flight                           | Unique credit or no-op; precise duration                                                           |
| Reverse credit           | Authorized invalidation evidence                                   | Existing credit                                    | Auditable reversal                                                                                 |
| Update preference        | Account, category, channel, consent                                | Authorized owner                                   | Persisted consent; future dispatch respects unsubscribe                                            |
| Dispatch event           | Committed event, eligible recipient, preference                    | Approved channel                                   | Deduplicated delivery status or suppressed/retry state                                             |
| Apply admin command      | Authorized actor, flight, command, reason                          | Permission and validated domain input              | Committed change and audit, or denial without mutation                                             |

### 3.1 Reservation object collaboration

```mermaid
classDiagram
 class BookingBoundary
 class ReservationControl
 class EligibilityPolicy
 class FarePolicy
 class ReservationRepository
 BookingBoundary --> ReservationControl
 ReservationControl --> EligibilityPolicy
 ReservationControl --> FarePolicy
 ReservationControl --> ReservationRepository
```

Atomicity belongs to the repository/service transaction, not the boundary. The control checks the authoritative state, calculates fare and requests persistence; the UI presents the resulting outcome.

### 3.2 Design patterns and rationale

**Adapter** isolates external observation format and errors from lifecycle logic. Each provider adapter supplies normalized timestamped data; a synthetic adapter supports deterministic tests. The consumer must not assume a field is always present. Tests: TCS-LIVE-01/03, TCS-WX-01.

**State machine** makes flight and booking transitions explicit, including uncertainty and rejected transitions. Separate connectivity from flight outcome; a lost connection is not a transition to Completed. Tests: TCS-LIVE-02, TCS-BOOK-02/03.

**Repository / ledger** isolates trusted persistence and makes repeated operations safe. Use an atomic uniqueness mechanism suitable for the approved store, and credit/reverse via auditable entries rather than trusting client totals. Tests: TCS-BOOK-03 and TCS-LOYAL-01.

See [design patterns](DESIGN_PATTERNS.md) for alternative applicability. These choices do not authorize a new dependency.

## 4. Invariant and error model

| Invariant                                                     | Observable failure handling                                 |
| ------------------------------------------------------------- | ----------------------------------------------------------- |
| One active reservation per flight/seat and per account/flight | Seat conflict returns recoverable selection state           |
| Same operation cannot create multiple reservations            | Recover existing outcome after ambiguous response           |
| Confirmed ticket requires commit                              | Pending/error UI has no confirmed ticket                    |
| Credit requires verified completion                           | Hold uncertain result, no aggregate increase                |
| Planned assignment is not actual stand                        | Label planned until verified or explicitly confirmed actual |
| Authorization is independent of route visibility              | Deny private action without mutation                        |
| Source absence is not a fabricated value                      | Hide unknown or show explicit unavailable status            |
| Public consent controls ranking                               | Only minimal permitted projection                           |

## 5. Design constraints and traceability

Unit-level partitions in [TCS](TEST_STRATEGY.md) correspond to the operations above; concrete signatures and test files are decided per approved issue. Do not equate conceptual objects with current code. Provider, data schema, retention, cabin geometry, aircraft substitution and airport coordinate validation remain in the [decision register](DECISION_REGISTER.md).

The cabin selector resolves a reported aircraft type to an approved shared family template (FLEET), not an airline-specific layout. Eligibility permits pushback, no manual booking open/close command; approved automatic cutoff at start of taxi-out. Fare policy depends on route distance and the highest applicable seat factor; approved numeric factors and rate are in RAD. Passenger self-service amendment/cancellation is deferred, and the substitution policy is not approved.
