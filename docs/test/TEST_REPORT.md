# Baseline test report

Reference: DA-TR · Version: 0.1.0 · Status: Review draft  
Evidence date: 2026-12-19/20. Documentation head tested by CI: 1405bea205ea46952e45bb8737b363bb828083e9.

| Check                                | Result | Evidence                                                                                   |
| ------------------------------------ | ------ | ------------------------------------------------------------------------------------------ |
| Code checks, including npm run check | Pass   | [GitHub Actions 401](https://github.com/Denis7Kom/denis-aviation/actions/runs/50552414507) |
| Firestore rules in isolated emulator | Pass   | Same run, firestore-rules job                                                              |
| Request service checks               | Pass   | Same run, request-service job                                                              |
| CodeQL                               | Pass   | [GitHub Actions 32](https://github.com/Denis7Kom/denis-aviation/actions/runs/50552414477)  |
| Dependency review                    | Pass   | [GitHub Actions 17](https://github.com/Denis7Kom/denis-aviation/actions/runs/50552414459)  |
| Release smoke                        | Pass   | [GitHub Actions 32](https://github.com/Denis7Kom/denis-aviation/actions/runs/50552414467)  |

These results apply only to the stated head. They supersede the earlier documentation formatting failure on that branch. Current head results are recorded in the PR after the new commit. No live Firebase/Cloudflare/Telegram or production browser tests were executed in this audit. User-reported Telegram failure #66 and browser-push issues #47–51 remain open. No future TCS or production accessibility case is accepted as passed.

## Documentation validation

Relative file references and exact committed contents were checked for the previous head. Re-run checks on the final review head. Static mockup results are recorded separately from deployed behavior.

## Static design artifacts — 2026-12-20

Local independent preview tools were installed outside the project; no project dependency or lockfile changed. Chromium 158.0.8127.0 and axe-core 4.14.1 inspected the three HTML documentation mockups at 320, 390, 768 and 1440 CSS px (12 combinations).

| Check                                                     | Result                                                                     |
| --------------------------------------------------------- | -------------------------------------------------------------------------- |
| Page load and JavaScript errors                           | 12/12 pages loaded; no page errors observed                                |
| Document horizontal overflow                              | 12/12 no overflow                                                          |
| Local fragment navigation targets                         | 12/12 present                                                              |
| Axe scan of WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tagged rules | 12/12 zero reported violations                                             |
| Screenshot review                                         | Desktop/mobile previews captured; representative screens visually reviewed |
| Mermaid diagrams                                          | 16/16 parsed and rendered using Mermaid 13.0.0                             |

See [mockup previews](../mockups/README.md). These scans cover static English concepts only; they do not prove accessibility conformance, translated UI behavior, authenticated workflows, real device support, or any production integration. Manual assistive-technology and WCAG checks remain future acceptance work under A11Y-01–10.

The completeness review corrected the illustrative fleet labels to match the actual renderer catalog; all twelve static viewport combinations and updated desktop/mobile previews were rechecked. Three additional diagrams were parsed and rendered. The earlier complete documentation head ae7a61c passed all four GitHub Actions workflows; the final review head is verified separately in PR #65.

## Formal content revision (2026-12-20)

The four static concepts were checked at 320, 390, 768 and 1440 CSS px: 16/16 page loads without page errors or document overflow; local fragment targets present; zero axe violations reported by the selected WCAG rules. The booking walkthrough now includes class, seat, details, review, pending/conflict and ticket screens. Desktop and mobile captures are attached to the RAD.

Mermaid parse and rendering result: 37/37 diagrams across the documentation.

This evidence is limited to documentation artifacts. The detailed test frames in the TCS remain unexecuted against future functionality; CI evidence for the new commit must be recorded separately.

## Issue #67 — multipage acceptance — 2026-12-20

Local acceptance used Microsoft Edge 158 on Windows with a fresh browser profile and a static server mounted at `/denis-aviation/`. Checks exercised a desktop viewport and mobile viewport emulation. Firebase SDK network access was blocked in the browser fixture.

| Scenario   | Evidence                                                                                                                                                                                                                                                                                                                               | Limits                                                                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| TCS-REG-01 | Direct directory and index URLs, legacy anchors with and without a query string, browser back/forward and locale persistence. RU/EN/IT controls and keyboard focus return worked at 320 CSS px. Static checks covered all published pages and local asset URLs.                                                                        | Production Pages and a persistent signed-in Google session require deployed acceptance.                                         |
| TCS-REG-02 | Fleet selection from the logbook and console, landing gear, flight challenge entry, airport list selection, gallery folder, image display, dialog focus restoration, resources and contact. Geometry, rendering, controls and simulation passed the existing automated suites. Layout checks covered 320, 390, 768 and desktop widths. | GPU/device coverage is limited to the browser fixture and the renderer tests.                                                   |
| TCS-REG-03 | Existing automated mocks passed for request submission and cancellation, account switching, chat, administration and status. Browser loaded the direct request URL and its site navigation.                                                                                                                                            | End-to-end requests with authorized Google users and an admin on a deployed test environment remain pending.                    |
| TCS-REG-04 | A direct nested URL registered the worker for the project scope. Verified a waiting worker, activation after leaving the last controlled page, old public cache removal, offline directory and index loads, and online recovery. Request HTML was absent from the public cache.                                                        | This was browser-based verification without an installed OS shortcut. Native iOS and Android install and update remain pending. |

Accessibility checks covered navigation landmarks and names, keyboard Escape and focus restoration, preserved controls, locale changes, mobile reflow and emulated reduced motion. Edge cancelled some optional native transitions and completed navigation. Screen readers, contrast measurements, text-spacing overrides and a full accessibility audit remain pending.

## Issue #70 — VATSIM live flight and weather — 2026-12-20

- TCS-LIVE-01: isolated Edge 158 at the GitHub Pages project path exercised a matching pilot, fresh offline feed, stale feed and unavailable source. The panel was checked in RU/EN/IT and at 320 CSS px. The recorded pilot-time snapshot remained readable with the local server offline while the service worker was controlling the page.
- TCS-LIVE-03: fixture tests covered matching and duplicate audio callsigns, allowed frequencies and empty inputs. Edge rendered the verified audio frequency without a COM channel when the fixture supplied no channel mapping. Production checks did not observe the owner online, so actual in-flight audio remains unverified.
- TCS-WX-01: tests covered departure, takeoff, climb, descent, parked arrival, diversion, go-around, report age and UTC month rollover. Edge rendered a synthetic departure METAR with negative temperature and snow. Airport phase estimates use the coordinates in the existing airport catalog. Weather can be unavailable for an unknown airport, an unobserved phase or ambiguous telemetry.
- The owner authorized configuration of the VATSIM CID. The official history snapshot contains only a total, session count and time of retrieval. The [source review](../LIVE_FLIGHT_SOURCE_REVIEW.md) records the VATSIM response and the calculation. The native mobile PWA and a complete flight followed on the deployed site remain outside the test evidence.

## Issue #72 — flight lifecycle and gates

- TCS-LIVE-02: deterministic fixtures covered estimated pushback after 30 minutes of stationary network evidence, simulator-reported pushback, first forward taxi movement, reconnect with stable identity, and a disconnected flight that stayed uncertain after the observation gap. The displayed estimate never enters the trusted eligibility function.
- TCS-GATE-01 and 02: fixtures exercised departure during pushback, departure gate hidden at taxi-out, planned arrival visibility from climb, diversion, parking evidence and unique versus ambiguous scenery matches. Edge 158 verified the estimated label, trusted gate during pushback, taxi-out suppression, Italian localization, 320 CSS px and a hidden admin section for a guest.
- Firestore emulator fixtures covered access, atomic current/archive updates, immutable gate audit, denied premature actual assignment and closing an uncertain flight without completion. The broader Windows emulator suite encountered the previously observed `UNKNOWN` result for an existing request-policy fixture. CI uses the Linux emulator job to verify the whole suite.
- The x64 reader compiled against the installed MSFS 2020 SDK 0.24.5. No running simulator session was available for a real GSX pushback or a live scenery stand match. Production rules were not applied.

## Issue #68 — cabin map acceptance

The eight [approved layouts](../CABIN_LAYOUTS_DESIGN.md) passed TCS-BOOK-01 and DA-TF-BOOK-01-B in the automated unit suite and a local Microsoft Edge fixture mounted at the GitHub Pages project path.

- Unit coverage verifies every configured type alias, carrier-independent selection, retention of the reported aircraft type, unsupported type handling, each class capacity, unique seat IDs, attributes, wings and WC rows.
- Browser fixtures loaded all eight layouts. Tests verified keyboard traversal and seat details, a 320 CSS px touch selection, class filtering, RU/EN/IT labels, the unavailable and offline states, and no document-level horizontal overflow.
- The service worker precached the updated Home assets. The local browser reloaded the Home shell offline. Native device, screen-reader and live-network flight verification are outside this fixture.

## Issue #74 — reservation development

- `npm ci` and `npm run check` passed on the local branch. The new booking fixture covers a two-account same-seat race, account uniqueness, ticket owner isolation, an idempotent retry after taxi-out, and a server-calculated fare with full discount.
- The booking UI and API route have been built. The public configuration leaves the API URL unset until an authorized service deployment and live acceptance. The production Firestore rules have not been changed.
- The Firestore security fixture now checks that guest, passenger and owner browser identities are denied direct booking record access. The full rules suite still needs the Linux CI job.
- Local Edge acceptance covered class, seat, passenger details, review and ticket, occupied seats, RU/EN/IT, 320 CSS px and owner data removal with a fixture API. An adapter fixture covered the removal marker, ticket/contact deletion and retained anonymous seat locks.
- The Linux Firestore emulator CI job passed real REST transactions for competing bookings, idempotent retry, private ticket access and passenger data removal on cac0052. Final provider configuration and a live flight remain deployment acceptance work.

## Issue #71 — account and SkyClub development

- `npm ci` and `npm run check` passed on the issue branch after adding account, ledger and timing fixtures. The domain fixture verifies full block time, one credit across repeated requests, two-account isolation, reversal, correction, missing evidence, actual diversion arrival and every tier boundary.
- The Firestore security fixture now denies browser identities direct reads and writes to profile, journey, ledger and reference-index paths. The transaction fixture exercises credit, repeat reconciliation and deletion against an isolated emulator; the Linux CI job is required for its result.
- `npm run test:firestore-rules` could not start locally because Bash is unavailable on this Windows environment. The in-app browser could not reach the local fixture server, so RU/EN/IT visual, 320 CSS px, keyboard and account-switch browser acceptance remain unverified. A real complete MSFS 2020 + GSX flight also remains unverified.

## Issue #83 — manual arrival completion

- TCS-GATE-02 (DA-FR-105, DA-FR-118): the new `tests/flight-admin.cjs` exercises the actual gate-form submission handler with an in-memory Firestore adapter. Before the fix, the regression assertion failed because both completion updates omitted `blockOnAt`. After the fix, the handler uses the existing stationary telemetry timestamp for both current and history records and preserves the gate assignment and audit write.
- Stale or missing telemetry, a missing history record and a submission without an actual gate are covered. Invalid completion evidence does not commit writes in the adapter. The test does not claim that a real Firestore transaction or live simulator session was executed.
- Local `npm ci` (using a writable temporary cache) and `npm run check` passed. No Firestore rules, cloud configuration, reservation workflow or SkyClub policy were changed. Deployed manual arrival and the Firestore emulator remain separate acceptance checks.

## Issue #84 — passenger data removal consistency

- TCS-BOOK-03 and DA-NFR-005: the isolated removal fixture verifies exclusive removal ownership, safe recovery after an interrupted request, conditional atomic writes, and retention of anonymized occupied-seat records. It uses synthetic records and does not access a deployed database.
- `npm ci` and `npm run check` passed locally. The pinned Firestore v1.19.8 emulator passed `npm run test:firestore-rules`, including the existing real REST reservation, retry, private ticket and data removal test. The emulator uses the demo project, not the production database.
- The service keeps the existing removal and retention policy; no change to Firestore rules, IAM, booking UI, cloud configuration or deployment. Production acceptance of the updated service remains unverified.

## Issue #290 — the collector through whole flights (2026-12-28)

- TCS-TRACK-07: `tests/flight-collector.cjs` failed before the fix. At 460 kt the feed was more than 5 nm behind, the flight became uncertain and lost its reliable timing. It passes after the fix.
- Measured age of the positions in the public feed at the moment of reading: 24–39 s.
- On the owner's computer the reader compiled with the installed MSFS 2020 SDK. Without a running simulator it ended with its message and code 1.
- Not executed: a real flight with MSFS 2020 and GSX. The stands of a real scenery and the pushback signal of the installed GSX version remain unconfirmed.

## Issue #291 — cabins and published services (2026-12-28)

- TCS-BOOK-13: the page of tickets drew all 59 supported aircraft codes in Chromium at 1440 and 390 px, 11,715 seats at each width. Every seat of the data was drawn inside the aircraft, no two seats overlapped, the first, middle and last seat of each deck could be chosen, the page had no horizontal overflow and no script errors. The answers of the service were substituted.
- In one picture of the VATSIM feed (28 December, 1,444 flight plans) 87 % of the plans had a type with a cabin. The most frequent types without one: GLEX, A343, A346, MD11, B752. For them the page says that the aircraft is not supported and sells no ticket.
- The published Firestore rules match `firestore.rules` by SHA-256 after their publication on 28 December. Anonymous reads: `liveFlight/current` allowed; bookings, flight history, tracker, manual flight data and the administrator's log refused.
- Not executed: a purchase with a real account on a real flight.

## Issue #417 — palette, contrast and measurements (2026-12-29)

- TCS-COLOUR-01: every declaration of nine style sheets was compared with main at 4193e11. Selectors, properties and opacity are equal; the largest colour difference is ΔE00 2.5. Full-page pictures of ten pages at 1440 and 390 px were compared with 4.38.1 before the contrast and phone fixes: equal sizes, and the largest difference of a pixel is 4.8, where layers add up. After #416 they were compared with main at 4193e11 again: the sizes differ only where the fixes change them on purpose.
- TCS-COLOUR-02 and TCS-FIT-01: see the [accessibility specification](../ACCESSIBILITY_SPEC.md).
- `style.css` grew from 46 to 47.6 KB as sent (gzip).

Globe on the owner's computer (RTX 3060 Laptop, live 4.38.1): the script takes 0.8 ms of a frame while the globe turns, 1.3 ms at most. A frame with the work of the video card takes 2.9 ms; 60 frames a second leave 16.7 ms, 144 leave 6.9 ms. The browser pane was hidden and slowed its frames, so the number of frames on the screen is not confirmed.

Script work per frame while each page scrolls, same computer, milliseconds:

| Page                     | Median | 95 % | Largest |
| ------------------------ | ------ | ---- | ------- |
| Home                     | 0      | 0.4  | 0.9     |
| Flights                  | 0      | 0.1  | 0.2     |
| Hangar                   | 0.1    | 1.5  | 2.1     |
| Routes                   | 0.7    | 1.6  | 2.0     |
| Game                     | 0      | 1.4  | 2.5     |
| Pilot, cabinet, requests | 0      | 0.1  | 0.2     |

Lighthouse, mobile, this branch after #416, local server with gzip, no video card, one run each (Hangar: five), the services closed:

| Page     | Score | Largest text or picture, s | Blocking, ms | Layout shift |
| -------- | ----- | -------------------------- | ------------ | ------------ |
| Home     | 97    | 2.5                        | 0            | 0.009        |
| Flights  | 100   | 1.4                        | 0            | 0            |
| Hangar   | 66–92 | 1.2–5.1                    | 315–555      | 0.004        |
| Routes   | 78    | 2.7                        | 775          | 0            |
| Game     | 93    | 3.1                        | 48           | 0.011        |
| Pilot    | 100   | 1.5                        | 0            | 0.016        |
| Cabinet  | 99    | 1.4                        | 0            | 0.053        |
| Requests | 100   | 1.5                        | 33           | 0            |

Hangar and Routes draw in three dimensions, which the processor did here in place of a video card. One run differs from another by several points, in Hangar by up to 26. The layout shift of Home was up to 0.138 before the fix. A real phone was not measured.

## Issue #495 — cabin drawing and seat refresh (2026-12-30)

- TCS-BOOK-11/13/14: a dimension-only fit calculation agrees with the full drawing for 224 cases across twelve cabin templates, widths, orientations and pointer sizes. A separate local comparison with the previous main (a24ff8c) returned identical SVG, seat data and dimensions in all 224 cases.
- Unchanged seat refresh has zero DOM writes in the instrumented seat-button test; changed selection, occupied/named/free states, manifest and hangar modes, and newly built buttons are covered. This is a mock of the DOM writes, not a browser timing.
- Local Node 24.24 geometry-only measurement, width 1326 px, 60 iterations after warmup, median: A321 1.95 → 0.93 ms, A388 3.48 → 1.63 ms, B748 3.10 → 1.28 ms. No browser DOM construction, GPU, frame timing or real phone is measured here. No new claim about first-render latency in production.

## Issue #525 — completed-flight credit recovery (2026-12-31)

- Local synthetic booking-world regression initially reproduced a lost credit after ten failed attempts, then passed after preserving the pending job. Another completed flight progressed; after the store recovered there was one credit, removal preserved the observed id, and owner reversal remained possible. A pre-upgrade discarded job was restored on removal.
- Targeted `tests/credit-recovery.cjs`, `tests/network-tracker.cjs`, `tests/admin-gates-completion.cjs`, `tests/lost-flights.cjs`, `tests/flight-schedule.cjs`, and `tests/booking.cjs` are exercised locally. No production data was modified; live Worker deployment and real-account acceptance remain separate.

## Issue #527 — independent minute jobs (2026-12-31)

Local `tests/minute-resilience.cjs` passed: each stage failure preserves independent work and skips only evidence-dependent tasks. In a synthetic booking-world fixture, VATSIM failure still permits the queued credit and journal entry while an overdue published flight is not cancelled without observation. The error reports only stage names. CPU time and actual deployed Worker operation are not independently measured.

## Issue #530 — consistent public ranking (2026-12-31)

Local synthetic regression initially reproduced a stale projection during a concurrent account change, then passed with the consistent transaction. Failure injection after credit, profile update and owner review preserves authoritative data and a pending refresh; indexed retries restore the correct ranking. Existing account removal, ranking and ledger regressions passed. The pinned Firestore emulator suite passed, including the actual REST transaction and indexed dirty-marker retry. Production data and deployment are not touched.

## Issue #531 — stable passenger name (2026-12-31)

Local synthetic regression initially showed that the first reservation had no durable profile name. The new implementation gives one established name per account, rejects an implicit change, permits an explicit profile rename, preserves ticket snapshots and credited duration, and recovers a successful earlier booking after a rename. Racing first reservations with different names cannot establish two identities. The pinned real Firestore emulator suite passed including first booking profile establishment and refusal of implicit rename. Real-account production acceptance and deployment remain separate.

## Issue #535 — indexed booking lookups (2026-12-31)

The synthetic fixture contains 400 target booking references across 32 flight IDs and 1,000 unrelated booking references. The targeted query returns exactly the active target references (more than 200), never scans unrelated booking history, handles cancelled-only pages, duplicate flight IDs and a deleted cursor, and preserves three-reference credit batches and log passenger counts. Existing owner manifest and credit-recovery cases pass. The pinned real Firestore emulator passed a 280-record REST query fixture including 31 target IDs, more than 200 results, missing cancellation markers and a deleted cursor. Real production read counts and Worker deployment have not been verified.

## Issue #538 — minute task batch tail (2026-12-31)

Instrumented local `tests/minute-read-budget.cjs` passed. A log transaction followed by recording reads six shared documents in two batches instead of ten; if the planner fails the independent fleet and recording stages read four shared documents in two batches instead of ten. A feed outage keeps the log path but removes the unused current-flight read after fleet settlement. Shrinking a live batch preserves indices, unexpected paths still read directly, and failed requests and transactions do not retain stale cached values. Existing network-tracker and minute resilience cases passed. These are counts of synthetic shared document fetches, excluding transactional reads, and not measurements of deployed daily reads or Cloudflare CPU time.

## Issue #541 — Booking Worker diagnostics (2026-12-31)

Local targeted tests passed: build identifier without authentication/database reads; owner-only health with one document read, no data disclosed; an injected real REST adapter HTTP 429 produces the coarse capacity header and preserves the generic 503 body. Unknown codes and raw messages, causes, paths and fixture secrets are excluded from structured warnings. Identity failures are distinct from Firestore failures. The minute job preserves the same prerequisite checks and sanitized thrown stage names; scheduled configuration failure and manual/queued credit recovery are covered. This is a synthetic fault-injection test, not a diagnosis of the current production outage or a deployment verification.

## Issue #544 — credit progress of completed flights (2026-12-31)

The synthetic booking-world test passes a manual completion with two credits and one failed credit; the owner sees actual counts, cooldown and retry timestamp, then all three credits after recovery. Reversal remains distinct, the same account on two aliases counts once, and cancelled, missing and unrelated references do not count. A 220-account fixture verifies index pagination. Guest/passenger denial and the absence of writes on inspection are checked. The actual planner component in a minimal DOM fixture checks localized status and labelled button, prevents overlapping requests, ignores a previous session's response and makes no added reads on routine refresh. Live authenticated browser acceptance, provider read totals and production deployment remain unverified.

## Issue #550 — prospective cabin policy (2026-12-31)

The booking and prebooking fixtures exercise policy 2.13 on a new ticket, cached 2.12 clients, older opt-in and unnamed seats, missing account references, hidden passengers, access by a guest or non-ticket holder, revocation and terminal completion. They verify the exact per-ticket marker through aircraft replacement and that updating account consent does not upgrade an older ticket. A synthetic browser fixture checks the seat initials, full allowed display name, seat/class on hover, focus and press, and clearing a previously visible name when the refreshed response suppresses it. Local Chromium could not start because its executable was missing; browser CI is required. No live booking, production data changes or Worker deployment.

## Issue #488 — one flight ticket action (2026-12-31)

The ownership fixture covers guest and account transitions, cancelled tickets, stale replies, failure/recovery, partial connections and observed-flight aliases. The current-card action independently checks the exact prefile identity before using an availability ID, renders one buy/my-ticket/check action, suppresses duplicate purchases during pending work, uses a neutral direct link if account ownership is not established, and keeps the existing ticket disclosure on demand. The browser fixture exercises the same actual anchor through purchase, owned, loading, fallback and closed states. No new polling or production data changes; authenticated live-site acceptance remains pending.

## Issue #556 — matching boarding-pass city typography (2026-12-31)

The booking form uses one uppercase, upright monospace style for both cities. The issued wide/tall SVG and PDF source share equal city rendering options, preserving the existing right alignment and text fitting. The boarding-pass fixture checks London/Moscow in all three languages and both screen layouts plus the PDF-sized outlined SVG. The isolated browser fixture compares computed preview font properties and issued SVG text, then exercises the actual SVG-to-JPEG-to-PDF download with synthetic data. Existing PDF, ticket, reference and PWA cache checks remain. No production data change or live authenticated acceptance.

## Issue #559 — destination vote display shares (2026-12-31)

The vote fixture checks the shared projection with no votes, 1/1/1, 1/1/4, six equal shares, zeros, near ties and large safe integer counts, and 500 deterministic distributions across two to six destinations and RU/EN/IT. Nonzero valid counts allocate exactly 100 settled percentage points, each a floor or ceiling of its exact share. Equal remainders use the original order; winners are based only on the unmodified counts. No voting service, actual account votes or cloud changes.

## Issue #562 — event times across UTC midnight (2026-12-31)

The VATSIM event fixture checks same-day ranges, an end exactly at midnight, next-day markers, ongoing overnight events grouped under today, explicit multi-day ends over New Year, and conversion of source UTC offsets. The time formatter runs in Russian, English and Italian without any additional feed reads or changes to event IDs, links or actual timestamps. Existing sorting/filtering tests remain. No production service changes.

## Issue #565 — city labels for LEMG and GMMX (2026-12-31)

The airport lookup fixture checks RU/EN/IT names, shared place labels, vote rows and generated boarding-pass facts for Málaga (LEMG) and Marrakech (GMMX). Both already have coordinates; neither is added to the pilot's flown-airport log. The unknown-airport fallback is unchanged. Location indicators and served cities confirmed using [ENAIRE AIP LEMG](https://aip.enaire.es/AIP/contenido_AMDT/LE_Amdt_A_2026_11_AD_2_LEMG_en.html) and [ONDA GMMX](https://www.onda.ma/en/Liste-des-aeroports/Marrakech-M%C3%A9nara-Airport). No live vote or production data change.

## Issue #568 — distinguish selected route actions (2026-12-31)

The three selected logbook buttons retain their visible action, route index and pressed state. Each accessible name references its existing localized action and city-pair text, so language changes update both without a separate translation. The source and built-page regression verifies the local references are unique, within the intended flight and consistent with the three recorded routes in RU/EN/IT. No changes to route data, timing, layout or replay logic. This is markup evidence, not a manual screen-reader conformance result.

## Issue #571 — ticket guide numbering (2026-12-31)

The three ordered purchase steps keep their native list, headings, translated descriptions and numbered visual discs. The CSS counter now belongs to a decorative child with `aria-hidden="true"`, rather than the list item. Source and built-page tests verify all three hidden discs and retained RU/EN/IT text. The isolated browser fixture verifies the disc size, counter and intact step text. This does not claim a manual screen-reader test. No booking logic or policy changes.

## Issue #574 — type catalog and interactive hangar count (2026-12-31)

The catalog contains 20 distinct owner-provided captions, while the renderer stores ten persistent models of which two are replaced and eight are selectable. The home tile explicitly names the catalog and its link says eight 3D models; the hangar heading describes the eight 3D models in all three languages. The regression checks count consistency with the real source arrays and rendered buttons. No aircraft data, route history, renderer logic or geometry changes, and no claim that the 20 captions are independently verified flights.
