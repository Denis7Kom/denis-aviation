# Data model and ownership

> **4.45.2 — current reference.** Current physical paths used in the code: reservationFlights/{id}/seats/{seat}, reservationUsers/{uid}/tickets/{reference}, reservationUsers/{uid}/journeys/{flight}, reservationUsers/{uid}/ledger/{flight-revision}, reservationContacts, liveFlight/current, flightSchedule/current, flightHistory/{id}, flightBriefings/{id}, fleet/current, staff/current, virtualEconomy/current, flightTracker/current and flightTracker/credits. See [prebooking](../booking-service/prebooking.js), [account](../booking-service/account.js), [schedule](../booking-service/schedule.js), [tracker](../booking-service/tracker.js), [Firestore adapter](../booking-service/firestore.js) and [rules](../firestore.rules). These are repository paths, not a live database listing. Earlier TO-BE domain entities below remain conceptual.

Reference: DA-DATA · Version: 0.1.1 · Status: Draft  
AS-IS baseline: 3.11.1 / 60456ea5. TO-BE is a conceptual proposal, not a deployed schema.

## Existing request data

The following summarizes repository rules, not a live database inspection. The deployed rules and active `secureApi` setting have not been verified. See [firestore.rules](../firestore.rules) and [request service](../functions/index.mjs) for authoritative implementation details.

| Record                                                                | Purpose and observed controls                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `flightRequests/{id}`                                                 | Request owner, verified owner email, type, network, date/time/timezone, callsign, route, optional contact and notes, status, server creation time and optional server status-transition time (`statusChangedAt`). Direct creation is conditional on `secureApi`, authentication, validation and linked daily quota. |
| `flightRequests/{id}/messages/{messageId}`                            | Participant message with author UID/role, bounded body and server time. Direct creation is conditional on `secureApi`; client message updates and deletes are denied.                                                                                                                                               |
| `requestQuotas/{uid}`                                                 | Daily creation counter linked atomically to the corresponding request; client deletion denied.                                                                                                                                                                                                                      |
| `requestService/config`                                               | Readable configuration record; client listing and writing denied. The deployed setting is unknown.                                                                                                                                                                                                                  |
| `requestPushDevices`, `requestPushDeliveries`, `requestMessageQuotas` | Rules deny client reads and writes; trusted server access follows its own credentials and permissions.                                                                                                                                                                                                              |

Request reads are limited by the rules to the owner or the configured administrator. An owner can cancel eligible requests; the administrator can change allowed statuses and maintain an administrator comment. Rules are one boundary, not a statement about privileged server credentials: server IAM access bypasses Firestore rules. Existing D1 cursor/lease state supports notification processing; preserve it during diagnosis.

A legal status transition stamps `statusChangedAt` in the same commit when the browser journal or the `requestStatusTimestamps` capability is enabled, and in the current staff service regardless of journal mode. The capability is default off until compatible Firestore rules have been deployed; existing configuration read only. Legacy status-only writers remain legal and do not invent or advance the timestamp. Comments do not change it. The separately gated terminal-request retention process excludes missing timestamps, rechecks status and the document's authoritative `updateTime` (old clients may have left an earlier `statusChangedAt`). Private `requestRetention/current` retains one immutable exact claim/ack/retirement receipt, and `bookingSettings/current` holds monotonic claim/retired versions. Bounded message cleanup precedes atomic all-empty parent deletion. All retention flags remain off until separate operator verification; see [request retention rollout](requests-and-notifications.md#terminal-request-retention-bounded-deletion-phase-4-771).

## Proposed passenger domain

Names below are conceptual. Storage technology, identifiers, indexing, retention and concrete schema are undecided. Existing requests and future passenger bookings are separate domains.

| Entity                  | Core fields or relationships                                                                                                                                  | Ownership and lifecycle                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Account                 | User ID, nickname, locale, privacy preferences                                                                                                                | Owner edits permitted fields; public visibility requires a defined consent policy.                                                              |
| Flight                  | Stable internal flight ID, external session references, aircraft configuration, route, phase, actual/planned times and completion evidence                    | Trusted service and authorized administrator manage transitions. Reconnection must not create another flight.                                   |
| Gate observation        | Flight ID, airport, departure/arrival, stand identifier, planned/actual, source, timestamp, confidence or confirmation                                        | Manual override precedence and reset are auditable; a planned stand is not an actual arrival.                                                   |
| Cabin configuration     | Standard family template, version, supported classes, seats, attributes, wings and WC locations                                                               | Versioned approved configuration; bookings retain the applicable configuration version.                                                         |
| Booking                 | Flight ID, passenger account, versioned class/seat, display identity (name or nickname), optional private email, lifecycle state, reference and creation time | Passenger sees own booking; authorized administrator sees manifest; eligibility enforced by trusted service.                                    |
| Seat reservation        | Flight ID and seat identity, reservation state and booking reference                                                                                          | A single trusted atomic operation prevents two active reservations for the same flight and seat. Exact locking mechanism is a backend decision. |
| Ticket                  | Booking reference and display snapshot                                                                                                                        | Generated only after successful reservation; access follows booking ownership. No real travel entitlement.                                      |
| Loyalty ledger entry    | Passenger, flight, verified eligible duration, credit or reversal, event identity and evidence reference                                                      | Trusted writes only; one effective credit per eligible passenger/flight; reversal is auditable.                                                 |
| Notification preference | Account, event category, channel, consent and change time                                                                                                     | Owner controls preferences and unsubscribe; contact information is private.                                                                     |
| Notification delivery   | Event identity, authorized recipient, channel, status, attempt metadata                                                                                       | Trusted service deduplicates events; provider acceptance is distinct from device display.                                                       |
| Audit record            | Actor, action, object, timestamp and minimal before/after details                                                                                             | Restricted access; retention and deletion policy require approval. Avoid secrets and unnecessary personal data.                                 |

## Invariants

1. A seat cannot have more than one active booking on the same flight. Booking, eligibility checks and seat allocation must be protected by the same trusted atomic boundary, as appropriate to the selected backend.
2. Flight, price, seat availability, identity and loyalty totals submitted by a client are never authoritative.
3. Retries with the same operation identity must not create duplicate bookings or duplicate effective credits.
4. Unknown, estimated, planned and confirmed observations remain distinguishable; timestamps and source travel with displayed external data.
5. Completion and loyalty credit require evidence or authorized review. Disconnect alone is insufficient; an invalidated credit has an auditable reversal.
6. Profile visibility and private manifests are separate. A public leaderboard may expose only the approved minimal fields for consenting profiles; define consent withdrawal behavior before implementation.
7. Retention, deletion, backup, access requests and restoration must be specified before collecting new passenger data. No production migration is authorized by this document.

## Relationships

```mermaid
erDiagram
    ACCOUNT ||--o{ BOOKING : owns
    FLIGHT ||--o{ BOOKING : has
    CABIN_CONFIGURATION ||--o{ FLIGHT : configures
    FLIGHT ||--o{ GATE_OBSERVATION : records
    ACCOUNT ||--o{ LOYALTY_ENTRY : receives
    FLIGHT ||--o{ LOYALTY_ENTRY : supports
```

This diagram represents logical relationships only; it does not prescribe tables, Firestore paths or cascade deletion behavior. See [acceptance scenarios](TEST_STRATEGY.md) and [roadmap](ROADMAP_TRACEABILITY.md).

Owner refinements (2026-12-20): resolve actual reported type to one of twelve family templates in FLEET, retaining type separately. Enforce unique active reservation per account/flight as well as flight/seat. Ticket viewing is initial scope, passenger amendments/cancellation deferred. A change of aircraft must not overwrite an existing booking snapshot; substitution outcome/expiry remains pending. Private optional email is not part of public ranking or manifest views beyond authorized need. The schema remains conceptual.

## Issue #71 additive implementation

The [migration record](../firestore-migrations/2026-12-20-issue-71.md) defines the implemented paths. The collector adds `blockOffAt`, `blockOnAt` and `timingReliable` to both the public projection and private history. Existing records without these fields cannot earn automatic credit. The Worker creates private `reservationUsers/{uid}/journeys/{flightId}` and append-only `ledger/{flightId}-{revision}` records, a private nickname document, and `reservationBookings/{reference}` for owner review lookup. Firestore client rules deny direct access to every reservation collection; the authorized Worker enforces account ownership and owner-only review. Data removal deletes the private journey, ledger, profile and reference records with the ticket. Public ranking is not part of this implementation.

## Issue #525 — completed-flight association and queue recovery

`reservationFlights/{plannedId}.completedFlight` retains the observed history id when the completed planner entry is removed; it is written atomically with removal. `flightTracker/credits` retains pending flights and an optional numeric `retryAt` cooldown following repeated failures. Both use existing private collections; no browser rule or migration change is required. Previously removed planner entries whose association was never retained cannot be reconstructed automatically.

## Issue #530 — derived ranking refresh marker

The private account root `reservationUsers/{uid}` carries `rankingDirty` and `rankingAttemptAt` for retryable public ranking refreshes. The authoritative mutation marks the root in the same transaction. The consistent projection and cleared marker commit together; removal retains its existing lease and deletes the private root. No public fields or access rules are changed.
