# System Design Document (SDD)

> **4.45.2 — current reference.** The following sections preserve the original architectural design. The [current architecture baseline](CURRENT_BASELINE.md#executable-architecture) records implemented multipage, trusted Worker, Firestore, lifecycle, account, notification and build components at 4.45.2. Proposed entities are not authoritative schemas; see DATA_MODEL.md.

| Field     | Value                                               |
| --------- | --------------------------------------------------- |
| Reference | DA-SDD                                              |
| Version   | 0.2.1                                               |
| Date      | 2026-12-20                                          |
| Owner     | Denis7Kom                                           |
| Baseline  | 3.11.1 / 60456ea5                                   |
| Status    | Draft; logical target, not deployment authorization |

## Revision history

| Revision | Date       | Change                                                                                   |
| -------- | ---------- | ---------------------------------------------------------------------------------------- |
| 0.1.0    | 2026-12-19 | Initial architecture baseline and target                                                 |
| 0.2.1    | 2026-12-21 | Booking service reads the filed plan from the VATSIM feed; fare includes duration (#89)  |
| 0.2.0    | 2026-12-20 | Design goals, trade-offs, subsystem interfaces, deployment and persistence specification |

## 1. Introduction

### 1.1 Objective

Describe how the RAD requirements map to existing and proposed cooperating subsystems, process and deployment boundaries, persistent data and design trade-offs. This is a logical system design; concrete routes, provider selection, schemas and function names remain subject to issue-level approval.

### 1.2 Design goals

Priority P0 = mandatory invariant; P1 = important design property; P2 = optimization. Priority is a proposed design classification.

| Goal ID  | Priority | Category        | Description                                                  | Requirement source |
| -------- | -------- | --------------- | ------------------------------------------------------------ | ------------------ |
| DA-DG-01 | P0       | Security        | Trusted authorization for data and mutations                 | NFR-003, 004       |
| DA-DG-02 | P0       | Integrity       | Atomic seat uniqueness and repeat-safe operations            | NFR-005            |
| DA-DG-03 | P0       | Reliability     | Preserve current functionality and explicit uncertain state  | NFR-006, 007       |
| DA-DG-04 | P0       | Usability       | Accessible RU/EN/IT and reduced-motion experience            | NFR-001, 002       |
| DA-DG-05 | P0       | Domain          | Zero total, simulation-only ticket, no payment               | NFR-008            |
| DA-DG-06 | P1       | Maintainability | Shared shell, isolated page and domain modules               | FR-100, NFR-010    |
| DA-DG-07 | P1       | Efficiency      | Cache permitted observations; load costly assets on demand   | NFR-002, 009       |
| DA-DG-08 | P1       | Privacy         | Limit public projection and private exposure                 | FR-115, NFR-004    |
| DA-DG-09 | P1       | Operability     | Traceable state, failures and rollback                       | NFR-005, 010       |
| DA-DG-10 | P2       | Portability     | Avoid provider-specific UI coupling; validate cost and terms | NFR-009            |

### 1.3 Trade-off analysis

| Decision / competing goals                      | Alternative                                             | Proposed resolution                                         | Consequence                                                  |
| ----------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------ |
| Static hosting vs server authority (DG-01/06)   | All logic in browser, or full server-hosted frontend    | Keep Pages; trusted service for privileged actions          | Two deployment boundaries; cannot rely on UI for access      |
| Data speed vs freshness/cost (DG-03/07)         | Fetch on every client load or shared cache              | Cache permitted source observations with timestamps         | Staleness and outage policy needed; refresh limits undecided |
| Reservation safety vs responsiveness (DG-02/04) | Optimistic confirmation or wait for transaction         | Show pending until atomic commit                            | Slower confirmation; decisive conflict/retry behavior        |
| Motion vs accessibility (DG-04/07)              | Mandatory full animation or no animation                | Progressive motion and equivalent reduced-motion path       | Additional testing and fallback states                       |
| Accurate completion vs friction (DG-02/03)      | Automatic credit on disconnect or evidence-based review | Hold uncertain result, credit only verified completion      | Possible manual review; avoid false loyalty credit           |
| Ranking vs privacy (DG-08/04)                   | Publish all profiles or consent-limited view            | Minimal permitted projection                                | Consent and tie rule require owner approval                  |
| Reuse vs migration (DG-06/09)                   | Rewrite existing requests or isolate new domain         | Preserve request subsystem; share identity only as approved | Separate lifecycles and deployment verification              |
| Delivery reach vs cost/privacy (DG-07/08)       | Broadcast all events or targeted opt-in                 | Eligible event and preference filtering                     | Channel quotas, retries and consent pending                  |

### 1.4 References and overview

[RAD](RAD.md) provides use cases and requirements; [SOW](SOW.md) defines delivery; [ODD](ODD.md) refines object responsibilities; [ICD](ICD.md) defines logical interfaces; [DATA_MODEL](DATA_MODEL.md) specifies storage relationships; [DPD](DPD.md) details presentation and [test specification](TEST_STRATEGY.md) defines oracles.

## 2. Existing software architecture

GitHub Pages serves index.html and requests.html. esbuild compiles src/main.js and imported modules into app.js; aircraft-renderer.js supplies WebGL and software depth rendering. Fleet and airport indices are persistent references. Geometry is independent of DOM and timers. Existing lifecycle, localization, logbook, radar and challenge share src/main.js. See architecture.md for geometry invariants.

Requests use Firebase Auth and Firestore. Direct writes are governed by firestore.rules; optional secureApi mode routes creates through callable functions. Cloudflare Worker uses D1 and scheduled polling for Telegram and FCM; Firebase Functions also contain optional trigger-based FCM delivery. Active configuration is unverified. GitHub Pages does not deploy cloud rules, functions or workers. The default-off, private shadow journal of issue #666 records atomic request mutations with server timestamps and source references only; delivery remains unchanged. See [phase 1 design](requests-and-notifications.md#shadow-request-event-journal-phase-1-issue-666).

**DA-SD-01 — existing software topology**

```mermaid
flowchart TD
 B["Browser / PWA"] --> P["GitHub Pages"]
 P --> M["Portfolio and renderer"]
 P --> R["Request client"]
 R --> A["Firebase Auth"]
 R --> D["Firestore"]
 R -. optional .-> F["Callable functions"]
 F --> D
 W["Worker / scheduler"] --> D
 W --> Q["D1 processing state"]
 W --> N["Telegram / FCM"]
```

Source inspection confirms repository components, not active deployment. Existing notification and optional trusted service paths must be verified independently.

## 3. Proposed software architecture

### 3.1 Architecture overview and decomposition

Physical directory index.html pages with shared build-time shell, page-specific JavaScript bundles and common design tokens. Keep existing request domain distinct from passenger booking. Shared auth/session, locale, relative project paths and service-worker scope. Preserve old anchors through documented migration. Progressive view transitions with fallback.

Proposed logical modules: navigation/shell, fleet/cabin, live feed adapter, flight lifecycle, weather adapter, gate resolver, booking service, ticket renderer, loyalty ledger, passenger read model, notification dispatcher, admin console. Names are conceptual until detailed design approval.

Trusted backend validates automatic booking eligibility and both unique flight/seat and unique account/flight reservation in one atomic operation. Never trust client fare, flight phase, identity or loyalty totals. External data adapters cache observations and expose source/time/freshness. A stable flight identity survives reconnects. Completion requires reliable evidence or authorized review.

Issue #71 implements the account read model and ledger in the existing booking Worker. The collector persists full block-time evidence with the flight identity. A passenger-authorized reconciliation transaction creates one journey and its first immutable ledger event; subsequent owner reviews append a revision and update only the private journey projection. `GET /account` derives totals from effective credited journeys and has no write side effect. Firestore client policies deny direct private-record access. The static account page renders a private map from the server projection without caching its response in the service worker.

### 3.2 Deployment strategy and decisions

Retain static Pages. Evaluate existing Firebase and Cloudflare services before selecting the booking backend. Do not assume Functions are active or free. No billing change without owner approval. Separate deployment and rollback plans for static assets, rules, database migrations and workers. Phase 0 must pass regression tests before passenger implementation.

### 3.3 Design risks

External API fields and licenses unverified; gate and radio data may be absent; simulator scenery differs; polling may miss intermediate states; notification delivery may fail or duplicate; public leaderboard requires privacy controls. Telegram failure and browser-push issues #47–51 remain open. See RAD for requirements and ENGINEERING_BASELINE.md for evidence limitations.

### 3.4 Subsystem responsibilities and separation

| Logical component         | Responsibility                                                                                                  | Boundary or dependency                                                |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Shared page shell         | Nav, footer, locale, accessibility and session presentation                                                     | Static client; no privileged data or authorization decisions          |
| Existing aviation modules | Portfolio, renderer, airport network, flight demos and gallery                                                  | Preserve reference data, renderer contracts and existing interactions |
| Existing request domain   | Request submission, status, chat and admin handling                                                             | Firebase rules and optional trusted service; separate from bookings   |
| External adapters         | Normalize source, observed time, freshness and available values                                                 | VATSIM, METAR, radio and stand data source decisions                  |
| Flight lifecycle          | Stable identity, phase progression and completion evidence                                                      | Trusted service; uncertain observations retained for review           |
| Cabin configurations      | Versioned family template, class and seat definitions                                                           | Approved aircraft configuration and meaningful labels                 |
| Booking domain            | Automatic eligibility, reservation, reference and private ticket (passenger self-service cancellation deferred) | Single trusted atomic operation where required; backend undecided     |
| Loyalty domain            | Verified credit, reversal and read projections                                                                  | Completion evidence; public consent policy                            |
| Notification domain       | Event eligibility, preferences, delivery and retry                                                              | Existing request notifications distinct from new passenger events     |
| Administration            | Authorized controls and minimal audit                                                                           | Trusted service and rules; no reliance on hidden navigation           |

### 3.5 Subsystem interface and ownership contracts

Logical contracts below are proposed; see [ICD](ICD.md) for accepted data semantics. No endpoint path, cloud binding or schema is implied.

| Subsystem                 | Inputs                                                      | Outputs                                   | Invariants / failure owner                                                                                                            |
| ------------------------- | ----------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Shared shell              | Route, locale, session projection                           | Page, navigation, localized UI            | Public fallback; no privileged data in static assets                                                                                  |
| Legacy aviation           | Reference aircraft, airports, flight fixtures               | 3D, tools, gallery and resources          | Preserve stable indices and renderer contracts                                                                                        |
| Request domain            | Auth identity, validated request/message                    | Request document/status, alerts           | Existing rules and quota; no passenger side effects                                                                                   |
| Observation adapters      | Permitted source responses                                  | Timestamped typed observations            | Missing/stale distinguishable; no fabricated data                                                                                     |
| Lifecycle                 | Pilot identity, observations, review input                  | Stable flight, phase, completion decision | Reconnect does not duplicate; disconnect not completion                                                                               |
| Gate/weather projection   | Flight phase, stand/METAR observations, override            | Display values and freshness              | Phase table in RAD; planned/actual distinct                                                                                           |
| Cabin catalog             | Approved configuration and version                          | Class/seat definitions and attributes     | Select family from normalized reported type; immutable version for stored booking; hide absent class; unsupported type blocks booking |
| Reservation service       | Auth identity, flight, seat, operation key, minimum details | Confirmed reference or structured error   | Atomic eligibility and both uniqueness constraints; trusted distance-based fare and maximum seat premium; no real charge              |
| Ticket/account read model | Own bookings, permitted projections                         | Ticket, history, private totals           | Authorize every read; no private service-worker cache assumed                                                                         |
| Loyalty                   | Verified outcome, eligible booking, duration                | Credit/reversal and total                 | Idempotent credit; unrounded tier                                                                                                     |
| Public ranking            | Approved consent and verified totals                        | At most three minimal entries             | No contact or internal records                                                                                                        |
| Admin controls            | Authorized identity, command, reason                        | Mutation result and audit                 | Manual plan distinct from actual, backend access enforced                                                                             |
| Notification dispatcher   | Committed domain event, preferences                         | Delivery result and retry/suppression     | Deduplication, minimal payload, separate existing request delivery                                                                    |

**DA-SD-02 — subsystem decomposition**

```mermaid
flowchart TD
 subgraph C["Static presentation"]
 H["Shared shell"] --> L["Legacy tools"]
 H --> R["Requests"]
 H --> U["Flight / passenger UI"]
 end
 subgraph T["Trusted domain processing"]
 A["Observation adapters"] --> F["Lifecycle and gates"]
 F --> B["Reservation"]
 B --> P["Account and loyalty"]
 P --> N["Notifications"]
 F --> N
 G["Admin commands"] --> F
 G --> B
 end
 U --> F
 U --> B
 U --> P
 U --> G
 R --> X["Existing request backend"]
```

**DA-SD-03 — proposed layered architecture**

```mermaid
flowchart TD
 C["Browser pages and PWA"] --> I["Identity and authorized interfaces"]
 I --> D["Domain services"]
 D --> S["Persistent records"]
 D --> E["External adapters"]
 E --> O["Flight / weather sources"]
 E --> N["Delivery providers"]
 S --> P["Authorized read projections"]
 P --> I
```

The service, database and scheduler may be hosted together or separately; provider selection is an open architecture decision.

### 3.6 Availability and failure handling

On external outage or stale observation, preserve safe last-known information only with timestamps and explicit status. Disable booking if the trusted service cannot establish eligibility. Recover a lost confirmation using the same operation identity. Keep planned and actual gate observations distinct; do not infer completion from disconnect. Preserve current request functionality if a new passenger module is unavailable.

### 3.7 Cross-cutting engineering constraints

Shared build artifacts and assets must work under the project base path. Use lazy loading for expensive renderer and map features and a usable fallback when unavailable. Preserve existing PWA scope, cache versioning and update behavior; avoid caching private account or booking content without an approved security design. Use RU/EN/IT message keys, route metadata, native date/time localization and explicit time-zone semantics. The accessibility target and component tests are specified in [ACCESSIBILITY_SPEC](ACCESSIBILITY_SPEC.md).

Define measurable performance, capacity, availability, recovery and delivery targets after baseline measurement and provider selection; no numerical SLA or quota is assumed. The [decision register](DECISION_REGISTER.md) records pending choices; [architecture diagrams](ARCHITECTURE_DIAGRAMS.md), [data model](DATA_MODEL.md) and [interface control](ICD.md) describe design obligations.

### 3.8 Hardware/software mapping and deployment

| Execution node                            | Software / responsibility                                         | Networking and ownership                                       |
| ----------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------- |
| Visitor device (desktop/mobile)           | Browser, HTML/CSS/JS, service worker, optional WebGL              | Public HTTPS, project scope, device-specific fallback          |
| GitHub Pages                              | Versioned static artifact                                         | Public assets only; no trusted server credentials              |
| Firebase identity                         | Existing authentication integration                               | Identity tokens, verified authentication configuration         |
| Existing Firestore and optional functions | Existing requests, quotas and chat                                | Rules and server authorization; deployment unverified          |
| Existing Worker + D1                      | Scheduled notification processing and delivery state              | Private bindings; controlled test needed                       |
| Proposed trusted runtime                  | Observations, lifecycle, reservation, admin, loyalty and dispatch | Provider undecided; authenticated interfaces and private store |
| External data/delivery providers          | Flight observations, weather and opted-in delivery                | Permitted APIs, quotas and terms require verification          |
| CI runner                                 | Locked dependency build, checks, review artifact                  | No production credentials in documentation or public artifact  |

**DA-DD-01 — target deployment mapping**

```mermaid
flowchart TD
 U["Mobile / desktop browser"] --> P["GitHub Pages static host"]
 U --> I["Identity provider"]
 U --> B["Trusted API runtime"]
 B --> S["Private domain store"]
 B --> F["External flight / weather APIs"]
 B --> N["Delivery provider"]
 U --> R["Existing request services"]
 C["CI runner"] --> P
```

Cloud setup is not changed by documentation. Deployment order: approve schema/provider and migration, verify isolated backend, deploy compatible frontend with rollback plan, then enable feature scope. Rollback must not discard committed bookings or credits. See [RELEASE](RELEASE.md).

### 3.9 Access and failure boundaries

| Caller                  | Allowed scope                                                    | Denied / degraded behavior                                   |
| ----------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ |
| Anonymous               | Public projections only                                          | Private account, manifest and mutations denied               |
| Authenticated passenger | Own profile, own bookings, eligible reservations and preferences | Foreign records and admin actions denied                     |
| Requester               | Own existing requests and participant chat                       | No implicit passenger admin permission                       |
| Administrator           | Explicitly authorized commands and manifest                      | Authenticated but unauthorized identities rejected           |
| Trusted service         | Least privilege for its documented processing purpose            | Privileged access reviewed separately from client rules      |
| Offline / stale client  | Public cached shell where permitted                              | No unverified booking confirmation, gate inference or credit |

## 4. Persistent data management

### 4.1 Existing data inventory

The existing schema is documented in [DATA_MODEL](DATA_MODEL.md) from repository rules; live collections, counts and deployed settings were not inspected.

| Existing collection / document                                  | Logical attributes / type                                                                                                                                         | Access and lifecycle                                  |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| flightRequests                                                  | Owner and verified email (identity/text), request type/network/callsign/route (text), date/time/timezone (temporal/text), status (enum), created time (timestamp) | Owner or configured admin; allowed status changes     |
| flightRequests/messages                                         | Author UID/role (identity/enum), body (bounded text), creation time (timestamp)                                                                                   | Authorized participant; client edit/delete denied     |
| requestQuotas                                                   | UID (key), daily counter (integer) and quota period                                                                                                               | Linked creation quota                                 |
| requestService/config                                           | secureApi (configuration flag)                                                                                                                                    | Client reads permitted by rules; writes restricted    |
| requestPushDevices, requestPushDeliveries, requestMessageQuotas | Device/delivery/quota records (server-managed)                                                                                                                    | Client access denied; exact deployed state unverified |
| Worker D1                                                       | Processing cursor and lease state                                                                                                                                 | Preserve during notification diagnosis                |

Names and types in this table describe observed semantics, not an exhaustive field-by-field migration contract.

### 4.2 Proposed logical entities and attributes

Types are technology-neutral; IDs are opaque, time is an agreed UTC timestamp, duration uses precise units before display rounding. Mandatory fields below are design candidates; concrete schema and retention require approval.

| Entity              | Attribute                                        | Logical type / constraint                                                   |
| ------------------- | ------------------------------------------------ | --------------------------------------------------------------------------- |
| Account             | accountId, nickname, locale                      | ID, display text, RU/EN/IT enum                                             |
| Account             | publicVisibility, notification preferences       | Consent state, managed private values                                       |
| Flight              | flightId, pilotIdentity, source session evidence | Stable ID, source identity, reference(s)                                    |
| Flight              | phase, origin, destination, observedAt           | Enum, ICAO text, timestamp                                                  |
| Flight              | outcome, verifiedDuration, evidence reference    | Enum, duration nullable until verified, reference                           |
| Observation         | source, observedAt, receivedAt, quality          | Source label, timestamps, freshness enum                                    |
| Gate observation    | flightId, airport, direction, stand              | Foreign ID, ICAO, departure/arrival enum, text                              |
| Gate observation    | plan/actual, source, override, observedAt        | Enum, provenance, override state, timestamp                                 |
| Cabin configuration | configId, version, family template               | ID/version pair and approved family; immutable booking reference            |
| Seat                | config version, seatCode, cabin                  | Composite identifier, text, class enum                                      |
| Seat                | position, exitRow, extraLegroom                  | Position enum, independent booleans                                         |
| Booking             | bookingId, flightId, accountId, config/seat      | ID and foreign references; active flight/seat and account/flight uniqueness |
| Booking             | reference, operation key, status, createdAt      | Unique reference; scoped idempotency key; enum; server time                 |
| Booking             | quoted fare, discount, total                     | Approved fictional currency/minor units; total always zero                  |
| Ticket              | bookingId, presentation snapshot                 | Reference and minimal ticket display; access owner/admin policy             |
| Loyalty entry       | accountId, flightId, bookingId, duration         | References and precise duration; unique eligible credit                     |
| Loyalty entry       | entry type, reversal reference, evidence         | Credit/reversal enum, optional original ID, evidence reference              |
| Preference          | accountId, event category, channel, consent      | Composite key, enums and consent timestamp                                  |
| Delivery            | eventId, recipient scope, channel, state         | Logical deduplication identity and delivery status                          |
| Audit record        | actor, action, scope, timestamp, outcome         | Restricted provenance; no unnecessary personal payload                      |

### 4.3 Data relationships and integrity

```mermaid
erDiagram
 ACCOUNT ||--o{ BOOKING : owns
 FLIGHT ||--o{ BOOKING : contains
 CABIN_CONFIG ||--|{ SEAT : defines
 CABIN_CONFIG ||--o{ FLIGHT : configures
 SEAT ||--o{ BOOKING : selected
 BOOKING ||--o| TICKET : issues
 BOOKING ||--o{ LOYALTY_ENTRY : credits
 FLIGHT ||--o{ GATE_OBSERVATION : records
 ACCOUNT ||--o{ PREFERENCE : controls
 PREFERENCE ||--o{ DELIVERY : governs
```

A booking transaction must enforce both flight/seat and account/flight uniqueness and automatic eligibility in the same trusted operation; historical cancelled records are not active reservations. Store and reuse the operation identity after ambiguous response. Loyalty entries must support audit and reversal, never mutate an aggregate as the sole source of truth. Public ranking is a limited projection, not direct access to private account data.

### 4.4 Persistence, recovery and retention decisions

Approve provider, indexes, migration compatibility, backup/restore test, retention/deletion policy and audit access before implementation. Define least-privilege read projections and document which data may be cached; avoid private PWA content by default. Quantitative recovery targets, capacity and delivery SLA are not yet established. Historical evidence and mockup examples are not production fixtures.

### 4.5 Booking refinements (2026-12-20)

Resolve the externally reported aircraft type through a centralized alias-to-family mapping; twelve templates in CABIN_LAYOUTS_DESIGN, independent of the callsign and existing renderer indices. A layout version binds a flight and its confirmed reservation to the correct numbered seats. Keep the actual aircraft type separately. Unsupported or ambiguous type is not silently mapped.

Calculate eligibility in trusted logic (boarding/departure through pushback when other conditions are met, no manual early closure; automatic close at start of taxi-out). Enforce one active seat per account per flight in addition to seat uniqueness. A retry of the same operation returns the original result, whereas a second distinct booking for the same flight/account is rejected. No passenger self-service seat/class change or cancellation in the first release.

Use a trusted distance-based base fare and applicable class factor; select the maximum seat factor for independent seat attributes. Use the approved fare (great-circle distance × EUR 0.07/km + filed minutes × EUR 0.50) × class × maximum seat factor, rounded once to cents (RAD, #89). The booking service reads the filed duration of the owner's current flight from the public VATSIM data feed (`booking-service/vatsim.js`, cached for 15 seconds), requires callsign, departure and arrival to match the current flight and accepts 1 to 1,440 minutes; otherwise it answers `noPlan` and sells nothing (ADR-14). Verify airport coordinates. A booking stores a private passenger display identity (full name or nickname), optional email, class, seat and immutable ticket snapshot. No aircraft substitution algorithm is approved. Proposed safe handling pending owner decision: preserve confirmed records and suspend affected new reservations if the changed configuration cannot be reconciled.

## 5. Glossary

| Term                            | Definition                                                                |
| ------------------------------- | ------------------------------------------------------------------------- |
| Adapter                         | Boundary translating source-specific responses to a domain representation |
| Projection                      | Derived read representation of authorized data                            |
| Atomic                          | All necessary reservation effects commit together or none commit          |
| Idempotency                     | Repeat of one operation has no additional business effect                 |
| Deployment node                 | Runtime location responsible for executing or storing a subsystem         |
| Immutable configuration version | Historical seat layout reference retained for existing bookings           |
| D1                              | Existing Worker-side persistence used for notification processing state   |
| Trade-off                       | Deliberate compromise between competing design goals                      |
