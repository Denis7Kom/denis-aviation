# Requirements Analysis Document

Reference: DA-RAD · Version: 0.1.0 · Date: 2026-12-19 · Status: Draft · Owner: Denis7Kom

Baseline: 3.11.1 (60456ea5). Target: planned upgrade. Revision 0.1.0 establishes the initial review draft.

## Status convention

I = implemented in repository, P = partially implemented, F = planned, U = proposed/unresolved. All entries remain unverified in this audit unless explicitly supported by a dated test record. Evidence identifies implementation, not deployment.

## Existing functional requirements

| ID            | Requirement                                                     | Status | Evidence                                                             |
| ------------- | --------------------------------------------------------------- | ------ | -------------------------------------------------------------------- |
| DA-FR-001     | Display portfolio, pilot statistics and hubs                    | I      | index.html                                                           |
| DA-FR-002     | Explore six aircraft with solid/wire rendering and articulation | I      | src/data/aircraft.js, aircraft-renderer.js, src/aircraft/geometry.js |
| DA-FR-003     | Filter airport network and visualize locations                  | I      | src/main.js                                                          |
| DA-FR-004     | Replay recorded/sample flight routes                            | I      | src/main.js, src/data/sample-flights.js                              |
| DA-FR-005     | Operate local flight challenge, radar and controls              | I      | src/main.js                                                          |
| DA-FR-006     | Display ATC information and callsign tools                      | I      | index.html, src/main.js                                              |
| DA-FR-007     | Browse gallery and aviation resources                           | I      | gallery-data.js, index.html                                          |
| DA-FR-008     | Authenticate request users through Google                       | I      | requests.js                                                          |
| DA-FR-009     | Submit flight/ATC requests with validated fields                | I      | requests.js, firestore.rules                                         |
| DA-FR-010     | Read own requests and cancel eligible requests                  | I      | firestore.rules                                                      |
| DA-FR-011     | Administer request statuses, search and pagination              | I      | requests.js, firestore.rules                                         |
| DA-FR-012     | Exchange participant messages with bounded history              | I      | requests.js, firestore.rules                                         |
| DA-FR-013     | Display request and message alerts                              | I      | requests.js                                                          |
| DA-FR-014     | Deliver background browser notifications                        | P      | sw.js, telegram-notifier/browser-push.js; issues #47–51              |
| DA-FR-NOT-001 | Deliver generic new-request Telegram alerts to administrator    | P      | telegram-notifier/worker.js; owner reports failure                   |
| DA-FR-015     | Provide optional trusted request and message creation service   | I      | functions/index.mjs; activation unverified                           |
| DA-FR-016     | Persist selected UI language and optional request draft         | I      | requests.js, src/main.js                                             |
| DA-FR-017     | Support installation and cached static shell                    | I      | manifest.webmanifest, sw.js                                          |

## Future functional requirements

| ID        | Requirement                                                                                                                             | Status |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| DA-FR-100 | Hybrid multipage site with shared navigation, Home, Flights, Fleet, Destinations, SkyClub, About, Resources, Contact, Account and Admin | F      |
| DA-FR-101 | Identify owner by VATSIM CID; display live/offline/stale and cumulative pilot hours                                                     | F      |
| DA-FR-102 | Show callsign, route, aircraft, available telemetry and labelled estimates                                                              | F      |
| DA-FR-103 | Track flight lifecycle, reconnect without duplication, distinguish completion from disconnect                                           | F      |
| DA-FR-104 | Compact COM1/COM2 strip with known frequency and optional controller identity                                                           | F      |
| DA-FR-105 | Detect or manually assign gates; preserve provenance and actual/planned distinction                                                     | F      |
| DA-FR-106 | Display phase-dependent airport METAR condition, temperature and precipitation                                                          | F      |
| DA-FR-107 | Provide aircraft-specific cabin configurations and available Economy, Comfort, Business, First classes                                  | F      |
| DA-FR-108 | Show window, aisle, standard, exit-row and extra-legroom attributes; wings without labels and labelled WC                               | F      |
| DA-FR-109 | Open booking before departure, close before takeoff; atomically reserve unique seat                                                     | F      |
| DA-FR-110 | Show fictional fare, window premium, higher exit-row premium, highest extra-legroom premium, full discount and zero total               | F      |
| DA-FR-111 | Collect minimum passenger details, generate booking reference and ticket, save to account                                               | F      |
| DA-FR-112 | Provide TaxiLux-inspired animated class/seat/details/confirmation flow                                                                  | F      |
| DA-FR-113 | Show passenger nickname, tier, completed journeys and personal statistics                                                               | F      |
| DA-FR-114 | Credit verified completed flight hours once; calculate SkyClub tier                                                                     | F      |
| DA-FR-115 | Show top three passengers by verified hours, nickname and tier                                                                          | F      |
| DA-FR-116 | Map airports visited together on completed booked flights                                                                               | F      |
| DA-FR-117 | Opt-in upcoming flight notifications and booked-passenger gate changes                                                                  | F      |
| DA-FR-118 | Administer manifests, bookings, occupancy, gate overrides and booking controls                                                          | F      |
| DA-FR-119 | Optional email/PDF ticket delivery, additional notification events, licensed aircraft photos                                            | U      |

## Phase rules

Departure gate: boarding through pushback. No gate during taxi-out/takeoff. Planned arrival gate from climb through taxi-in until actual arrival gate is reliably determined or explicitly confirmed. Unknown values hidden; offline live gate hidden. Departure METAR through takeoff; no weather during climb/cruise; arrival METAR from descent through parked arrival. Radio is compact, never infer speech from coverage.

## Loyalty

Explorer [0,1), Bronze [1,4), Silver [4,10), Gold [10,20), Platinum [20,40), Diamond [40,80), Elite [80,infinity) hours. Use unrounded verified duration. No credit for cancelled flights. Tier appears below nickname.

## Nonfunctional requirements

| ID         | Requirement                                                                             |
| ---------- | --------------------------------------------------------------------------------------- |
| DA-NFR-001 | Preserve RU/EN/IT parity and accessible keyboard/mobile operation                       |
| DA-NFR-002 | Respect reduced motion and lazy-load expensive assets                                   |
| DA-NFR-003 | Enforce authorization in trusted backend/rules, not UI                                  |
| DA-NFR-004 | Protect personal data, credentials and notification subscriptions                       |
| DA-NFR-005 | Use atomic reservations, idempotency, server timestamps and audit records               |
| DA-NFR-006 | Distinguish stale, missing and estimated external data                                  |
| DA-NFR-007 | Preserve existing routes, PWA scope, cache updates and functionality                    |
| DA-NFR-008 | No real payment; natural aviation terminology with concise footer and ticket disclaimer |
| DA-NFR-009 | Verify API terms, asset licensing and service quotas before adoption                    |
| DA-NFR-010 | Require traceable tests and owner-approved PRs                                          |

## Open decisions

CID, API availability, actual radio source, stand dataset, cabin layouts, fare multipliers, exact booking cutoff, notification channels, public leaderboard consent and tie-breaker, airport counting semantics, retention policy and backend selection. Do not invent values. Source: FUTURE_VATSIM_PASSENGER_EXPERIENCE.md; latest owner refinements supersede earlier conflicting proposals.
