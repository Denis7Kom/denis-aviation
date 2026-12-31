# Current implementation baseline — 4.45.2

**Audit date:** 30 December 2026. **Repository base:** `3a284e5302055dc53c02d74c051ab623d57a6fd2`.

This document supersedes outdated statements about the _current_ system in older conceptual chapters, without approving unfinished specifications. The [implementation inventory](IMPLEMENTATION_INVENTORY.md) maps every requirement to its recorded status and evidence. Code references, test results, deployment and real-account acceptance are separate.

## 31 December 2026 evidence supplement

Repository snapshot: 4.49.0, commit `b447bedd57660a06fbd0679010ba1d57cdd4f750` (PR #546). The earlier 4.45.2 audit below remains a dated historical record; this supplement records the reviewed changes since it, not a new whole-product certification.

| Concern             | Current source behavior / focused evidence                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| DA-FR-111, 176      | First own-ticket purchase establishes the SkyClub profile; later bookings cannot implicitly rename it. Explicit profile rename leaves existing tickets unchanged. [Stable name](../tests/stable-skyclub-name.cjs).                                                                                                                                                                                                                                                       |
| DA-FR-155, 334, 391 | Automatic completion queues eligible credits; owner completion starts credit immediately using the recorded arrival (including an explicitly future arrival). Failed batches retain retry state; deleting a completed record preserves identity. Owner sees aggregate status only on request or once after completion. [Recovery](../tests/credit-recovery.cjs), [credit status](../tests/admin-credit-progress.cjs), [planner UI](../tests/admin-credit-status-ui.cjs). |
| DA-FR-115, 155      | Public ranking uses consistent private account/journey state and a retryable dirty marker. [Ranking consistency](../tests/ranking-consistency.cjs).                                                                                                                                                                                                                                                                                                                      |
| DA-NFR-006, 011     | Minute tasks preserve independent work when the feed fails; indexed lookups avoid unrelated booking history; synthetic batch counts improve without asserting deployed CPU or quota usage. [Resilience](../tests/minute-resilience.cjs), [indexed reads](../tests/booking-index-queries.cjs), [read budget](../tests/minute-read-budget.cjs).                                                                                                                            |
| DA-NFR-003, 009–011 | Public build identifier performs no database reads; owner-only health checks one document, returns minimal status, and allows only coarse capacity diagnostics. [Diagnostics](../tests/booking-diagnostics.cjs).                                                                                                                                                                                                                                                         |

The RAD and inventory have 307 canonical rows: 67 I, 3 P, 131 F, 93 U and 13 nonfunctional rows without a RAD status. 97 rows name at least one test evidence file, 210 have no direct test evidence path. These counts describe the documentation only. An evidence path is not a passed acceptance test; absence of a path is not evidence that the feature has no tests. The CI documentation test reports current counts as the repository changes.

See [traceability](ROADMAP_TRACEABILITY.md) and [test execution records](test/TEST_REPORT.md) for precise behavior tested and limitations. The inspected source and local/CI results do not establish which Booking Worker revision is deployed, live authenticated behavior, daily Firestore consumption or provider availability.

## User-facing implementation

| Area       | Actual implementation                                                                                                                                                                    | Source and test evidence                                                                                                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home       | Pilot statistics, current live flight and gate/weather status, reservation block, nearest departures, logbook/airport previews, SkyClub and joint flight entry, mini radar, console.     | [Home](../src/pages/home.html), [live flight](../src/live-flight/main.js), [departures](../src/home/departures.js), [home scenes test](../tests/home-scenes.cjs)                                 |
| Flights    | Timetable, journeys with transfers, destination voting, seat selection for open flights, fictional boarding pass, VATSIM events and joint-flight request.                                | [Schedule](../src/schedule/main.js), [booking](../src/booking/main.js), [vote](../src/vote/main.js), [schedule test](../tests/flight-schedule.cjs), [connections test](../tests/connections.cjs) |
| Hangar     | Aircraft geometry, views, mechanics, livery, cabin and related flights, gallery.                                                                                                         | [Fleet](../src/pages/routes.mjs), [aircraft data](../src/data/aircraft.js), [ties](../src/fleet/ties.js), [geometry test](../tests/aircraft-geometry.cjs)                                        |
| Routes     | Airport network, map, flight log and replay.                                                                                                                                             | [Route page](../src/pages/routes.mjs), [log](../src/flight-log/main.js), [replay](../src/replay/world.ts), [route tests](../tests/routes.cjs)                                                    |
| Simulation | Local virtual aircraft/radar interactions and training material.                                                                                                                         | [Main](../src/main.js), [radar](../src/home/radar.js), [home radar test](../tests/home-radar.cjs)                                                                                                |
| Cabinet    | Google sign-in, private tickets, journey history, SkyClub tiers/credit, requests, subscriptions, privacy/removal; public ranking and virtual economy separate from private contact data. | [Account](../src/account/main.js), [account backend](../booking-service/account.js), [cabinet tests](../tests/cabinet.cjs)                                                                       |
| Admin      | Protected manifest, flight planner, lifecycle/gates, aircraft fleet, briefings, flight log, checklist, vote, economy, staff roles and passenger/ranking tools.                           | [Admin](../src/admin/main.js), [trusted API](../booking-service/worker.js), [staff test](../tests/staff.cjs), [admin test](../tests/admin-panel.cjs)                                             |

The desktop menu is Flights, Hangar, Home, Routes, Simulation, with language, search and Cabinet; mobile uses the adapted navigation and separate controls. RU/EN/IT, keyboard focus, reduced motion and PWA offline shell are design constraints.

## Executable architecture

- Static multipage HTML is produced by `scripts/build-pages.mjs` from `src/pages/`; `scripts/build.mjs` bundles JavaScript/TypeScript with esbuild. Node >=24.12, three.js, MapLibre GL, motion, Lenis and d3-force versions are pinned in package.json / package-lock.json. No runtime Node server is used by GitHub Pages.
- CSS palette and design system: style.css, glass.css, touch.css. Browser code uses lazy modules, local fonts, SVG cabin maps, a procedural aircraft renderer, WebGL/supported fallbacks, and reduced-motion behavior. The service worker caches public assets; authenticated API responses are requested without storage caching by the clients.
- Booking Worker authenticates Google/Firebase tokens, controls reservations, timetable, private account, staff permissions and administrative mutations. Firestore is the durable store; atomic seat/account locks and operation IDs prevent duplicate reservations. Public schedule and availability are separate from private tickets. Booking requires no payment.
- Flight tracker combines observed virtual network data, filed plans, schedule and owner overrides; credits and logs are settled by trusted server logic, not the public page. Windows collector/Gate workflows have dedicated documentation and acceptance limits.
- Firebase request service and notification Worker are distinct deployment surfaces. Notifications are delivered through configured channels (Telegram, email and browser push); repository source alone does not establish provider delivery.
- Release automation: CI checks locked installation, generated assets, TS, formatting, regression tests and isolated rules; Cloudflare release smoke verifies public assets. The release version is not a proof of Worker source parity.

## Operational evidence

| Layer                    | Observation                                                                       | Boundary                                                                                                                                                                    |
| ------------------------ | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub Pages             | Public homepage and Flights, version 4.45.2, observed in browser on 30 December.  | Authenticated flows, offline install and all viewport/language combinations not re-accepted in that session.                                                                |
| Booking API              | Read-only GET /schedule returned HTTP 200 with flights and journeys arrays.       | No deployed commit/version identifier; backend parity cannot be proven from this response.                                                                                  |
| Firebase request service | Documented requestServiceHealth URL returned HTTP 404.                            | The endpoint may be stale or not deployed; does not establish failure of notifications or requests. Check actual deployment in owner console before changing configuration. |
| Notification Worker      | Owner stated notifications work; previous Telegram confirmation recorded in docs. | No fresh independent delivery test, provider settings, secrets, or deployed SHA inspected.                                                                                  |
| Local source             | Base npm ci and npm run check completed successfully.                             | Automated fixtures are not real-account production tests.                                                                                                                   |

## Remaining verification

The original 4.45.2 audit snapshot predates #489 and #500. Integrated code includes account-scoped repeat-ticket protection (#488), localized offers in three languages, no persistent local ownership index and a neutral action while ownership is unknown (tests/own-flights.cjs); #499 stabilizes desktop glass hover and restores the opaque blue paper-ticket action (tests/glass-hover.cjs). Authenticated live acceptance remains pending. #495: seat-map performance source fix is in main; authenticated browser timing remains open. Actual production Worker deployment versions require owner-console or signed deployment metadata. Hangar and Routes optimization is explicitly deferred. No live cloud configuration changes are authorized by this audit.

## Main workflows and trust boundaries

### Passenger and reservation

1. The public timetable or observed flight determines whether a reservation can be requested. The booking client reads /availability and the cabin version; unsupported aircraft or a closed registration do not produce a valid seat operation.
2. The browser selects a seat and retrieves a quote. Firebase sign-in provides the authenticated principal, not the passenger-supplied name. The API validates the selected flight, cabin family/version, route, seat availability and account/flight uniqueness.
3. The reservation operation is atomic and keyed for retry. A lost answer must be reconciled with the same operation, not a second reservation. The confirmed ticket belongs to the account; the public timetable does not contain private passenger contact data.
4. The Cabinet reads its account tickets, journey ledger, tier and notification preferences. Eligible completed journeys receive credit only once; cancellation and changed-flight states are represented on the ticket itself.

### Flight operations and administrator

- Planner: draft, scheduled and published flight states; only eligible published records enter the public timetable. The selected route/aircraft and time provide the link to the observed virtual network flight.
- Tracking: network observation and collector/manual inputs are distinguished. Flight identity, last observation, reconnect and completion are stored in the trusted tracking modules. Completed entries are reconciled into the log and ledger; uncertainty is not equivalent to completion.
- Gates, manifest and briefing: gate information and manual-flight data are distinct from the passenger's private ticket. The protected admin page uses server-enforced role checks for edits; UI visibility is not the authorization boundary.
- Fleet, staff, economy and checklist: separate server modules own these records; the virtual economy is simulated, not payment infrastructure. Staff permissions are checked in the API, not inferred from a visible menu.
- Requests and notifications are a separate subsystem: public users submit a request after sign-in, view its status and conversation, and can configure supported channels. The administrator reviews request state and replies. Notification success/failure and idempotent delivery are handled independently; do not treat notification configuration as a delivery receipt.

### Failure and recovery

- Public external data that is unavailable, stale or not filed is signalled in the UI rather than replaced by fabricated live data.
- Browser cache stores the public application shell; login/account ownership and reservation validity are determined by the trusted service. The offline shell cannot perform a new authoritative reservation.
- Worker, Firebase and static release recoveries are independent. Rollbacks require owner approval; after reverting code, rebuild generated assets and retest authenticated access, request handling, seat conflicts and ticket retrieval. Do not delete live records to make a source rollback appear successful.

### Verification references

| Workflow                           | Automated coverage in the base                                                                           | Real-world result not inferred                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Booking and recovery               | tests/booking.cjs, tests/booking-recovery.cjs, tests/prebooking.cjs, tests/booking-identity.cjs          | Actual new reservation, authenticated browser timing       |
| Cabin rendering                    | tests/cabin-layouts.cjs, tests/seat-map.cjs, tests/seat-map-performance.cjs                              | Device/GPU frame time                                      |
| Account, ticket, credit            | tests/cabinet.cjs, tests/cabinet-tickets.cjs, tests/ticket-state.cjs, tests/club-current-tier.cjs        | A particular user's account or ledger                      |
| Lifecycle, collector, schedule     | tests/flight-core.cjs, tests/flight-lifecycle.cjs, tests/flight-collector.cjs, tests/flight-schedule.cjs | Current simulator telemetry and gates                      |
| Admin and role boundaries          | tests/admin-logic.cjs, tests/admin-manifest.cjs, tests/admin-panel.cjs, tests/staff.cjs                  | Production admin identity and cloud IAM                    |
| PWA, navigation, language, visuals | tests/pwa.cjs, tests/routes.cjs, tests/glass.cjs, tests/touch-layout.cjs, tests/colour-tokens.cjs        | Browser/OS matrix and installed offline behavior           |
| Notification and request delivery  | tests/notification-channels.cjs, tests/browser-push.cjs, tests/telegram-notifier.cjs                     | Actual provider delivery, current credentials and settings |

The documented base is the fixed comparison point; a future release should update the baseline and add new requirement rows without changing the historical observed results.
