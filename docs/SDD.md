# System Design Document

Reference: DA-SDD · Version: 0.1.0 · Date: 2026-12-19 · Status: Draft · Owner: Denis7Kom

Baseline: 3.11.1 (60456ea5). Target: planned upgrade. Revision 0.1.0 establishes the initial review draft.

## AS-IS architecture

GitHub Pages serves index.html and requests.html. esbuild compiles src/main.js and imported modules into app.js; aircraft-renderer.js supplies WebGL and software depth rendering. Fleet and airport indices are persistent references. Geometry is independent of DOM and timers. Existing lifecycle, localization, logbook, radar and challenge share src/main.js. See architecture.md for geometry invariants.

Requests use Firebase Auth and Firestore. Direct writes are governed by firestore.rules; optional secureApi mode routes creates through callable functions. Cloudflare Worker uses D1 and scheduled polling for Telegram and FCM; Firebase Functions also contain optional trigger-based FCM delivery. Active configuration is unverified. GitHub Pages does not deploy cloud rules, functions or workers.

## TO-BE architecture

Physical directory index.html pages with shared build-time shell, page-specific JavaScript bundles and common design tokens. Keep existing request domain distinct from passenger booking. Shared auth/session, locale, relative project paths and service-worker scope. Preserve old anchors through documented migration. Progressive view transitions with fallback.

Proposed logical modules: navigation/shell, fleet/cabin, live feed adapter, flight lifecycle, weather adapter, gate resolver, booking service, ticket renderer, loyalty ledger, passenger read model, notification dispatcher, admin console. Names are conceptual until detailed design approval.

Trusted backend validates booking eligibility and unique flight/seat reservation in one atomic operation. Never trust client fare, flight phase, identity or loyalty totals. External data adapters cache observations and expose source/time/freshness. A stable flight identity survives reconnects. Completion requires reliable evidence or authorized review.

## Deployment and decisions

Retain static Pages. Evaluate existing Firebase and Cloudflare services before selecting the booking backend. Do not assume Functions are active or free. No billing change without owner approval. Separate deployment and rollback plans for static assets, rules, database migrations and workers. Phase 0 must pass regression tests before passenger implementation.

## Risks

External API fields and licenses unverified; gate and radio data may be absent; simulator scenery differs; polling may miss intermediate states; notification delivery may fail or duplicate; public leaderboard requires privacy controls. Telegram failure and browser-push issues #47–51 remain open. See RAD for requirements and ENGINEERING_BASELINE.md for evidence limitations.

## Component responsibilities and separation

| Logical component         | Responsibility                                                  | Boundary or dependency                                                |
| ------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------- |
| Shared page shell         | Nav, footer, locale, accessibility and session presentation     | Static client; no privileged data or authorization decisions          |
| Existing aviation modules | Portfolio, renderer, airport network, flight demos and gallery  | Preserve reference data, renderer contracts and existing interactions |
| Existing request domain   | Request submission, status, chat and admin handling             | Firebase rules and optional trusted service; separate from bookings   |
| External adapters         | Normalize source, observed time, freshness and available values | VATSIM, METAR, radio and stand data source decisions                  |
| Flight lifecycle          | Stable identity, phase progression and completion evidence      | Trusted service; uncertain observations retained for review           |
| Cabin configurations      | Versioned class and seat definitions                            | Approved aircraft configuration and meaningful labels                 |
| Booking domain            | Eligibility, reservation, reference, ticket and cancellation    | Single trusted atomic operation where required; backend undecided     |
| Loyalty domain            | Verified credit, reversal and read projections                  | Completion evidence; public consent policy                            |
| Notification domain       | Event eligibility, preferences, delivery and retry              | Existing request notifications distinct from new passenger events     |
| Administration            | Authorized controls and minimal audit                           | Trusted service and rules; no reliance on hidden navigation           |

## Availability and failure handling

On external outage or stale observation, preserve safe last-known information only with timestamps and explicit status. Disable booking if the trusted service cannot establish eligibility. Recover a lost confirmation using the same operation identity. Keep planned and actual gate observations distinct; do not infer completion from disconnect. Preserve current request functionality if a new passenger module is unavailable.

## Cross-cutting engineering constraints

Shared build artifacts and assets must work under the project base path. Use lazy loading for expensive renderer and map features and a usable fallback when unavailable. Preserve existing PWA scope, cache versioning and update behavior; avoid caching private account or booking content without an approved security design. Use RU/EN/IT message keys, route metadata, native date/time localization and explicit time-zone semantics. The accessibility target and component tests are specified in [ACCESSIBILITY_SPEC](ACCESSIBILITY_SPEC.md).

Define measurable performance, capacity, availability, recovery and delivery targets after baseline measurement and provider selection; no numerical SLA or quota is assumed. The [decision register](DECISION_REGISTER.md) records pending choices; [architecture diagrams](ARCHITECTURE_DIAGRAMS.md), [data model](DATA_MODEL.md) and [interface control](ICD.md) describe design obligations.
