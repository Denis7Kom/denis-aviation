# Requirements Analysis Document (RAD)

| Field     | Value                     |
| --------- | ------------------------- |
| Reference | DA-RAD                    |
| Version   | 0.2.46                    |
| 0.2.38    | 2026-12-21                | Ticket as a boarding pass in the style of the owner's GitHub card and a PDF file: DA-SC-33, DA-UC-34, DA-FR-146, DA-FR-119, DA-FR-143 (#202) |
| Date      | 2026-12-20                |
| Owner     | Denis7Kom                 |
| Baseline  | 3.11.1 / 60456ea5         |
| Status    | Draft; specification only |

## Revision history

| Revision | Date       | Change                                                                                                                                                                                                                                                         |
| -------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1.0    | 2026-12-19 | Existing feature inventory and future scope                                                                                                                                                                                                                    |
| 0.2.46   | 2026-12-22 | Tickets from the filed plan, valid after the owner connects; flight block without a title; ticket section renamed; podium of passengers: DA-SC-39, DA-UC-22, 33, 39, DA-FR-124, 143, 145, 148, 153, 156, 157 (#224)                                            |
| 0.2.45   | 2026-12-22 | Ranking by hours again; hours credited right after the landing without opening «Кабинет»: DA-SC-38, DA-UC-33, DA-FR-115, DA-FR-155 (#221)                                                                                                                      |
| 0.2.44   | 2026-12-22 | Flight status, booking and top passengers as one block on the home page, booking only with a flight; ticket lookup, ticket list and data removal in «Кабинет»; ranking by tier: DA-SC-37, DA-UC-39, DA-FR-153, DA-FR-154, DA-FR-115, 124, 128, 142, 143 (#218) |
| 0.2.43   | 2026-12-22 | The live flight block shows the nearest planned flight from the VATSIM pre-filed plan when the owner is not connected: DA-SC-36, DA-UC-38, DA-FR-152, DA-UC-20                                                                                                 |
| 0.2.42   | 2026-12-22 | Consent sentence only before sign-in; «Кабинет» cards with one rhythm, equal fields and one empty state; anonymous letter statistics in the policy: DA-FR-133, DA-FR-134 (#212)                                                                                |
| 0.2.41   | 2026-12-22 | Service letter after 60 idle days keeps the email provider's key and account active: DA-SC-35, DA-UC-37, DA-FR-151 (#209)                                                                                                                                      |
| 0.2.40   | 2026-12-21 | Push, email and Telegram switches for every notice, ticket by email, registration-open notice, removal of channels with the account data, policy 2.0: DA-SC-34, DA-UC-35, DA-UC-36, DA-FR-147–150, DA-FR-117, DA-FR-119, DA-FR-138 (#206)                      |
| 0.2.39   | 2026-12-21 | Privacy policy only on its own page, opened from links: DA-FR-134, DA-FR-139 (#204)                                                                                                                                                                            |
| 0.2.37   | 2026-12-21 | Room between neighbouring buttons and switches on «Полёты», booking settings read from the site root on the home page: DA-SC-28, DA-FR-141, DA-FR-124 (#200)                                                                                                   |
| 0.2.36   | 2026-12-21 | Live card for airports outside the pilot's log, ticket as PDF through the browser: DA-SC-30, DA-FR-119, DA-FR-143 (#198)                                                                                                                                       |
| 0.2.35   | 2026-12-21 | Newest requests checked in every notifier run, push kept for a day: DA-SC-15, DA-FR-125 (#194)                                                                                                                                                                 |
| 0.2.34   | 2026-12-21 | Flight phases, booking and SkyClub hours from the VATSIM feed without the program on the owner's computer: DA-SC-32, DA-UC-33, DA-FR-145 (#188)                                                                                                                |
| 0.2.0    | 2026-12-20 | System models, detailed use cases, requirements priorities and visual references                                                                                                                                                                               |
| 0.2.1    | 2026-12-21 | Planned, estimated and actual arrival times: DA-SC-09, DA-UC-17, DA-FR-120 (#88)                                                                                                                                                                               |
| 0.2.4    | 2026-12-21 | Public top passengers: consent, tie rule, DA-SC-07, DA-UC-10, DA-FR-115 (#73)                                                                                                                                                                                  |
| 0.2.5    | 2026-12-21 | Live flight card shows a route summary; pilot hours move to the experience block: DA-SC-12, DA-UC-20, DA-FR-123 (#114)                                                                                                                                         |
| 0.2.6    | 2026-12-21 | Cabin plans for the Boeing 747 and Airbus A380: DA-SC-13, DA-UC-21 (#116)                                                                                                                                                                                      |
| 0.2.7    | 2026-12-21 | Booking block under the live flight on the home page: DA-SC-14, DA-UC-22, DA-FR-124 (#118)                                                                                                                                                                     |
| 0.2.8    | 2026-12-21 | Background push delivery isolation and retry: DA-SC-15, DA-UC-16 alternative flow, DA-FR-125 (#47–49, PR #52)                                                                                                                                                  |
| 0.2.9    | 2026-12-21 | One Worker deployment for the site and the notifier: DA-FR-126 (#125)                                                                                                                                                                                          |
| 0.2.10   | 2026-12-21 | Five-section navigation with a personal menu, reordered home page, Simulation, administrator panel: DA-SC-16–20, DA-UC-23–27, DA-FR-127–131 (#128)                                                                                                             |
| 0.2.11   | 2026-12-21 | Telegram alert shows the request details: DA-SC-21, DA-UC-16 alternative flow, DA-FR-132 (#130)                                                                                                                                                                |
| 0.2.12   | 2026-12-21 | Navigation as implemented: groups over the existing pages, language and animation in «Кабинет» (#132)                                                                                                                                                          |
| 0.2.33   | 2026-12-21 | Requests page with the site header, menu, footer and button system, new texts: DA-SC-31, DA-UC-32 alternative flow, DA-FR-144 (#187)                                                                                                                           |
| 0.2.32   | 2026-12-21 | Live flight card and seat reservation in one style: progress by the aircraft position, tiles of readings, idle state, boarding pass: DA-SC-30, DA-FR-143, DA-UC-20, DA-UC-24 (#186)                                                                            |
| 0.2.31   | 2026-12-21 | After sign-in the SkyClub podium marks the passenger's current tier (aria-current); DA-FR-142 addition (#183)                                                                                                                                                  |
| 0.2.30   | 2026-12-21 | Menu item «Билеты» instead of SkyClub; the club with a podium of tiers and a description moves to the top of «Кабинет», a club teaser on the home page; old `skyclub/` and `booking/` redirect: DA-SC-29, DA-UC-32 alternative flow, DA-FR-142 (#179)          |
| 0.2.29   | 2026-12-21 | One button system (primary, secondary, danger, disabled; 48 px, radius 12 px) across the site, the ticket lookup, data removal, «Кабинет» and the administrator panel: DA-SC-28, DA-UC-32 alternative flow, DA-FR-141 (#177)                                   |
| 0.2.28   | 2026-12-21 | Game on narrow screens: the Game card comes before the playing field; DA-FR-129 (#173)                                                                                                                                                                         |
| 0.2.27   | 2026-12-21 | Administrator panel as one page of cards in the order of mockup I; DA-FR-130, DA-UC-27 (#171)                                                                                                                                                                  |
| 0.2.26   | 2026-12-21 | SkyClub as one long page: booking first, then the club; `booking/` redirects; DA-FR-139, DA-SC-26 (#169)                                                                                                                                                       |
| 0.2.25   | 2026-12-21 | Game part of Flights laid out as in mockup O: playing field left, Game, Record and Controls cards right; DA-FR-129, DA-SC-18 (#167)                                                                                                                            |
| 0.2.24   | 2026-12-21 | Home page after the top three as in mockup H: section tiles, gallery strip, joint flight, pilot card: DA-SC-27, DA-UC-24 alternative flow, DA-FR-140 (#165)                                                                                                    |
| 0.2.23   | 2026-12-21 | Sections as long pages without the second row of tabs; Game first on Flights: DA-SC-26, DA-UC-32, DA-FR-139 (#162)                                                                                                                                             |
| 0.2.22   | 2026-12-21 | Cabinet menu shows initials, name, active-request counter and sign-out; guest sign-in link (#158)                                                                                                                                                              |
| 0.2.21   | 2026-12-21 | Gate-change notices for booked passengers by push and Telegram as implemented (#153)                                                                                                                                                                           |
| 0.2.20   | 2026-12-21 | Consent version stored at first sign-in; Telegram link and request notices for passengers as implemented (#153)                                                                                                                                                |
| 0.2.19   | 2026-12-21 | Passenger notifications by push and Telegram, one consent at account creation, privacy and notification policy: DA-SC-22–25, DA-UC-28–31, DA-FR-133–138 (#153)                                                                                                 |
| 0.2.18   | 2026-12-21 | Navigation as in the approved mockup E: four section links, «Кабинет» menu with overview, requests, tickets, profile, language and animation, second row of section tabs, bottom bar on phones (#149)                                                          |
| 0.2.17   | 2026-12-21 | Administrator panel, part 3: manual flight data (expected arrival, status, note, next flight) with audit log and the «entered manually» label (#143)                                                                                                           |
| 0.2.16   | 2026-12-21 | Administrator panel, part 2: club list, hide and show in the public top three with an audit log (#141)                                                                                                                                                         |
| 0.2.15   | 2026-12-21 | Administrator panel, part 1: page admin/ with the read-only manifest of the current flight, owner-only GET /admin/manifest (#139)                                                                                                                              |
| 0.2.14   | 2026-12-21 | Simulation as implemented: section #simulation in Flights (old #atc kept), mini radar on the home page (#137)                                                                                                                                                  |
| 0.2.13   | 2026-12-21 | Home page as implemented: live block layout, prominent ticket block, top three as its own block; no connection time (#134)                                                                                                                                     |
| 0.2.3    | 2026-12-21 | Recover own confirmed ticket from the booking flow: DA-SC-11, DA-UC-19, DA-FR-122 (#86)                                                                                                                                                                        |
| 0.2.2    | 2026-12-21 | Fare includes filed duration; booking closed without a valid plan: DA-SC-10, DA-UC-18, DA-FR-121 (#89)                                                                                                                                                         |

## 1. Introduction

### 1.1 Objective and boundaries

This document specifies the existing Denis Aviation personal portfolio and simulator request service (AS-IS) and the incremental flight/passenger upgrade (TO-BE). It defines externally observable behavior rather than committing to a backend implementation. The system includes public site pages, authenticated request and passenger account surfaces, administration and trusted data processing. External identity, telemetry, weather, hosting and notification services are outside the system boundary. Real flights, payment, airline affiliation and operational aviation guidance are excluded.

### 1.2 Goals and success criteria

Preserve the current product; introduce navigable pages, reliable live information and a free passenger journey; enforce ownership and atomic reservations; award loyalty only for verified flights; provide a usable experience in three languages. Acceptance is measured through the named test cases, not a screenshot or code existence. See [SOW](SOW.md) and [traceability](ROADMAP_TRACEABILITY.md).

### 1.3 Actors

| Actor                 | Goal / access boundary                                                       |
| --------------------- | ---------------------------------------------------------------------------- |
| Visitor               | View public aviation content, live flight and permitted public ranking       |
| Requester             | Authenticate, submit and manage own requests, exchange private messages      |
| Passenger             | Reserve eligible seat, read own tickets/history and notification preferences |
| Administrator         | Manage requests and authorized flight/booking data; review completion        |
| Identity provider     | Supply verified identity according to configured integration                 |
| Flight/weather source | Supply observations, not booking authority                                   |
| Notification provider | Deliver approved events to allowed destinations                              |

### 1.4 References and reading guide

[Engineering baseline](ENGINEERING_BASELINE.md) records source evidence; [owner refinements](FUTURE_VATSIM_PASSENGER_EXPERIENCE.md) resolve conflicting earlier proposals; [SDD](SDD.md) explains design; [test case specification](TEST_STRATEGY.md) defines verification. Subsequent sections model current and proposed systems, requirements, scenarios, object and dynamic behavior, interfaces and glossary.

## 2. Current system

The current entry is a single main portfolio page plus a request page, supported by generated JavaScript, separate rendering code and Firebase. The following activity diagram describes currently implemented behavior, not a verified production run.

**DA-AD-01 — existing request activity**

```mermaid
flowchart TD
  A["Visitor"] --> B["Public portfolio"]
  B --> C["Request page"]
  C --> D{"Signed in?"}
  D -->|No| E["Google authentication"]
  E --> F["Enter request"]
  D -->|Yes| F
  F --> G{"Validation and authorization"}
  G -->|Rejected| F
  G -->|Accepted| H["Request stored"]
  H --> I["Admin review"]
  I --> J["Status or reply"]
  J --> K["Own request and chat"]
  K --> L{"Cancel eligible?"}
  L -->|Yes| M["Cancellation"]
  L -->|No| N["View current state"]
```

Limitations of the system before 4.0: page structure concentrated unrelated tools, Telegram delivery was broken and background push had open defects.

## 3. Proposed system

**DA-AD-02 — passenger activity**

```mermaid
flowchart TD
 A["Browse flight"] --> B{"Booking eligible?"}
 B -->|No| C["Read-only flight"]
 B -->|Yes| D["Sign in and choose cabin"]
 D --> E["Select seat and details"]
 E --> F["Review zero-total fare"]
 F --> G{"Trusted reservation"}
 G -->|Seat unavailable| E
 G -->|Uncertain result| H["Retry same operation"]
 H --> G
 G -->|Confirmed| I["Ticket and account"]
 I --> J{"Verified completion?"}
 J -->|Yes| K["History and loyalty"]
 J -->|No| L["Pending or cancelled journey"]
```

### 3.1 Functional requirements

Priorities and relative difficulty (Medium/High) are proposed planning classifications, not estimates or additional authorization. Existing identifiers remain stable.

## Status convention

I = implemented in repository, P = partially implemented, F = planned, U = proposed/unresolved. All entries remain unverified in this audit unless explicitly supported by a dated test record. Evidence identifies implementation, not deployment.

## Existing functional requirements

| ID            | Requirement                                                     | Status | Evidence                                                             | Priority | Difficulty |
| ------------- | --------------------------------------------------------------- | ------ | -------------------------------------------------------------------- | -------- | ---------- |
| DA-FR-001     | Display portfolio, pilot statistics and hubs                    | I      | index.html                                                           | Must     | Medium     |
| DA-FR-002     | Explore six aircraft with solid/wire rendering and articulation | I      | src/data/aircraft.js, aircraft-renderer.js, src/aircraft/geometry.js | Must     | High       |
| DA-FR-003     | Filter airport network and visualize locations                  | I      | src/main.js                                                          | Must     | Medium     |
| DA-FR-004     | Replay recorded/sample flight routes                            | I      | src/main.js, src/data/sample-flights.js                              | Must     | Medium     |
| DA-FR-005     | Operate local flight challenge, radar and controls              | I      | src/main.js                                                          | Must     | High       |
| DA-FR-006     | Display ATC information and callsign tools                      | I      | index.html, src/main.js                                              | Must     | Medium     |
| DA-FR-007     | Browse gallery and aviation resources                           | I      | gallery-data.js, index.html                                          | Must     | Medium     |
| DA-FR-008     | Authenticate request users through Google                       | I      | requests.js                                                          | Must     | Medium     |
| DA-FR-009     | Submit flight/ATC requests with validated fields                | I      | requests.js, firestore.rules                                         | Must     | High       |
| DA-FR-010     | Read own requests and cancel eligible requests                  | I      | firestore.rules                                                      | Must     | Medium     |
| DA-FR-011     | Administer request statuses, search and pagination              | I      | requests.js, firestore.rules                                         | Must     | High       |
| DA-FR-012     | Exchange participant messages with bounded history              | I      | requests.js, firestore.rules                                         | Must     | High       |
| DA-FR-013     | Display request and message alerts                              | I      | requests.js                                                          | Must     | Medium     |
| DA-FR-014     | Deliver background browser notifications                        | P      | sw.js, telegram-notifier/browser-push.js; issues #47–51              | Must     | High       |
| DA-FR-NOT-001 | Deliver generic new-request Telegram alerts to administrator    | P      | telegram-notifier/worker.js; owner reports failure                   | Must     | High       |
| DA-FR-015     | Provide optional trusted request and message creation service   | I      | functions/index.mjs; activation unverified                           | Must     | High       |
| DA-FR-016     | Persist selected UI language and optional request draft         | I      | requests.js, src/main.js                                             | Must     | Medium     |
| DA-FR-017     | Support installation and cached static shell                    | I      | manifest.webmanifest, sw.js                                          | Must     | Medium     |

## Future functional requirements

| ID        | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Status | Priority | Difficulty |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | -------- | ---------- |
| DA-FR-100 | Hybrid multipage site with shared navigation, Home, Flights, Fleet, Destinations, SkyClub, About, Resources, Contact, Account and Admin                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | F      | Must     | High       |
| DA-FR-101 | Identify owner by VATSIM CID; display live/offline/stale and cumulative pilot hours                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | F      | Must     | High       |
| DA-FR-102 | Show callsign, route, aircraft, available telemetry and labelled estimates                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | F      | Should   | Medium     |
| DA-FR-103 | Track flight lifecycle, reconnect without duplication, distinguish completion from disconnect                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | F      | Must     | High       |
| DA-FR-104 | Compact COM1/COM2 strip with known frequency and optional controller identity                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | F      | Should   | High       |
| DA-FR-105 | Detect or manually assign gates; preserve provenance and actual/planned distinction                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | F      | Must     | High       |
| DA-FR-106 | Display phase-dependent airport METAR condition, temperature and precipitation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | F      | Should   | High       |
| DA-FR-107 | Automatically select one of ten standardized cabin family templates by reported aircraft type; show supported Economy, Comfort, Business, First classes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | F      | Must     | High       |
| DA-FR-108 | Show numbered seats, cabin boundaries, aisle, window/aisle/standard/exit-row/extra-legroom attributes, unlabelled wings and labelled WC                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | F      | Must     | Medium     |
| DA-FR-109 | Permit eligible booking through pushback, close automatically at start of taxi-out; atomically reserve a unique flight/seat and at most one booking per account/flight                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | F      | Must     | High       |
| DA-FR-110 | Calculate fictional fare from distance and filed duration, highest applicable seat premium only, full discount and zero total                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | F      | Must     | Medium     |
| DA-FR-111 | Require full name or nickname, class and seat; email optional; generate and save private ticket/reference                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | F      | Must     | High       |
| DA-FR-112 | Provide TaxiLux-inspired animated class/seat/details/confirmation flow                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | F      | Should   | High       |
| DA-FR-113 | Show passenger nickname, tier, completed journeys and personal statistics                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | F      | Should   | Medium     |
| DA-FR-114 | Credit verified completed flight hours once; calculate SkyClub tier                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | F      | Should   | High       |
| DA-FR-115 | Show top three passengers ordered by verified hours and, with equal hours, by who reached them first (owner, 2026-12-22, #221), with nickname, tier and hours; places not taken yet are shown as free; consent by accepting the policy at sign-in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | F      | Should   | Medium     |
| DA-FR-116 | Map airports visited together on completed booked flights                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | F      | Should   | Medium     |
| DA-FR-117 | Opt-in upcoming flight notifications and booked-passenger gate changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | F      | Should   | High       |
| DA-FR-118 | Administer manifests, bookings, occupancy and gate overrides; no manual booking open/close control                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | F      | Must     | High       |
| DA-FR-119 | Ticket as a PDF file saved from the site (#202, DA-FR-146). The ticket also arrives by email when the passenger switched email on (DA-FR-149). Optional and not planned: licensed aircraft photos                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | U      | Optional | Medium     |
| DA-FR-120 | Show planned, estimated and actual arrival time separately, with delay against the first plan; no invented timestamps                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | F      | Should   | Medium     |
| DA-FR-121 | Quote and reserve only with a valid filed plan read by the trusted service from VATSIM; otherwise show "No data" and "Registration for this flight is closed" and sell no ticket                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | F      | Must     | High       |
| DA-FR-122 | Let a signed-in passenger list and open their own confirmed tickets in the booking flow, also after a reload, without creating a second reservation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | F      | Should   | Medium     |
| DA-FR-123 | Present the live flight as a route summary (departure left, arrival right, status between), with callsign and online state first; secondary telemetry in a collapsed detail; show recorded pilot hours as whole hours in the experience block, not in the live card                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | F      | Should   | Medium     |
| DA-FR-124 | Show the same reservation block under the live flight on the home page for the current flight, only while a flight is live or planned (DA-FR-153); with no valid filed plan or closed registration it shows the closed message instead of a form                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | F      | Should   | Medium     |
| DA-FR-125 | A failed push delivery to one device must not block deliveries to other devices: transient failures stay queued behind untried items and are retried at the next run; invalid device tokens (HTTP 400/404 or UNREGISTERED) are removed; authorization or quota errors (401/403/429) stop the run visibly. A missing Telegram configuration must not stop Web Push. Every run checks the eight newest requests and four others in turn, so a reply or a status change in a recent request is sent at the next run (5 minutes). A message waits 24 hours for a device that is off, a gate change 1 hour; a repeated alert on the same request sounds again                                                                                                                                                                                                                                                                                                                                 | F      | Must     | High       |
| DA-FR-126 | The site and the notifier are one Worker deployment: a site deployment from `main` must keep the scheduled handler, the push endpoints, the cron, the D1 binding and the VAPID variable declared in the root Worker configuration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | F      | Must     | High       |
| DA-FR-127 | Show four section links (Home, Flights, SkyClub, About the pilot) centred in the header and a «Кабинет» menu with the account overview, requests with the latest status, tickets, profile and settings, language and animation. There is no second row of tabs: each section is one long page (DA-FR-139). On phones the links become a bottom bar. The account page asks guests to sign in. Every previous address keeps working and lands on its section                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | F      | Must     | High       |
| DA-FR-128 | Order the home page: current hero and signature bar, experience figures, one block with the flight status, the reservation of the same flight and the top three passengers (DA-FR-153), then the remaining sections. The live-flight block shows departure and arrival airports centred with gate, departure time and the estimated arrival, the phase above the progress line and speed and altitude below it, and the filed duration with the estimated arrival from VATSIM data (never the connection time). No "watch the flight" control                                                                                                                                                                                                                                                                                                                                                                                                                                            | F      | Must     | High       |
| DA-FR-129 | Provide the game «Игра» (the existing flight-safety challenge and simulated radar, formerly «Симуляция») as the first part of the Flights page, laid out as in mockup O: the playing field (instruments, radar, controls) on the left and three cards on the right: Game (description, status, start and pause), Record (best result on this device) and Controls (keys). On narrow screens the Game card comes first, then the playing field, Record and Controls. The IFATC information follows below the game. The home page shows a game tile with a radar and «Играть». The game works without sign-in and keeps its behaviour and scores                                                                                                                                                                                                                                                                                                                                           | F      | Must     | High       |
| DA-FR-130 | Provide an administrator panel for authorised administrators only, on one page of cards in the order of mockup I (no tabs to switch): requests (accept, decline, reply), flight data (manual entry of gate departure and arrival, estimated arrival, status, note and next flight; empty fields fall back to VATSIM; manual values are labelled and logged), tickets and manifest (read-only eligibility), top three (hide a passenger from the public list), passengers and club                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | F      | Must     | High       |
| DA-FR-131 | Manual flight data entered by an administrator is stored with author and time, shown to visitors labelled as entered manually, and never overrides the actual or telemetry values the service already owns (phase, speed, altitude, flight time)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | F      | Must     | High       |
| DA-FR-132 | The administrator alert in Telegram shows the request itself: type, network, date, time and time zone, callsign, route, contact, notes (shortened), requester email and status. The message goes only to the configured administrator chat; the cursor logic and retry rules do not change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | F      | Must     | High       |
| DA-FR-133 | Under every Google sign-in button (booking, account, requests), only while nobody is signed in, show one sentence: creating the account means accepting the Privacy and notification policy, with a link. The account stores the accepted policy version and time; a newer version asks for acceptance again                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | F      | Must     | High       |
| DA-FR-134 | Publish the policy only as its own page `privacy/`, opened from links under the sign-in buttons and in «Профиль и уведомления» and absent from the menu and other pages, and as `docs/PRIVACY_POLICY.md` with the same text: what is stored, why, who processes it, how long, how to unsubscribe, correct, export or delete, and who to contact                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | F      | Must     | High       |
| DA-FR-135 | A passenger can connect one Telegram chat to the account with a single-use code link and disconnect it; a chat belongs to one account                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | F      | Must     | High       |
| DA-FR-136 | The owner of a request gets one push and one Telegram message when the status changes or somebody else replies; the text holds the status, the reply (shortened) and a link; no contact or email is sent to Telegram                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | F      | Must     | High       |
| DA-FR-137 | Passengers with a confirmed ticket on the flight get one push and one Telegram message when its departure or arrival gate changes, showing the new and old gate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | F      | Must     | High       |
| DA-FR-138 | Notifications are sent only to connected channels of consenting accounts, once per event and channel, with retry without duplicates; the passenger can disable each channel; the policy version is stored with the consent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | F      | Must     | High       |
| DA-FR-139 | Each section is one long page read by scrolling, with no tabs to switch: Flights holds Game (the former Simulation, first), log with route replay, hangar, destinations and gallery; SkyClub holds the booking of the current flight with the top three, then the club and its tiers; About the pilot holds the pilot, resources and contacts; «Кабинет» holds the overview, requests, tickets and profile. Old addresses `booking/`, `fleet/`, `destinations/`, `gallery/`, `resources/`, `contact/`, `privacy/` open the long page at their part; old fragments keep working                                                                                                                                                                                                                                                                                                                                                                                                           | F      | Must     | High       |
| DA-FR-140 | After the top three the home page shows, as in mockup H: tiles for the log (the three latest flights with aircraft and time), the hangar (aircraft count and types), destinations (a small airport map) and the game (radar and «Играть»); a strip of six gallery photos with «Все фото»; a «Совместный полёт или диспетчер» block with «Подать заявку»; a pilot card with links to About the pilot and Contacts. Every tile links to its part of the long page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | F      | Should   | Medium     |
| DA-FR-141 | Every button and button-like link uses one system approved by Den (mockup SkyClub, 21.12.2026): primary (light-blue fill, one per block), secondary (outline), danger (red outline, for irreversible deletion) and disabled; height 48 px, radius 12 px, gaps of 8, 12 and 24 px; the ticket lookup is a single row with label, field and button; data removal is a separate danger block with a checkbox and a danger button; the same buttons are used in «Кабинет» and the administrator panel. Neighbouring buttons, tabs and switches stand at least 8 px apart and are at least 44 px high (#200)                                                                                                                                                                                                                                                                                                                                                                                  | F      | Should   | Medium     |
| DA-FR-142 | The header has Home, Flights, «Билеты», About and the Cabinet menu; «Билеты» holds the booking and the top three with a link to «Мои билеты» (ticket lookup and data removal: DA-FR-154); the SkyClub block (what the club is, seven tiers Explorer 0 h, Bronze 1, Silver 4, Gold 10, Platinum 20, Diamond 40, Elite 80 shown as a podium, buttons «Забронировать билет» and «Мой прогресс»; after sign-in the passenger's current tier is marked on the podium) is the first part of «Кабинет»; the home page shows a short SkyClub tile linking to it; resources stay in About; `skyclub/` opens the cabinet at the club, `booking/` opens «Билеты»                                                                                                                                                                                                                                                                                                                                    | F      | Should   | Medium     |
| DA-FR-143 | The live flight card shows the callsign and network state in its header, both airports with their cities, gates and times, the phase above the line and the distance left below it; the aircraft on the line stands at the share of the route flown, computed from its position (by phase on the ground or without airport coordinates); altitude, ground speed, heading and aircraft are equal tiles; the plan, the route and the cabin are collapsed. For an airport outside the pilot's log the page loads the full coordinate list once. The card has no visible title: the callsign stands in its place; it shows no date of the network update. For a planned flight it says «Рейс подан в сеть VATSIM. Ожидаем прибытия борта. Гейт закрыт.» When the pilot is offline the card says that all aircraft are in the hangar and offers a joint flight and the log. The reservation uses the same surfaces: steps, seat map with a key, a boarding pass with a seat stub, ticket list | F      | Must     | High       |
| DA-FR-144 | The requests page uses the header, menu, language switch, footer and buttons of the site; the title, a short explanation and the account bar stand in one row; the form comes first, the request list next to it after sign-in; texts address the visitor politely and say what happens next                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | F      | Must     | Medium     |
| DA-FR-145 | While the collector on the owner's computer is silent for 2 minutes, the booking service follows the owner's flight once a minute from the public VATSIM feed and keeps the same flight record. At the departure airport: standing is «gate», 2–5 kt is «pushback», faster is «taxi out»; boarding closes at taxi-out. In the air the phase follows vertical speed and the distance to the arrival. Within 4 nm of the arrival at 45 kt or less it is «taxi in»; 5 minutes standing, or going offline while standing, completes the flight with block-on at the moment the aircraft stopped. Hours are credited when both the first movement and the stop were observed. A reconnection within 10 minutes with the same callsign and route continues the flight; a longer silence makes it uncertain. A published phase is valid for 150 seconds                                                                                                                                         | F      | Must     | High       |
| DA-FR-146 | A confirmed ticket is drawn as a boarding pass in the style of the owner's GitHub card: route with cities, flight, passenger, class, seat, departure gate, date, aircraft, planned duration, ticket number as text and as a Code 128 barcode. Stamps say only what is known: «confirmed» for every ticket, «arrived» after the flight is credited. It opens right after booking, from the ticket list and in «Кабинет». «Скачать билет» saves a one-page A4 PDF made in the browser; nothing is sent anywhere. An unknown gate is a dash                                                                                                                                                                                                                                                                                                                                                                                                                                                 | U      | Must     | High       |
| DA-FR-147 | «Профиль и уведомления» has three switches: push on this device, email, Telegram. Every notice (request status and reply, ticket, gate change, registration open) goes to each channel that is on. Email goes only to the verified address of the signed-in Google account, in the language of the page at the moment of switching on; until the owner adds the provider's key the switch says that email is being set up                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | U      | Must     | High       |
| DA-FR-148 | When registration for a flight opens (with the filed plan, DA-FR-156), everybody with a channel on gets one notice with the flight, route and gate and a link to «Билеты»; a corrected plan of the same flight on the same day gives no second notice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | U      | Must     | High       |
| DA-FR-149 | After booking the passenger gets the ticket once in every channel that is on, within about 5 minutes: the letter shows the boarding pass and a link to open and download it; push and Telegram show the flight and the seat without the passenger's name                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | U      | Must     | High       |
| DA-FR-150 | Removing the reservation data also removes the account's address, Telegram chat, push devices and waiting notices from the notification service                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | U      | Must     | High       |
| DA-FR-151 | When no letter was sent for 60 days (and once right after the provider's key is added), the service sends one service letter to the owner's own sender address, so that Brevo does not switch off the key (90 days without a successful call) or delete the free account (4 months without activity)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | U      | Must     | High       |
| DA-FR-152 | When the owner is not connected but has a pre-filed VATSIM plan whose departure is between 2 hours ago and 24 hours ahead, the live block shows «Рейс запланирован» with the callsign, the departure and arrival airports, the planned departure time in UTC with the time left, and the planned arrival; a flight that is connected always wins; telemetry is not shown                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| DA-FR-153 | The home page shows the flight status, the reservation and the top three passengers as one block in this order. The reservation part exists only while a flight is live or planned; for a planned flight the seats are open (DA-FR-156); while the feed is stale the last known state stays                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | F      | Must     | High       |
| DA-FR-154 | «Кабинет» holds the ticket list, the ticket by its reference and the permanent removal of tickets and reservation contacts (in «Профиль»); the home page and «Билеты» hold none of them, only a link to «Мои билеты» and, after a repeated booking attempt, the ticket of the current flight                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | F      | Should   | Medium     |
| DA-FR-155 | When the booking service completes a flight, it credits every eligible ticket of that flight within the next minutes and refreshes the ranking, without waiting for the passenger to open «Кабинет»; a failed credit is repeated and never counted twice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | F      | Must     | High       |
| DA-FR-156 | While the owner is offline and exactly one valid plan of his is filed on VATSIM, the booking service announces a planned flight within a minute and registration is open; the service checks the filed plan again for every reservation, and a withdrawn plan closes registration. When the owner connects with the same callsign, route and aircraft no later than 6 hours after the planned departure, the flight and its tickets go on under the same record; another time keeps the flight, another route or aircraft is another flight. A plan of a flight already flown is not announced again                                                                                                                                                                                                                                                                                                                                                                                     | F      | Must     | High       |
| DA-FR-157 | The top three passengers stand on a podium: gold in the centre, silver on the left, bronze on the right, each with pilot wings, nickname, tier and hours; a free step says «Место свободно»; one sentence explains it: «Чем больше часов в небе с Денисом, тем выше ступень.»                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | F      | Should   | Medium     |

### 3.2 Nonfunctional requirements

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

| Quality category  | Measurable acceptance / unresolved threshold                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Usability         | A11Y-01–10, all required tasks operable by keyboard, mobile and RU/EN/IT; approved browser matrix pending                                                            |
| Reliability       | One active seat reservation per flight/seat and per account/flight; duplicate operations and completion credits do not multiply effects; stale source state explicit |
| Performance       | Lazy-load maps and rendering; measure representative page and device baseline before approving numerical targets                                                     |
| Supportability    | Reproducible locked build, per-issue PR, stable identifiers and documented rollback                                                                                  |
| Implementation    | Project-base relative paths, static Pages and trusted authorization; no unapproved dependency or cloud cost                                                          |
| Packaging         | Manifest, service worker, update and offline shell regression; no unauthorized private cache                                                                         |
| Legal and privacy | No payment, concise simulation disclaimer, licensing and retention approval before data/provider adoption                                                            |

### 3.3 Phase visibility and loyalty business rules

| Phase                                  | Live gate                                                                                          | Airport weather | Booking                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------- | ----------------------------------------------------------- |
| Offline                                | Hidden                                                                                             | Hidden          | Not assumed eligible                                        |
| Boarding / departing                   | Known departure gate                                                                               | Departure METAR | Only when trusted eligibility permits                       |
| Pushback                               | Known departure gate                                                                               | Departure METAR | Eligible through pushback; no manual early closure          |
| Taxi-out / takeoff                     | Hidden                                                                                             | Departure METAR | Automatic close at start of taxi-out; never open at takeoff |
| Climb / cruise                         | Known planned arrival                                                                              | Hidden          | Closed                                                      |
| Descent / approach / landing / taxi-in | Known planned arrival until actual confirmed                                                       | Arrival METAR   | Closed                                                      |
| Parked arrival                         | Actual only if supported or explicitly confirmed; otherwise known planned remains labelled planned | Arrival METAR   | Closed                                                      |

Unknown gates and radios are hidden, never invented. Radio displays independently available COM1/COM2 and optional controller identity, not speech. Weather shows observation time, temperature, condition and precipitation; stale/unavailable status is explicit.

| Verified hours (lower inclusive) | SkyClub tier |
| -------------------------------- | ------------ |
| 0–<1                             | Explorer     |
| 1–<4                             | Bronze       |
| 4–<10                            | Silver       |
| 10–<20                           | Gold         |
| 20–<40                           | Platinum     |
| 40–<80                           | Diamond      |
| 80+                              | Elite        |

Use unrounded verified duration; exclude cancelled flights and reverse invalidated credits. Tier appears below nickname.

For Issue #71, verified duration is full block time: from the first observed pushback or movement from the departure stand through taxi-out, airborne flight and taxi-in, ending at verified parked arrival. A booking made during pushback remains eligible for the full duration. If the start, arrival or continuity evidence is missing, automatic credit waits for owner review. An owner correction records its reason and a new ledger revision. The private visited-airport map uses distinct departure and actual arrival airports from credited booked journeys; the same airport counts once. Country counts use the pinned OurAirports country snapshot where available.

### 3.4 Passenger booking business rules

Owner refinements of 2026-12-20 supersede conflicting earlier proposals. The eight shared cabin templates and deferred types are listed in [FLEET](FLEET.md). Map the reported aircraft type automatically to its family; do not assume a carrier-specific configuration or alter the displayed actual type. Distinguish classes using color and text; show only supported classes. Number seats and show aisles, class boundaries, WC and unlabeled wings. Galleys and lounges are deferred. Exact seat geometry and capacity remain pending.

| Pricing component                    | Approved decision                                                          |
| ------------------------------------ | -------------------------------------------------------------------------- |
| Base fare, distance                  | Great-circle distance between origin/destination airports in km × EUR 0.07 |
| Base fare, time (#89)                | Filed enroute time in whole minutes × EUR 0.50 (owner, 2026-12-21)         |
| Economy / Comfort / Business / First | 1.00 / 1.50 / 3.00 / 6.00                                                  |
| Standard and aisle                   | 1.00                                                                       |
| Window                               | 1.05                                                                       |
| Exit row                             | 1.10                                                                       |
| Extra legroom                        | 1.20                                                                       |
| Multiple seat attributes             | Apply only the highest applicable seat factor; no stacking                 |
| Additional premiums                  | None at launch                                                             |
| Discount and payable total           | 100%, Compliments of Denis; EUR 0; no payment fields                       |

Approved formula (Issue #89, owner, 2026-12-21): fictional fare = (great-circle distance (km) × 0.07 + filed enroute minutes × 0.50) × class factor × highest applicable seat factor, rounded once to whole cents. For example, 1,000 km and 120 filed minutes in Business with a window/extra-legroom seat costs (70 + 60) × 3 × 1.2 = EUR 468 before the complete discount, EUR 0 payable. The filed duration is whole minutes from `enroute_time` (HHMM) of the flight plan of the owner's current VATSIM flight, read by the trusted booking service from the public VATSIM data feed (cached for at most 15 seconds); valid values are 1 to 1,440 minutes. The plan must match the current flight by callsign, departure and arrival. Without a valid plan the booking service shows "No data", sells no ticket and reports "Registration for this flight is closed". A later flight delay never changes the price or charges anything; a stored ticket keeps its fare snapshot. Distance is independent of rerouting; airport coordinate source, precision and rounding detail must be validated during implementation.

Booking remains eligible through pushback when other trusted conditions are met; no manual booking open/close override. Automatically close booking when taxi-out begins (immediately following pushback); never allow booking at or after takeoff. Enforce one active reservation per account/flight as well as seat exclusivity. Private ticket viewing is in initial scope; passenger-initiated changes of seat/class and cancellation are deferred. Aircraft change after reservations is a deferred decision: no approved cancellation, expiration or reassignment. Preserve the immutable booking snapshot; proposed protective hold on affected new reservations remains pending a substitution policy.

Passenger details: first and last name **or** nickname, optional email (account-derived where available, private), mandatory class and seat. Do not request real payment details, passport, birth date or postal address.

## 4. System models

### 4.1 Scenarios

Stories below are fictional test narratives; they do not contain real flight or passenger records.

| Scenario                                           | Participants / initial situation                                                                                                                                | Normal outcome                                                                                                                                                                                                                                                                                                                                         | Exception                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DA-SC-01 Explore aviation                          | Visitor opens a legacy portfolio link on mobile                                                                                                                 | Relevant page opens; fleet, statistics and resources remain available                                                                                                                                                                                                                                                                                  | Unsupported renderer provides usable fallback                                                                                                                                                                                                                                                                                    |
| DA-SC-02 Request and reply                         | Authenticated requester submits a valid ATC request                                                                                                             | Administrator reviews; requester reads reply and eligible cancellation                                                                                                                                                                                                                                                                                 | Invalid form or unauthorized identity rejected                                                                                                                                                                                                                                                                                   |
| DA-SC-03 Follow a flight                           | Visitor watches an example flight from boarding to arrival                                                                                                      | Gate, radio and weather follow phase and data availability                                                                                                                                                                                                                                                                                             | Feed stale or unavailable is not displayed as offline                                                                                                                                                                                                                                                                            |
| DA-SC-04 Reserve a seat                            | Passenger chooses available class and window seat                                                                                                               | Confirmed ticket with zero total saved in account                                                                                                                                                                                                                                                                                                      | Seat taken by another passenger; selection recovered                                                                                                                                                                                                                                                                             |
| DA-SC-05 Review a completed journey                | Passenger has a confirmed booking and reliable completion evidence                                                                                              | Journey, verified hours and airport history updated once                                                                                                                                                                                                                                                                                               | Disconnect without evidence leaves completion unresolved                                                                                                                                                                                                                                                                         |
| DA-SC-06 Change a gate                             | Admin assigns planned arrival stand during flight                                                                                                               | Label remains planned; opted-in booked passenger receives change event                                                                                                                                                                                                                                                                                 | Unauthorized edit rejected; duplicate event suppressed                                                                                                                                                                                                                                                                           |
| DA-SC-07 Manage public profile                     | Passenger Anna has accepted the policy by signing in, set the nickname "Aviator" and has 12.5 verified hours                                                    | The booking page lists her among the top three with nickname, tier (Gold) and hours; the order follows the hours, then who reached them first                                                                                                                                                                                                          | Equal hours: the earlier achiever ranks higher; free places are shown as free; no nickname or no credited journey: not listed; a reversed journey changes her place; deleted data removes her                                                                                                                                    |
| DA-SC-08 Recover notification delivery             | Admin creates approved isolated test request                                                                                                                    | Telegram alert delivered or exact blocker documented                                                                                                                                                                                                                                                                                                   | Missing configuration, provider error or device limitations recorded separately                                                                                                                                                                                                                                                  |
| DA-SC-09 Compare arrival times                     | Visitor watches flight TEST72 filed for departure 2330Z with enroute time 0450                                                                                  | Planned arrival, in-flight estimate, delay against the first plan and, after parking, actual arrival are shown separately and labelled                                                                                                                                                                                                                 | Missing or invalid plan fields hide the planned time; revised plan keeps the first plan as the delay baseline; lost telemetry hides the estimate                                                                                                                                                                                 |
| DA-SC-10 Book with a filed plan                    | Passenger Anna opens booking for flight TEST72 filed UUEE-LIRF with enroute time 0200                                                                           | Quote is (distance × 0.07 + 120 × 0.50) × class × seat, fully discounted to EUR 0, and the ticket is saved                                                                                                                                                                                                                                             | Plan missing, invalid (0000, 2500, over 24 h), for another callsign or airports, or feed unavailable: "No data" and "Registration for this flight is closed", no ticket                                                                                                                                                          |
| DA-SC-11 Recover a ticket                          | Anna confirmed seat 11A on TEST72 but lost the confirmation after the connection dropped; she opens «Кабинет» and signs in again                                | The page lists her tickets (flight, seat, reference); "Open my ticket" shows the same ticket; no second reservation is made                                                                                                                                                                                                                            | A second attempt on the same flight offers her existing ticket instead of a new reservation; another account never sees her tickets; no tickets shows an empty message                                                                                                                                                           |
| DA-SC-12 Read the live flight                      | Visitor Marco opens the home page while UAL100 flies LEMD to KJFK in the climb                                                                                  | He sees LEMD on the left, KJFK on the right, a progress line with the plane and the phase "Climb" between them, the callsign and a pulsing green "Online"; altitude, speed and heading are in a collapsed detail; the experience block shows 444 flight hours                                                                                          | Offline or stale feed: no route summary, the state is shown; missing airport: that side shows a dash; position and connection time are never shown; reduced motion: the dot does not pulse                                                                                                                                       |
| DA-SC-13 See the cabin of a large aircraft         | Visitor Marco watches a flight whose plan reports the Boeing 747-8 (B748)                                                                                       | The cabin plan opens with First, Business, Comfort and Economy, numbered seats, aisles, WC and wings, like the other types                                                                                                                                                                                                                             | Aircraft types without an approved plan still show "no cabin plan" and cannot be booked; the reported type is shown unchanged                                                                                                                                                                                                    |
| DA-SC-14 Book from the home page                   | Anna watches TEST72 on the home page and sees the booking block right under the live card                                                                       | She signs in, picks a class and seat, confirms and gets her ticket without leaving the page                                                                                                                                                                                                                                                            | No flight: the block is absent; no filed plan or registration closed: the block says "Регистрация на рейс закрыта" and offers no form; not signed in: a sign-in button; the booking page keeps working                                                                                                                           |
| DA-SC-15 One broken device does not block alerts   | Admin Marco has two devices; the push service answers 503 for his phone while Anna's tablet is healthy and a status changes                                     | Anna's tablet gets the alert in the same run; Marco's phone alert stays queued and is delivered at the next run once the service recovers                                                                                                                                                                                                              | A token the service rejects as invalid (400/404) is removed; 401, 403 or 429 stop the run and show in logs; without Telegram settings Web Push still runs; a phone switched off overnight gets the reply in the morning                                                                                                          |
| DA-SC-16 Find my way                               | Visitor Marco opens the site; later Anna signs in                                                                                                               | Marco sees Home, Flights, SkyClub, About the pilot and a sign-in button with a small RU selector; Anna sees her initials and «Кабинет» with overview, requests, tickets, profile, language and animation; an old link `fleet/` opens Flights with the hangar                                                                                           | An unknown address shows the home page; an old fragment still lands on its section; keyboard and screen reader reach every item; reduced motion is kept                                                                                                                                                                          |
| DA-SC-17 Read the home page in order               | Marco opens the home page while IBE6251 flies LEMD to KJFK in the cruise                                                                                        | He sees the sky hero and signature bar, then the figures (444 VATSIM hours), then the live block: LEMD and KJFK centred, gate B12, departure 14:05Z, estimated arrival 17:20Z, "Cruise" above the line with the plane, speed and altitude below; then a large ticket block, then the top three                                                         | Feed offline or stale: no route block, the state is shown and the ticket block is absent (after a flight was shown, the last state stays); unknown arrival gate shows a dash; estimate hidden without telemetry                                                                                                                  |
| DA-SC-18 Play the game                             | Marco sees the game tile on the home page and presses «Играть»                                                                                                  | Flights opens at the game: instruments and radar on the left; on the right the Game card with «Начать задание», his record «— » on a new device and the keys ← → bank, ↑ ↓ pitch, Space pause; after a challenge his result is recorded as before and the Record card shows it                                                                         | Canvas unsupported: the existing fallback; reduced motion: no automatic sweep                                                                                                                                                                                                                                                    |
| DA-SC-19 Enter flight data by hand                 | Admin Marco sees that the feed has no arrival gate for IBE6251                                                                                                  | He opens Flight data, enters arrival gate A4 and arrival 17:20Z with the note "Slot delay", saves; visitors see A4 and the note labelled "entered manually"; he later presses "Reset to VATSIM"                                                                                                                                                        | A non-admin is denied; an empty field shows the VATSIM value; a manual value never replaces phase, speed or altitude; every change is logged with author and time                                                                                                                                                                |
| DA-SC-20 Run the administrator panel               | Admin Marco opens the panel after three new requests and a booked flight                                                                                        | He accepts one request and the requester reads the reply in «Кабинет»; he reads the manifest (class, seat, status); he hides one passenger from the top three; he finds a club member by name                                                                                                                                                          | Manifest and eligibility are read-only; hiding does not delete data; a non-admin is denied every page; deletion at the passenger's request is logged                                                                                                                                                                             |
| DA-SC-21 Read a request in Telegram                | Anna submits an ATC request: VATSIM, 2026-12-23 20:30 Europe/Madrid, callsign LECM_CTR, route LEMD-LEBL, note "Training session"                                | Administrator Marco gets one Telegram message with the type, network, date and time, callsign, route, contact, notes, Anna's email and the status "new", and the link to the list                                                                                                                                                                      | Long notes are shortened; a missing optional field is left out; a failed Telegram delivery is retried at the next run without duplicates                                                                                                                                                                                         |
| DA-SC-22 Create the account and accept the policy  | Anna Rossi opens the booking page and presses «Войти через Google» for the first time                                                                           | Under the button she reads «Создавая аккаунт, вы соглашаетесь с Политикой конфиденциальности и уведомлений» with a link; she opens the policy page, returns and signs in; the account stores the policy version and the time                                                                                                                           | Without sign-in nothing is stored; a new policy version asks for acceptance again at the next sign-in; withdrawing consent is done by removing the data                                                                                                                                                                          |
| DA-SC-23 Connect and disconnect Telegram           | Anna opens «Кабинет», «Профиль и настройки» and presses «Подключить Telegram»                                                                                   | She opens the bot link, presses Start in Telegram and gets «Telegram подключён»; the page shows «Подключён»; later she presses «Отключить» and gets no more messages                                                                                                                                                                                   | An expired or reused link is rejected; one chat belongs to one account; a blocked bot is detected and the link is dropped                                                                                                                                                                                                        |
| DA-SC-24 Learn about a request answer              | Administrator Marco sets Anna's ATC request to «confirmed» and replies «Подтверждаю, 20:30»                                                                     | Anna gets one browser push and one Telegram message with the new status and the reply text (shortened) and a link to her request                                                                                                                                                                                                                       | Channels she did not connect or disabled are skipped; the same change is never sent twice; her own actions never notify her                                                                                                                                                                                                      |
| DA-SC-25 Learn about a gate change                 | Anna holds a confirmed ticket for IBE6251. Marco changes the departure gate from B12 to B14                                                                     | Anna gets one push and one Telegram message «Рейс IBE6251: гейт вылета B14 (был B12)»; a replay of the same change sends nothing                                                                                                                                                                                                                       | Cancelled tickets and passengers with notifications off get nothing; other flights' passengers get nothing; an unchanged gate sends nothing                                                                                                                                                                                      |
| DA-SC-26 Read a section without switching          | Visitor Marco opens «Полёты», later «О пилоте»; Anna opens «Кабинет»                                                                                            | Marco sees no row of tabs under the header; on «Полёты» he plays the radar game first, scrolls on to the log, the hangar, the map and the gallery; on «SkyClub» he books a seat and reads the club tiers below; on «О пилоте» he scrolls through the pilot, resources, contacts and policy; Anna sees her requests, tickets and profile on one page    | An old link `booking/` opens «SkyClub» at the booking; `gallery/` opens «Полёты» at the gallery; `privacy/` opens «О пилоте» at the policy; keyboard and screen reader reach every part through headings; reduced motion is kept                                                                                                 |
| DA-SC-27 Explore from the home page                | Marco scrolls the home page past the top three                                                                                                                  | He sees the log tile with RJFF → BIKF B777-300ER 12:15 and two more flights, the hangar tile with six aircraft, a small map of airports and the game tile with a radar; six photos with «Все фото»; «Совместный полёт или диспетчер» with «Подать заявку»; the pilot card                                                                              | Each tile opens Flights at its part; «Подать заявку» opens the request form; reduced motion stops the radar sweep; no script: links still work                                                                                                                                                                                   |
| DA-SC-28 Press the same kind of button everywhere  | Marco opens his ticket by number, Anna removes her reservation data, the owner hides a passenger from the top                                                   | Marco types the number and presses the one light-blue button next to the field; Anna ticks the box and only then can press the red-outlined «Удалить» button; the owner sees the same secondary buttons in the table as Anna sees in «Кабинет»                                                                                                         | A disabled button is flat grey and cannot be pressed; keyboard focus shows a clear ring; reduced motion removes the hover lift                                                                                                                                                                                                   |
| DA-SC-29 Understand and find the club              | Marco sees «Билеты» in the menu, opens the cabinet and reads what SkyClub is                                                                                    | He reads «Летайте чаще — поднимайтесь по уровням», sees the podium from Explorer to Elite with the hours for each, presses «Забронировать билет» or «Мой прогресс»                                                                                                                                                                                     | An old link `skyclub/` lands on the club in the cabinet; `booking/` lands on «Билеты»; on a phone the podium becomes a stair of bars; reduced motion changes nothing                                                                                                                                                             |
| DA-SC-30 See the flight and take a seat            | Marco opens the home page while Denis flies BAW21B EGLL → KLAX at 35 928 ft with 488 nm left; later he opens it when Denis is parked at UUDD as UAL101          | He sees London and Los Angeles, the aircraft near the end of the line, «Осталось 488 nm», four tiles with readings; at the gate he picks 8C on the map and gets a boarding pass UUDD → UUWW with a large 8C                                                                                                                                            | Offline: a sentence about what appears here and two buttons instead of an empty card; airport outside the pilot's log: the code without a city, the distance is still shown; the boarding pass is described in DA-SC-33; phone: airports side by side, line below, tiles in two columns; reduced motion: no pulse and no sliding |
| DA-SC-31 Send a request on a page of the same site | Marco opens «Мои заявки» from the cabinet menu                                                                                                                  | He sees the same menu as elsewhere, signs in in the bar at the top, fills in date 28.12, time 18:30 and route LIRF → EGLL, sends the request and reads the reply next to the form                                                                                                                                                                      | Guest: the form is centred, sign-in opens on sending; phone: one column with the bottom menu; language chosen in the menu changes the whole page                                                                                                                                                                                 |
| DA-SC-32 Book when only VATSIM is on               | Denis connects as UAL101 at UUDD with a plan to UUWW and starts no extra program; Anna opens «Билеты» at 18:05                                                  | She sees registration open and takes 8C. At 18:20 Denis pushes back, at 18:24 he taxies and registration closes. He lands, stops at 19:02 and disconnects at 19:04. Anna opens «Кабинет»: 0:42 is added to her hours                                                                                                                                   | Denis's connection drops for 3 minutes in cruise: the flight goes on. He first connects in the air: the flight is shown, no hours are added. The program on his computer runs: its data is used                                                                                                                                  |
| DA-SC-33 Get a real ticket                         | Marco Rossi books 12A in business on BAW21B EGLL → KLAX, gate B42, and presses «Подтвердить бронь»                                                              | A boarding pass appears: EGLL London, KLAX Los Angeles, BAW21B, Marco Rossi, Business, 12A, B42, date, B77W, 10 h 35 min, a barcode and the red stamp «confirmed». He presses «Скачать билет», gets `Denis-Aviation-BAW21B-12A.pdf` and prints it. After the flight he opens the ticket in «Кабинет» and sees the second stamp «arrived»               | Gate not known: a dash; very long name: smaller type, then an ellipsis; phone: the same pass as a vertical card; reduced motion: no stamp and aircraft movement; file cannot be made: a message, the ticket stays                                                                                                                |
| DA-SC-34 Choose where notices arrive               | Anna opens «Кабинет» → «Профиль и уведомления» and turns on «Почта»; Marco turns on «Push на этом устройстве». Denis connects at gate B42 as BAW21B EGLL → KLAX | Within about 5 minutes Anna gets a letter and Marco a push «Регистрация открыта». Anna books 12A and gets a letter with her boarding pass. When the gate changes to B44 she gets one more letter                                                                                                                                                       | Email key not added: the switch says it is being set up; notifications blocked in the browser: an explanation instead of the button; Denis corrects his plan: no second notice; Anna turns email off: nothing more is sent                                                                                                       |
| DA-SC-35 Keep email working in a quiet season      | Denis does not fly for three months and nobody books                                                                                                            | After 60 days without letters he gets one service letter «Почта Denis Aviation работает»; the key stays valid and the next ticket is delivered                                                                                                                                                                                                         | Brevo refuses the letter: the error is in the Worker log and the next run tries again; other letters were sent meanwhile: no service letter                                                                                                                                                                                      |
| DA-SC-36 See the next flight before it starts      | Denis files a SimBrief plan IBE6251 LEMD → LIRF for 23:15 UTC on 22.12 and sends it to VATSIM at 20:00; visitor Marco opens the home page at 20:05              | The block says «Рейс запланирован», shows IBE6251 as its heading, Madrid and Rome, «Вылет по плану · 23:15 UTC», «Вылет через 3 ч 10 мин» and the planned arrival; at 23:20 Denis connects and the block turns into the live flight                                                                                                                    | No plan filed: the usual sentence that all aircraft are in the hangar; plan older than 2 hours or further than 24 hours: not shown; plan without a date: the nearest day to now is taken; feed stale or unavailable: no planned flight                                                                                           |
| DA-SC-37 One block from status to ranking          | Marco opens the home page at 03:06 on 22.12 with no flight; at 20:05 a plan IBE6251 LEMD → LIRF is filed; at 23:00 Denis parks at the gate                      | At 03:06 he reads «Все борта сейчас в ангаре…» and, directly below in the same block, the top three with free places; at 20:05 «Купите билет на наш рейс» appears between them and the seats open without a reload; at 23:00 they are still open at the gate. Later Anna opens her ticket by its reference and removes her data in «Кабинет → Профиль» | Feed interrupted during booking: the form stays; the flight ends: the booking part disappears; wrong reference: a message next to the field; removal fails halfway: the same button repeats it                                                                                                                                   |
| DA-SC-38 Hours right after the landing             | Anna (nickname «Aviator») and Marco hold tickets of AFL003 UMMS → UUDD; Denis lands and stands at the gate for 5 minutes; neither passenger opens the site      | Within a few minutes both have the hours of the flight, and Anna is among the top passengers                                                                                                                                                                                                                                                           | Marco has no nickname: hours but no place; Denis disconnects in the air for more than 10 minutes: no hours; the plan was changed before departure: the ticket belongs to the replaced plan and earns no hours                                                                                                                    |
| DA-SC-39 Buy a ticket before the aircraft arrives  | At 03:17 on 22.12 Denis files AFL003 UMMS → UUDD, A321, departure 04:50 UTC, and stays offline; Anna opens the home page at 03:20                               | Under AFL003 she reads «Рейс подан в сеть VATSIM. Ожидаем прибытия борта. Гейт закрыт.», then «Купите билет на наш рейс» with open seats, and takes 12A. At 04:30 Denis connects at the gate with the same plan; her ticket is for this flight and earns its hours after the landing                                                                   | Denis moves the departure to 05:20: the ticket stays; he files another aircraft or route: another flight, the ticket stays with the replaced plan; he withdraws the plan: registration closes; the plan has just been filed: the block says that registration is opening and opens by itself                                     |

### 4.2 Use-case model

The six groups below are use-case relationship diagrams, using Mermaid flowcharts as a repository-renderable representation of actors and system boundaries (not strict UML notation).

**DA-UCD-01 — public site**

```mermaid
flowchart TD
  V["Visitor"]
  subgraph SYS["Denis Aviation"]
    U1(["UC-01 Explore"])
    U2(["UC-02 Follow flight"])
    U3(["UC-10 Ranking"])
  end
  V --- U1
  V --- U2
  V --- U3
```

**DA-UCD-02 — request service**

```mermaid
flowchart TD
  R["Requester"]
  A["Administrator"]
  subgraph SYS["Denis Aviation"]
    U4(["UC-03 Manage request"])
    U5(["UC-04 Handle requests"])
  end
  R --- U4
  R --- U5
  A --- U5
```

**DA-UCD-03 — passenger booking**

```mermaid
flowchart TD
  P["Passenger"]
  I["Identity provider"]
  subgraph SYS["Denis Aviation"]
    U6(["UC-05 Choose cabin"])
    U7(["UC-06 Reserve seat"])
    U8(["UC-07 Read ticket"])
  end
  P --- U6
  P --- U7
  P --- U8
  I --- U7
```

**DA-UCD-04 — passenger account**

```mermaid
flowchart TD
  P["Passenger"]
  V["Visitor"]
  subgraph SYS["Denis Aviation"]
    U9(["UC-08 Journey history"])
    U10(["UC-09 Loyalty credit"])
    U11(["UC-10 Ranking"])
  end
  P --- U9
  P --- U10
  P --- U11
  V --- U11
```

**DA-UCD-05 — flight administration**

```mermaid
flowchart TD
  A["Administrator"]
  S["Flight source"]
  subgraph SYS["Denis Aviation"]
    U12(["UC-11 Resolve flight"])
    U13(["UC-12 Manage gates"])
    U14(["UC-13 Manifest"])
  end
  A --- U12
  A --- U13
  A --- U14
  S --- U12
```

**DA-UCD-06 — notifications**

```mermaid
flowchart TD
  P["Passenger"]
  A["Administrator"]
  N["Delivery provider"]
  subgraph SYS["Denis Aviation"]
    U15(["UC-14 Preferences"])
    U16(["UC-15 Dispatch"])
    U17(["UC-16 Repair delivery"])
  end
  P --- U15
  A --- U16
  A --- U17
  N --- U16
  N --- U17
```

#### DA-UC-01 — Explore public pages

| Field                   | Specification                                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor                                                                                                          |
| Preconditions           | Public site available                                                                                            |
| Trigger / main flow     | Open direct/legacy link; navigate page; change locale; open fleet, destinations, replay, challenge or resources. |
| Success postcondition   | Content accessible; selected locale preserved.                                                                   |
| Alternative / exception | Render unavailable: fallback; offline: cached public shell or explicit offline state.                            |
| Requirements (DA-FR)    | 001–007, 016, 017, 100                                                                                           |
| Test families (TCS)     | REG-01, REG-02, REG-04                                                                                           |
| UI reference            | MU-01                                                                                                            |

#### DA-UC-02 — Follow a live flight

| Field                   | Specification                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Actor                   | Visitor                                                                                                                        |
| Preconditions           | Flight source configured or status unavailable                                                                                 |
| Trigger / main flow     | Open Flights; read connection, timestamp, callsign, route, telemetry; observe phase-specific weather, gates and compact radio. |
| Success postcondition   | Available observations displayed with provenance; no inference presented as fact.                                              |
| Alternative / exception | Offline/stale/unavailable differ; incomplete radio or gates hidden; diversion changes relevant airport.                        |
| Requirements (DA-FR)    | 101–106                                                                                                                        |
| Test families (TCS)     | LIVE-01–03, GATE-01, WX-01                                                                                                     |
| UI reference            | MU-02                                                                                                                          |

#### DA-UC-03 — Submit and manage request

| Field                   | Specification                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------- |
| Actor                   | Requester                                                                               |
| Preconditions           | Authenticated identity                                                                  |
| Trigger / main flow     | Complete request fields; submit; open own list; view status; cancel only when eligible. |
| Success postcondition   | One accepted request with owner; eligible cancellation recorded.                        |
| Alternative / exception | Invalid input or quota rejected; unauthorized access denied.                            |
| Requirements (DA-FR)    | 008–010, 015, 016                                                                       |
| Test families (TCS)     | REG-03                                                                                  |
| UI reference            | Existing requests.html                                                                  |

#### DA-UC-04 — Exchange replies and administer requests

| Field                   | Specification                                                                                                         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Requester; Administrator                                                                                              |
| Preconditions           | Existing request; authorized participant                                                                              |
| Trigger / main flow     | Open request; list messages; send reply; administrator searches and updates allowed status; requester receives alert. |
| Success postcondition   | Participant history and status update as allowed.                                                                     |
| Alternative / exception | Invalid status or unauthorized read/write rejected; notification failure does not invalidate stored message.          |
| Requirements (DA-FR)    | 011–015, NOT-001                                                                                                      |
| Test families (TCS)     | REG-03, NOT-02, NOT-03                                                                                                |
| UI reference            | Existing requests.html                                                                                                |

#### DA-UC-05 — Select cabin and seat

| Field                   | Specification                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Passenger                                                                                                              |
| Preconditions           | Flight eligible and configuration available                                                                            |
| Trigger / main flow     | Choose configured class; browse map and seat legend; select available seat; review seat attributes and fictional fare. |
| Success postcondition   | Selection maintained for details/review; no reservation yet.                                                           |
| Alternative / exception | Unavailable class hidden; occupied seat disabled; configuration absent blocks selection.                               |
| Requirements (DA-FR)    | 107, 108, 110, 112                                                                                                     |
| Test families (TCS)     | BOOK-01, BOOK-04, BOOK-06                                                                                              |
| UI reference            | MU-03, MU-04                                                                                                           |

#### DA-UC-06 — Reserve seat

| Field                   | Specification                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Passenger                                                                                                                        |
| Preconditions           | Authenticated; valid seat selection and current eligibility                                                                      |
| Trigger / main flow     | Enter minimum details; review full discount; submit operation; trusted service checks eligibility and reserves seat atomically.  |
| Success postcondition   | Unique booking reference and confirmed reservation; total zero; one active reservation per account/flight.                       |
| Alternative / exception | Seat conflict: return to seat choice; second booking by same account or closed booking: no write; timeout: retry same operation. |
| Requirements (DA-FR)    | 109–112                                                                                                                          |
| Test families (TCS)     | BOOK-02–06                                                                                                                       |
| UI reference            | MU-04, MU-05                                                                                                                     |

#### DA-UC-07 — Read ticket

| Field                   | Specification                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Actor                   | Passenger                                                                                                          |
| Preconditions           | Confirmed own booking                                                                                              |
| Trigger / main flow     | Open account or confirmation; retrieve reference, route, seat and latest gate information; read simulation notice. |
| Success postcondition   | Ticket visible to owner; no payment or travel entitlement.                                                         |
| Alternative / exception | Pending confirmation: no ticket animation; unauthorized access denied.                                             |
| Requirements (DA-FR)    | 111, 112                                                                                                           |
| Test families (TCS)     | BOOK-05, SEC-01                                                                                                    |
| UI reference            | MU-05, MU-06                                                                                                       |

#### DA-UC-08 — Read personal journey history

| Field                   | Specification                                                                  |
| ----------------------- | ------------------------------------------------------------------------------ |
| Actor                   | Passenger                                                                      |
| Preconditions           | Authenticated account                                                          |
| Trigger / main flow     | Open history; distinguish booked/completed/cancelled; open map and statistics. |
| Success postcondition   | Only own eligible completed journeys feed map and aggregate.                   |
| Alternative / exception | No eligible journeys: empty state; cancellation never credited.                |
| Requirements (DA-FR)    | 113, 116                                                                       |
| Test families (TCS)     | LOYAL-01, LOYAL-03                                                             |
| UI reference            | MU-06                                                                          |

#### DA-UC-09 — Credit loyalty

| Field                   | Specification                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Trusted lifecycle; Passenger                                                                                              |
| Preconditions           | Confirmed booking and verified completion evidence                                                                        |
| Trigger / main flow     | Resolve duration; verify eligibility; apply unique ledger operation; compute unrounded tier; publish personal projection. |
| Success postcondition   | One credit per eligible journey; nickname with tier.                                                                      |
| Alternative / exception | Duplicate event no extra credit; invalidation reverses credit; uncertain completion held for review.                      |
| Requirements (DA-FR)    | 113, 114                                                                                                                  |
| Test families (TCS)     | LOYAL-01, LOYAL-02                                                                                                        |
| UI reference            | MU-06                                                                                                                     |

#### DA-UC-10 — View the top passengers

| Field                   | Specification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor; Passenger                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Preconditions           | The passenger has accepted the account and privacy policy by signing in (owner decision, 2026-12-21); a nickname is set; at least one journey is credited                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Trigger / main flow     | Open the home page or «Билеты». The service returns at most three entries ordered by verified hours, highest first. Equal hours are ordered by who reached that total first (the block-on time of the credited journey that completed it), then by the account identifier (owner decision, 2026-12-22). Places not taken yet are shown as free with a sentence on how to take one. Each entry shows nickname, tier and hours only. The list is refreshed whenever a journey is credited, reversed or corrected, a nickname changes or data is removed, and may be cached for up to 60 seconds. |
| Success postcondition   | Only nickname, tier and unrounded verified hours are public, in the approved order.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Alternative / exception | No nickname or no credited journey: not listed. A reversed journey lowers or removes the entry. Deleted passenger data removes the entry. No contact data, account identifier or booking data is exposed. An unavailable service shows an empty list message.                                                                                                                                                                                                                                                                                                                                  |
| Requirements (DA-FR)    | 115                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Test families (TCS)     | LOYAL-03, LOYAL-06                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| UI reference            | MU-07                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

#### DA-UC-11 — Resolve flight identity and completion

| Field                   | Specification                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Administrator; Flight source                                                                                              |
| Preconditions           | Configured observation adapter                                                                                            |
| Trigger / main flow     | Match CID; associate observations to stable identity; handle reconnect, diversion and phase; review uncertain completion. |
| Success postcondition   | One flight identity and defensible outcome.                                                                               |
| Alternative / exception | Disconnect does not complete; stale source does not establish booking eligibility.                                        |
| Requirements (DA-FR)    | 101–103, 118                                                                                                              |
| Test families (TCS)     | LIVE-01, LIVE-02, SEC-01                                                                                                  |
| UI reference            | MU-02, MU-08                                                                                                              |

#### DA-UC-12 — Manage flight gates

| Field                   | Specification                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Administrator                                                                                                                   |
| Preconditions           | Authorized active flight                                                                                                        |
| Trigger / main flow     | Select departure or arrival field; assign planned or confirm actual; validate source; record change; optionally reset override. |
| Success postcondition   | Correct labelled projection and audit; eligible event dispatched.                                                               |
| Alternative / exception | Unknown hidden; planned not actual; reset restores automatic evaluation; invalid/unprivileged update rejected.                  |
| Requirements (DA-FR)    | 105, 117, 118                                                                                                                   |
| Test families (TCS)     | GATE-01, GATE-02, NOT-01, SEC-01                                                                                                |
| UI reference            | MU-08                                                                                                                           |

#### DA-UC-13 — Manage manifest and controls

| Field                   | Specification                                                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Administrator                                                                                                               |
| Preconditions           | Authorized flight with approved booking policy                                                                              |
| Trigger / main flow     | Open manifest; inspect occupancy by class and review existing booking outcomes. Automatic booking eligibility is read-only. |
| Success postcondition   | Only authorized private view; server enforces automatic eligibility and audit.                                              |
| Alternative / exception | Unauthorized action denied; no manual open/close or bypass of cutoff/uniqueness.                                            |
| Requirements (DA-FR)    | 109, 118                                                                                                                    |
| Test families (TCS)     | BOOK-02, BOOK-03, SEC-01                                                                                                    |
| UI reference            | MU-08                                                                                                                       |

#### DA-UC-14 — Manage subscriptions

| Field                   | Specification                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------- |
| Actor                   | Passenger                                                                          |
| Preconditions           | Authenticated account; allowed channel                                             |
| Trigger / main flow     | Choose permitted categories/channels; grant consent; save; later unsubscribe.      |
| Success postcondition   | Preference persists and governs future delivery.                                   |
| Alternative / exception | Permission denied or channel unsupported has clear state; no unsolicited delivery. |
| Requirements (DA-FR)    | 117                                                                                |
| Test families (TCS)     | NOT-01, NOT-03                                                                     |
| UI reference            | MU-09                                                                              |

#### DA-UC-15 — Deliver gate-change event

| Field                   | Specification                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| Actor                   | Trusted dispatcher; delivery provider                                                      |
| Preconditions           | Authorized gate change and eligible booked recipients                                      |
| Trigger / main flow     | Resolve preferences; deduplicate event; send minimal notification; record result.          |
| Success postcondition   | Allowed recipient notified at most once per logical event subject to provider limitations. |
| Alternative / exception | Transient error retried under approved policy; opt-out suppresses; no sensitive logs.      |
| Requirements (DA-FR)    | 117                                                                                        |
| Test families (TCS)     | NOT-01, SEC-02                                                                             |
| UI reference            | MU-09                                                                                      |

#### DA-UC-16 — Diagnose existing notification service

| Field                   | Specification                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| Actor                   | Administrator; delivery provider                                                                             |
| Preconditions           | Authorized test configuration and fixture                                                                    |
| Trigger / main flow     | Create test request; inspect sanitized delivery stages; confirm actual Telegram/browser delivery separately. |
| Success postcondition   | Delivery proven or exact blocker recorded; no production PII.                                                |
| Alternative / exception | Missing config or provider/device failure leaves issue open; no assumption of success from invocation alone. |
| Requirements (DA-FR)    | 014, 125, 132, NOT-001                                                                                       |
| Test families (TCS)     | NOT-02, NOT-03 (DA-SC-15: DA-TF-NOT-02-C; DA-SC-21: DA-TF-NOT-02-E)                                          |
| UI reference            | Existing request service                                                                                     |

#### DA-UC-17 — Compare planned, estimated and actual arrival

| Field                   | Specification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Preconditions           | Live observation of the owner's flight; filed departure time (`deptime`, HHMM UTC, no date) and enroute time (`enroute_time`, HHMM duration) may be present                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Trigger / main flow     | Open Flights. Planned departure is the UTC instant with the filed time of day nearest to the observation time within 12 hours. Planned arrival is planned departure plus filed duration. In airborne phases with ground speed of at least 100 kt, estimated arrival is observation time plus great-circle distance to the arrival airport divided by ground speed. Actual arrival is the block-on time of a completed flight from verified telemetry or owner confirmation, never the VATSIM connection time. Delay is estimated or actual arrival minus the first observed planned arrival, in whole minutes. |
| Success postcondition   | Planned, estimated and actual times are separate, labelled and shown in UTC. The first valid plan of a flight session remains the delay baseline.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Alternative / exception | Invalid, missing or ambiguous (exactly 12 hours away) plan fields hide the planned and delay values. A revised plan is shown as the current plan while the first plan stays the baseline. Stale or lost telemetry hides the estimate. Midnight rollover is handled by the nearest-instant rule. No value is inferred when its inputs are missing.                                                                                                                                                                                                                                                              |
| Requirements (DA-FR)    | 102, 120                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Test families (TCS)     | LIVE-04                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| UI reference            | MU-02                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

#### DA-UC-18 — Quote and book with the filed flight plan

| Field                   | Specification                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Passenger                                                                                                                                                                                                                                                                                                                                                                          |
| Preconditions           | Signed-in passenger; the owner's current flight is eligible for booking; the public VATSIM feed lists that flight with a filed plan                                                                                                                                                                                                                                                |
| Trigger / main flow     | Select class and seat. The trusted service reads the plan (callsign, departure, arrival, `enroute_time`), requires it to match the current flight, converts the duration to whole minutes (1 to 1,440) and quotes (distance × 0.07 + minutes × 0.50) × class factor × highest seat factor, rounded once to cents. Reservation repeats the same check and stores the fare snapshot. |
| Success postcondition   | Quote and ticket show the fare and the full discount (EUR 0 payable); the price never changes after the booking, whatever the later delay.                                                                                                                                                                                                                                         |
| Alternative / exception | Missing, empty, invalid or out-of-range duration, a plan for another callsign or airports, an unavailable or stale feed: "No data", "Registration for this flight is closed", no quote, no reservation. Client-supplied fare or duration is ignored.                                                                                                                               |
| Requirements (DA-FR)    | 109, 110, 121                                                                                                                                                                                                                                                                                                                                                                      |
| Test families (TCS)     | BOOK-04, BOOK-07                                                                                                                                                                                                                                                                                                                                                                   |
| UI reference            | MU-03                                                                                                                                                                                                                                                                                                                                                                              |

#### DA-UC-19 — Recover a confirmed ticket in the booking flow

| Field                   | Specification                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Actor                   | Signed-in passenger                                                                                                                                                                                                                                                                                                                                                                                    |
| Preconditions           | The passenger has at least one confirmed ticket; confirmation was lost, the page was reloaded or the booking was already made                                                                                                                                                                                                                                                                          |
| Trigger / main flow     | Sign in on the booking page. The page reads the passenger's own tickets from the trusted account endpoint and lists them, newest first, with flight, route, seat and reference. Opening one shows the saved ticket. When the passenger tries to book a flight that already has their ticket (`alreadyBooked`) or reuses a finished attempt (`operation`), the page offers to open that ticket instead. |
| Success postcondition   | The passenger sees the stored ticket. No reservation, seat, fare or account data is changed.                                                                                                                                                                                                                                                                                                           |
| Alternative / exception | No tickets: an empty-list message. Another account never receives these tickets (ownership is enforced by the service). Service unavailable: the existing error message; the manual reference lookup stays available.                                                                                                                                                                                  |
| Requirements (DA-FR)    | 111, 122                                                                                                                                                                                                                                                                                                                                                                                               |
| Test families (TCS)     | BOOK-03, BOOK-05, BOOK-08                                                                                                                                                                                                                                                                                                                                                                              |
| UI reference            | MU-03                                                                                                                                                                                                                                                                                                                                                                                                  |

#### DA-UC-20 — Read the live flight summary

| Field                   | Specification                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Preconditions           | The public page is open; the feed state is live, stale, offline or unavailable                                                                                                                                                                                                                                                                                                                                                   |
| Trigger / main flow     | The page reads the network feed. For a live matched pilot it shows the callsign, the departure airport on the left, the arrival airport on the right, a progress line with the flight phase between them and the online state with a pulsing indicator. The distance left stands under the line; altitude, ground speed, heading and aircraft are tiles; plan times, arrival estimates and the route stay in a collapsed detail. |
| Success postcondition   | The visitor understands where the flight is going and how far it is without opening the detail. No position, connection time or snapshot date is shown.                                                                                                                                                                                                                                                                          |
| Alternative / exception | Offline, stale or unavailable: the state, a sentence that explains it and links to a joint flight and the log. One airport missing: a dash on that side. Reduced motion: no pulse. Recorded pilot minutes are shown as whole hours in the experience block of the home page.                                                                                                                                                     |
| Requirements (DA-FR)    | 101, 102, 123, 143, 152                                                                                                                                                                                                                                                                                                                                                                                                          |
| Test families (TCS)     | LIVE-01, LIVE-05                                                                                                                                                                                                                                                                                                                                                                                                                 |
| UI reference            | MU-01                                                                                                                                                                                                                                                                                                                                                                                                                            |

#### DA-UC-21 — Show the cabin plan of the Boeing 747 and Airbus A380

| Field                   | Specification                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor, passenger                                                                                                                                            |
| Preconditions           | The flight plan reports B741, B742, B743, B744, B748, B74S or A388                                                                                            |
| Trigger / main flow     | The page resolves the reported type to the B747 or A380 template and shows the same preview and seat list as for other templates; booking uses the same seats |
| Success postcondition   | The visitor sees the plan; the reported type is preserved in the flight record                                                                                |
| Alternative / exception | Cargo or unknown types (for example B74F): no plan, no booking                                                                                                |
| Requirements (DA-FR)    | 107, 108                                                                                                                                                      |
| Test families (TCS)     | BOOK-01                                                                                                                                                       |
| UI reference            | MU-03                                                                                                                                                         |

#### DA-UC-22 — Reserve a seat from the home page

| Field                   | Specification                                                                                                                                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Signed-in passenger                                                                                                                                                                                                                     |
| Preconditions           | The home page shows a live or planned flight; the booking service is reachable                                                                                                                                                          |
| Trigger / main flow     | The visitor scrolls to the block under the live card or follows the "Reserve a seat" link. The block runs the same reservation flow as the booking page (class, seat, passenger, review, confirmation) for the current flight.          |
| Success postcondition   | One ticket exists, shown in the block; identical to a reservation made on the booking page                                                                                                                                              |
| Alternative / exception | No flight: the block is absent. Planned flight: seats are open (DA-FR-156). No valid filed plan or registration closed: the closed message and no form. Not signed in: sign-in button. Service unavailable: the existing error message. |
| Requirements (DA-FR)    | 109, 110, 121, 124                                                                                                                                                                                                                      |
| Test families (TCS)     | BOOK-03, BOOK-04, BOOK-09                                                                                                                                                                                                               |
| UI reference            | MU-03                                                                                                                                                                                                                                   |

#### DA-UC-23 — Navigate the site

| Field                   | Specification                                                                                                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor or signed-in passenger                                                                                                                                                               |
| Preconditions           | The site is loaded in a supported browser                                                                                                                                                    |
| Trigger / main flow     | Use the five-section bar; open a section menu; open «Кабинет» (signed in) or press sign-in (guest); change language or animation from that menu. Old addresses redirect to their new places. |
| Success postcondition   | The requested page opens; language and animation preferences persist                                                                                                                         |
| Alternative / exception | Unknown address: home page; keyboard, screen reader and reduced motion supported; the service worker cache keeps working                                                                     |
| Requirements (DA-FR)    | 127 (SC-16)                                                                                                                                                                                  |
| Test families (TCS)     | NAV-01, REG-01                                                                                                                                                                               |
| UI reference            | Navigation mockup variant E                                                                                                                                                                  |

#### DA-UC-24 — Read the home page and the live flight

| Field                   | Specification                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor                                                                                                                                                                                           |
| Preconditions           | Home page loaded; live feed state known                                                                                                                                                           |
| Trigger / main flow     | Read hero, figures, then the live block (airports, gates, times, phase above the line, distance left below, tiles of readings, VATSIM times); follow the ticket block.                            |
| Success postcondition   | Every value shown matches its source and is labelled when planned, estimated or manual                                                                                                            |
| Alternative / exception | Offline or stale feed: no route block; no valid plan: closed message; missing gate: a dash; after the top three the section tiles, gallery strip, joint flight and pilot card lead to their parts |
| Requirements (DA-FR)    | 123, 124, 128, 140, 143 (SC-17, SC-27, SC-30)                                                                                                                                                     |
| Test families (TCS)     | LIVE-06, BOOK-10, HOME-01                                                                                                                                                                         |
| UI reference            | Home mockup (order approved by the owner)                                                                                                                                                         |

#### DA-UC-25 — Play the simulation

| Field                   | Specification                                                                    |
| ----------------------- | -------------------------------------------------------------------------------- |
| Actor                   | Visitor                                                                          |
| Preconditions           | Canvas supported                                                                 |
| Trigger / main flow     | Open the Simulation tab (or Play on the home mini radar); play; read the result. |
| Success postcondition   | Game runs with the previous behaviour and scoring                                |
| Alternative / exception | Canvas unsupported: fallback; reduced motion respected                           |
| Requirements (DA-FR)    | 129 (SC-18)                                                                      |
| Test families (TCS)     | SIM-01                                                                           |
| UI reference            | Mockup O (game part of Flights) and the home game tile                           |

#### DA-UC-26 — Enter flight data manually

| Field                   | Specification                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Administrator                                                                                                             |
| Preconditions           | Authorised administrator; a current flight                                                                                |
| Trigger / main flow     | Open Flight data; fill gate departure and arrival, estimated arrival, status, note, next flight; save or reset to VATSIM. |
| Success postcondition   | Values stored with author and time, shown labelled to visitors; reset restores the automatic value                        |
| Alternative / exception | Unauthorised: denied; invalid time rejected; telemetry-owned fields cannot be overridden                                  |
| Requirements (DA-FR)    | 105, 117, 130, 131 (SC-19)                                                                                                |
| Test families (TCS)     | ADM-01, GATE-02, SEC-01                                                                                                   |
| UI reference            | Admin page «Данные рейса»                                                                                                 |

#### DA-UC-27 — Administer requests, tickets, top three and passengers

| Field                   | Specification                                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Actor                   | Administrator                                                                                                                                          |
| Preconditions           | Authorised administrator                                                                                                                               |
| Trigger / main flow     | Use the panel pages: accept or decline requests and reply; read the manifest; hide a passenger from the top three; search passengers and club members. |
| Success postcondition   | Each action is authorised on the server, logged and visible to the owner of the data                                                                   |
| Alternative / exception | Unauthorised: denied; manifest eligibility read-only; hiding keeps the data                                                                            |
| Requirements (DA-FR)    | 118, 130 (SC-20)                                                                                                                                       |
| Test families (TCS)     | ADM-02, BOOK-02, SEC-01                                                                                                                                |
| UI reference            | Mockup I: one page of cards                                                                                                                            |

#### DA-UC-28 — Accept the policy at account creation

| Field                   | Specification                                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor                                                                                                           |
| Preconditions           | The visitor is not signed in                                                                                      |
| Trigger / main flow     | Read the sentence with the policy link under the sign-in button; sign in with Google                              |
| Success postcondition   | The account holds the accepted policy version and time; all notification channels are covered by this one consent |
| Alternative / exception | Policy version changed: acceptance asked again; no sign-in: nothing stored                                        |
| Requirements (DA-FR)    | 133, 134 (SC-22)                                                                                                  |
| Test families (TCS)     | NOT-04                                                                                                            |
| UI reference            | Sign-in sentence on the booking, account and requests pages; policy page                                          |

#### DA-UC-29 — Connect or disconnect Telegram

| Field                   | Specification                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------- |
| Actor                   | Signed-in passenger                                                                                       |
| Preconditions           | Accepted policy; Telegram installed                                                                       |
| Trigger / main flow     | Ask for a link code; open the bot link; press Start; the page shows the connection; disconnect on request |
| Success postcondition   | One Telegram chat linked to the account, or the link removed                                              |
| Alternative / exception | Code expired, reused or for another chat: rejected; bot blocked: link dropped                             |
| Requirements (DA-FR)    | 135 (SC-23)                                                                                               |
| Test families (TCS)     | NOT-05                                                                                                    |
| UI reference            | Cabinet, profile and settings                                                                             |

#### DA-UC-30 — Notify the owner of a request about a status change or reply

| Field                   | Specification                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| Actor                   | System                                                                                    |
| Preconditions           | The owner of the request has a connected channel                                          |
| Trigger / main flow     | Detect a status change or a reply by someone else; send one message per connected channel |
| Success postcondition   | Each connected channel got one message with status, shortened reply and link              |
| Alternative / exception | Channel failure: retried later without duplicates; no channel: nothing sent               |
| Requirements (DA-FR)    | 136, 138 (SC-24)                                                                          |
| Test families (TCS)     | NOT-06                                                                                    |
| UI reference            | Push and Telegram message                                                                 |

#### DA-UC-31 — Notify booked passengers about a gate change

| Field                   | Specification                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Actor                   | System                                                                                                              |
| Preconditions           | A flight has confirmed tickets                                                                                      |
| Trigger / main flow     | The departure or arrival gate changes; find confirmed tickets of the flight; send one message per connected channel |
| Success postcondition   | Each eligible passenger got one message per connected channel for this change                                       |
| Alternative / exception | Cancelled ticket, notifications off or unsubscribed: skipped; same change replayed: skipped                         |
| Requirements (DA-FR)    | 137, 138 (SC-25)                                                                                                    |
| Test families (TCS)     | NOT-01, NOT-07                                                                                                      |
| UI reference            | Push and Telegram message                                                                                           |

#### DA-UC-32 — Read a section as one long page

| Field                   | Specification                                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor or signed-in passenger                                                                                   |
| Preconditions           | The site is loaded in a supported browser                                                                        |
| Trigger / main flow     | Open a section from the header; scroll through its parts in the fixed order; follow an in-page link to a part    |
| Success postcondition   | Every part of the section is on the same page; no second row of tabs exists                                      |
| Alternative / exception | Old address of a part: redirect to the long page at that part; old fragment: lands on its part; no script: links |
| Requirements (DA-FR)    | 127, 139, 141, 142 (SC-16, SC-26, SC-28, SC-29)                                                                  |
| Test families (TCS)     | NAV-01, NAV-02                                                                                                   |
| UI reference            | Mockups E, N, O without the tab row (Den, 21.12.2026)                                                            |

#### DA-UC-33 — Follow the flight from the VATSIM feed

| Field                   | Specification                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Booking service (scheduled every minute); passenger benefits                                                                                                                                                                                                                                                                                                                                                                                              |
| Preconditions           | The owner is connected to VATSIM with a flight plan, or offline with a filed plan; the collector is silent for 2 minutes                                                                                                                                                                                                                                                                                                                                  |
| Trigger / main flow     | Read the feed; find the owner's CID; while he is offline, announce his filed plan as a planned flight and open booking (DA-FR-156); after he connects, derive the phase from position, speed and altitude; save the flight in one transaction; booking stays open at the gate and closes at taxi-out; a stop at the arrival completes the flight and queues its tickets; every following minute a few of them are credited until none is left (DA-FR-155) |
| Success postcondition   | The current flight and its private history agree; an eligible ticket is credited once                                                                                                                                                                                                                                                                                                                                                                     |
| Alternative / exception | A credit fails: repeated up to 10 times, then opening «Кабинет» credits it. Feed unavailable or stale: nothing changes; short disconnection: same flight; long silence: uncertain, no credit; another plan before movement: a new flight; fresh collector record: not touched                                                                                                                                                                             |
| Requirements (DA-FR)    | 103, 111, 113, 145, 155, 156 (SC-32, SC-38, SC-39)                                                                                                                                                                                                                                                                                                                                                                                                        |
| Test families (TCS)     | TRACK-01, TRACK-02, TRACK-03, TRACK-04, TRACK-05                                                                                                                                                                                                                                                                                                                                                                                                          |
| UI reference            | Live flight card and «Билеты»                                                                                                                                                                                                                                                                                                                                                                                                                             |

#### DA-UC-34 — Receive and save the ticket

| Field                   | Specification                                                                                                                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Signed-in passenger                                                                                                                                                                       |
| Preconditions           | The passenger has a confirmed ticket                                                                                                                                                      |
| Trigger / main flow     | Confirm a reservation or open a ticket from the list or «Кабинет»; the boarding pass is drawn from the stored ticket and the current gate; press «Скачать билет»; the browser saves a PDF |
| Success postcondition   | The pass shows the stored data; the file has one A4 page with the same data in light colours                                                                                              |
| Alternative / exception | Gate unknown: dash; credited flight: second stamp; file cannot be made: message and retry; phone: vertical pass                                                                           |
| Requirements (DA-FR)    | 119, 146 (SC-33)                                                                                                                                                                          |
| Test families (TCS)     | PASS-01, PASS-02                                                                                                                                                                          |
| UI reference            | Boarding pass of the owner's GitHub profile (Den, 21.12.2026)                                                                                                                             |

#### DA-UC-35 — Choose notification channels

| Field                   | Specification                                                                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Signed-in passenger                                                                                                                                        |
| Preconditions           | Accepted policy                                                                                                                                            |
| Trigger / main flow     | Open «Профиль и уведомления»; read the state of push, email and Telegram; turn a channel on or off                                                         |
| Success postcondition   | The choice is stored for the account (push: for the device); all later notices follow it                                                                   |
| Alternative / exception | Push blocked or unsupported: explanation; email not set up: explanation; service unavailable: message, state unchanged; data removal: all channels removed |
| Requirements (DA-FR)    | 135, 138, 147, 150 (SC-34)                                                                                                                                 |
| Test families (TCS)     | NOT-08, NOT-11                                                                                                                                             |
| UI reference            | «Кабинет», «Профиль и уведомления»                                                                                                                         |

#### DA-UC-36 — Announce registration and deliver the ticket

| Field                   | Specification                                                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | System (every 5 minutes)                                                                                                                                             |
| Preconditions           | The owner's flight is followed; somebody has a channel on                                                                                                            |
| Trigger / main flow     | Read the current flight; when booking is permitted, announce it once; read the bookings of the flight; send each new ticket once to its passenger                    |
| Success postcondition   | One registration notice per flight and one ticket notice per booking in every channel that is on                                                                     |
| Alternative / exception | Closed registration: no announcement; removed or cancelled ticket: skipped; provider refuses the key or the daily limit is reached: the queue waits for the next run |
| Requirements (DA-FR)    | 117, 148, 149 (SC-34)                                                                                                                                                |
| Test families (TCS)     | NOT-09, NOT-10                                                                                                                                                       |
| UI reference            | Letter, push and Telegram message                                                                                                                                    |

#### DA-UC-37 — Keep the email provider active

| Field                   | Specification                                                                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | System (every 5 minutes)                                                                                                                                                                          |
| Preconditions           | Both email secrets are set                                                                                                                                                                        |
| Trigger / main flow     | Send waiting letters; if there were none, read the time of the last accepted letter; after 60 days, or if there is none, send one service letter to the owner's sender address and store the time |
| Success postcondition   | The provider sees activity at least once in about 60 days                                                                                                                                         |
| Alternative / exception | Letter refused: error in the log, time unchanged, next run repeats                                                                                                                                |
| Requirements (DA-FR)    | 151 (SC-35)                                                                                                                                                                                       |
| Test families (TCS)     | NOT-12                                                                                                                                                                                            |
| UI reference            | Letter to the owner                                                                                                                                                                               |

#### DA-UC-38 — See the nearest planned flight

| Field                   | Specification                                                                                                                                                                                                                                                                                                              |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                   | Visitor                                                                                                                                                                                                                                                                                                                    |
| Preconditions           | The public page is open; the feed is fresh; the owner's CID is not among the pilots; the `prefiles` list holds a plan with the owner's CID, a departure and an arrival airport                                                                                                                                             |
| Trigger / main flow     | The page reads the network feed. It finds the owner's pre-filed plan, reads the departure time (`deptime`, UTC) and the date from `DOF/YYMMDD` in the remarks, and shows «Рейс запланирован», the callsign, the airports, the planned departure with the time left and the planned arrival (departure plus filed duration) |
| Success postcondition   | The visitor sees the next flight before it starts. When the owner connects, the live flight replaces it at the next update                                                                                                                                                                                                 |
| Alternative / exception | No plan, a plan outside the window (2 hours ago to 24 hours ahead), invalid airports: the usual idle sentence. No `DOF`: the day nearest to now is used. Stale or unavailable feed: no planned flight. A flight in progress always wins                                                                                    |
| Requirements (DA-FR)    | 152 (SC-36)                                                                                                                                                                                                                                                                                                                |
| Test families (TCS)     | LIVE-08                                                                                                                                                                                                                                                                                                                    |
| UI reference            | Live flight card on the home page                                                                                                                                                                                                                                                                                          |

#### DA-UC-39 — Follow the flight from status to booking and ranking

| Field                   | Specification                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Actor                   | Visitor; Passenger                                                                                                                                                                                                                                                                                                                                                       |
| Preconditions           | The home page is open                                                                                                                                                                                                                                                                                                                                                    |
| Trigger / main flow     | The visitor reads one block: the flight under its callsign first, then «Купите билет на наш рейс» when a flight is live or planned, then «Топ пассажиров». When registration opens while the page is open, the booking reads the flight without a reload. A passenger opens the ticket list, a ticket by its reference and the removal of reservation data in «Кабинет». |
| Success postcondition   | The booking part is visible only with a flight; private ticket tools are only in «Кабинет»                                                                                                                                                                                                                                                                               |
| Alternative / exception | No flight: the status says that all aircraft are in the hangar, the ranking follows directly. Feed stale or unavailable: the last known state stays, so a form in use does not disappear. Ranking unavailable: its part is absent. Removal fails: a message, the same button repeats it.                                                                                 |
| Requirements (DA-FR)    | 115, 124, 143, 153, 154, 156, 157 (SC-37, SC-39)                                                                                                                                                                                                                                                                                                                         |
| Test families (TCS)     | HUB-01, BTN-01, LOYAL-06                                                                                                                                                                                                                                                                                                                                                 |
| UI reference            | MU-01, MU-03                                                                                                                                                                                                                                                                                                                                                             |

### 4.3 Object model

Boundary objects mediate user/provider interaction; control objects orchestrate decisions; entity objects represent durable domain identity. Proposed object names are conceptual, not approved code identifiers.

| Type     | Object                                | Responsibilities / attributes                                                |
| -------- | ------------------------------------- | ---------------------------------------------------------------------------- |
| Boundary | Public page / Live panel              | Route, locale, observation timestamp, phase, labels                          |
| Boundary | Request form/chat                     | Input, validation feedback, status, message history                          |
| Boundary | Cabin selector / booking review       | Configuration, class, seat, fare preview, operation status                   |
| Boundary | Account / ticket                      | Own booking reference, history, tier, preferences                            |
| Boundary | Admin console                         | Manifest, gate input, control state and audit view                           |
| Control  | Request service                       | Authorization, validation, quota, status, messages (existing responsibility) |
| Control  | Observation adapter / lifecycle       | Source parsing, freshness, stable flight identity, completion                |
| Control  | Reservation / fare                    | Eligibility, unique seat, trusted fare, idempotency                          |
| Control  | Loyalty / dispatch                    | Verified credits, reversal, consent, delivery deduplication                  |
| Entity   | Account / Request / Message           | Owner identity and existing private records                                  |
| Entity   | Flight / Gate observation             | Stable ID, phase, source, plan and actual                                    |
| Entity   | Cabin configuration / Seat            | Version, cabin, seat code, independent attributes                            |
| Entity   | Booking / Ticket                      | Owner, flight, seat, reference, status                                       |
| Entity   | Loyalty entry / Preference / Delivery | Verified duration, reversal, category, event, result                         |

**DA-CD-01 — conceptual domain class relationships**

```mermaid
classDiagram
 class Flight
 class CabinConfiguration
 class Seat
 class Booking
 class Account
 class GateObservation
 class LoyaltyEntry
 class Ticket
 CabinConfiguration "1" --> "1..*" Seat
 Flight "*" --> "1" CabinConfiguration
 Flight "1" --> "*" Booking
 Flight "1" --> "*" GateObservation
 Account "1" --> "*" Booking
 Booking "*" --> "1" Seat
 Booking "1" --> "0..1" Ticket
 Booking "1" --> "*" LoyaltyEntry
```

See [data model](DATA_MODEL.md) for existing records and more proposed entities. Requests remain distinct from bookings.

### 4.4 Dynamic model

**DA-STM-01 — proposed lifecycle** (observation availability is orthogonal; a disconnect can occur in any phase and does not complete a flight).

```mermaid
stateDiagram-v2
 [*] --> Observed
 Observed --> Boarding
 Boarding --> Pushback
 Pushback --> TaxiOut
 TaxiOut --> Takeoff
 Takeoff --> Climb
 Climb --> Cruise
 Cruise --> Descent
 Descent --> Approach
 Approach --> Landing
 Landing --> TaxiIn
 TaxiIn --> Arrived
 Arrived --> Completed: Verified evidence
 Observed --> Review: Uncertain identity
 Cruise --> Review: Disconnect
 Review --> Observed: Reconcile identity
 Review --> Completed: Verified evidence
 Review --> Cancelled: Authorized outcome
 Completed --> [*]
 Cancelled --> [*]
```

Observed steps may be skipped by telemetry; reconciliation rules and exact transition guards await design approval. The review examples are not exhaustive.

**DA-STM-02 — booking**

```mermaid
stateDiagram-v2
 [*] --> Selecting
 Selecting --> Reviewing
 Reviewing --> Submitting
 Submitting --> Confirmed: Atomic success
 Submitting --> Selecting: Seat conflict
 Submitting --> Uncertain: Response lost
 Uncertain --> Submitting: Same operation
 Submitting --> Closed: Ineligible
 Confirmed --> Completed: Verified flight
 Confirmed --> Cancelled: Future policy only
 Completed --> [*]
 Cancelled --> [*]
 Closed --> [*]
```

**DA-SQD-01 — reserve seat (UC-06)**

```mermaid
sequenceDiagram
 actor P as Passenger
 participant UI as Booking UI
 participant S as Trusted service
 participant D as Persistent store
 P->>UI: Confirm details
 UI->>S: Submit operation
 S->>D: Atomic eligibility and seat check
 alt Seat free and eligible
 D-->>S: Committed booking
 S-->>UI: Confirmed reference
 UI-->>P: Display ticket
 else Conflict or closed
 D-->>S: Rejected
 S-->>UI: Recoverable error
 UI-->>P: Return to selection or closed
 end
```

**DA-SQD-02 — verified completion (UC-09)**

```mermaid
sequenceDiagram
 participant F as Flight lifecycle
 participant L as Loyalty service
 participant D as Ledger store
 participant R as Read projection
 F->>L: Verified completion
 L->>D: Unique eligible credit
 alt First valid credit
 D-->>L: Committed
 L->>R: Recompute totals and tier
 else Duplicate or invalid
 D-->>L: No additional credit
 end
```

**DA-SQD-03 — gate change (UC-12/15)**

```mermaid
sequenceDiagram
 actor A as Admin
 participant G as Gate service
 participant D as Store
 participant N as Dispatcher
 A->>G: Assign planned or confirm actual
 G->>D: Validate, persist and audit
 D-->>G: Change committed
 G->>N: Eligible gate-change event
 N->>D: Preferences and deduplication
 N-->>A: Delivery status recorded
```

### 4.5 User interface model and navigation

```mermaid
flowchart TD
 H["Home"] --> F["Flights"]
 H --> E["Explore"]
 H --> S["SkyClub"]
 H --> A["Account"]
 F --> B["Cabin and booking"]
 B --> T["Confirmation and ticket"]
 E --> FL["Fleet"]
 E --> DE["Destinations"]
 E --> R["Resources"]
 A --> J["Journeys and tickets"]
 A --> N["Preferences"]
 A --> AD["Authorized admin"]
 H --> C["About and contact"]
 C --> Q["Existing request service"]
```

The navigation structure is a proposal; the exact aliases and redirects require phase-zero implementation. Authentication gates private routes; it is not an authorization substitute.

| Mockup ID | Screen / use case                                    | Visual source                                                                                            |
| --------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| DA-MU-01  | Multipage shell / UC-01                              | [Desktop](mockups/previews/site-structure-1440.png), [mobile](mockups/previews/site-structure-390.png)   |
| DA-MU-02  | Live flight and phase variants / UC-02, 11           | [Live](mockups/passenger-experience.html#flights), [state sheet](mockups/workflow-states.html)           |
| DA-MU-03  | Class/seat selection / UC-05                         | [Cabin concept](mockups/passenger-experience.html#booking)                                               |
| DA-MU-04  | Booking steps and recoverable seat error / UC-05, 06 | [Booking walkthrough](mockups/booking-walkthrough.html)                                                  |
| DA-MU-05  | Review / confirmed ticket / UC-06, 07                | [Booking walkthrough](mockups/booking-walkthrough.html), [workflow states](mockups/workflow-states.html) |
| DA-MU-06  | Account, history and loyalty / UC-07–09              | [Passenger account](mockups/passenger-experience.html#account)                                           |
| DA-MU-07  | Ranking / UC-10                                      | [SkyClub concept](mockups/passenger-experience.html#account)                                             |
| DA-MU-08  | Admin gate and manifest / UC-11–13                   | [Workflow states](mockups/workflow-states.html)                                                          |
| DA-MU-09  | Preferences / UC-14, 15                              | [Workflow states](mockups/workflow-states.html)                                                          |

**DA-MU-01 — desktop structure**

![Multipage shell preview](mockups/previews/site-structure-1440.png)

**DA-MU-02/03/06/07 — flight, cabin, account and public ranking**

![Passenger and live flight concept](mockups/previews/passenger-experience-1440.png)

**DA-MU-04/05 — booking walkthrough**

![Booking step walkthrough](mockups/previews/booking-walkthrough-1440.png)

[Mobile version](mockups/previews/booking-walkthrough-390.png).

**DA-MU-08/09 — administrative and exception states**

![Workflow state concept](mockups/previews/workflow-states-1440.png)

All figures are original static design concepts using fictional data; they are not deployed screens or an approved aircraft configuration. See [visual index](mockups/README.md), [design system](DESIGN_SYSTEM.md) and [accessibility](ACCESSIBILITY_SPEC.md) for the responsive review and nonvisual requirements.

## 5. Open decisions

Aircraft substitution policy, a stand dataset for flights followed without the collector, a notice that booking has opened (needs a change of the privacy policy), ticket by email, licensed aircraft photos. The other earlier questions are answered in the [decision register](DECISION_REGISTER.md).

## 6. Glossary

| Term                | Meaning                                                                           |
| ------------------- | --------------------------------------------------------------------------------- |
| CID                 | VATSIM member identifier                                                          |
| METAR               | Observed airport weather report, not necessarily simulator weather                |
| COM                 | Pilot radio; known tuned frequency does not establish speech                      |
| Gate / stand        | Parking location; planned assignment and actual occupancy are distinct            |
| PWA                 | Installable web experience with manifest and service worker                       |
| Idempotency         | Repeat of same logical action has no extra effect                                 |
| Verified completion | Trusted or authorized evidence sufficient for flight credit; exact policy pending |
| Cabin configuration | Versioned layout and attributes for a specific aircraft variant/configuration     |
| AS-IS / TO-BE       | Existing implementation evidence / proposed target behavior                       |
