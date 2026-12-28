# Future feature: VATSIM Live & Virtual Passenger Experience

Status: proposal only; not approved for implementation. No production code changes.

## Live integration

Use the owner's VATSIM CID to identify pilot sessions. Investigate official VATSIM public data feed and permitted statistics endpoints for cumulative pilot hours, current connection and flight plan. Verify API fields, terms, rate limits and authentication before implementation. Keep last known statistics and timestamp offline; distinguish stale data and outages from offline. Display a green online indicator, with reduced-motion support. Place live flight panel after existing flight statistics. Show callsign, aircraft type, origin/destination, route, position, altitude, speed, heading, connection time and available telemetry. Derive estimated duration, ETA, progress and phases only when sufficient data exists; label estimates. Registration and aircraft photos require a verified registration and a separately licensed image source; no assumed registration or scraping.

## Flight lifecycle

Proposed states: offline, online, boarding/departing, taxiing, climbing, cruising, descending, arriving, completed, cancelled. VATSIM may not provide these phases directly; investigate inference and admin overrides. Open booking only during approved pre-departure phases, close before takeoff. Reconnection must not duplicate flights. Do not equate disconnect with successful arrival.

## Virtual passenger booking

Place booking below live status. Select Economy, Business or First when available, then seat from aircraft-specific configurable cabin maps (B737, A320, A330, A350, B777, B787; distinguish variants and airline configurations). Collect minimum necessary account/contact information. Show fictional fare struck through, 100% discount labelled 'Compliments of Denis', total EUR 0. No payment processing or real travel entitlement. Generate unique virtual booking reference and ticket; store in account, optionally email/PDF. Clearly mark simulation-only. Account history shows booked, completed and cancelled flights separately; count flown miles/hours only for completed flights.

## Administration

Show passenger manifest, occupied/available seats, class load factors, booking timestamps, booking owners, cancellations and manual opening/closing controls. Restrict personal information to authorized administrators and respective passengers.

## Architecture and security

Evaluate existing Firebase/auth infrastructure before selecting backend. GitHub Pages is static; trusted backend must enforce booking eligibility and atomic unique flight+seat reservation, idempotency, access control, input validation, rate limiting, server timestamps, and audit logs. Never expose privileged API credentials. Define retention/deletion policy, privacy notice and email consent where applicable. Use cached VATSIM data and server-side validation; no real payment details. Preserve RU/EN/IT and responsive PWA accessibility. Do not imply airline or VATSIM endorsement.

## Suggested delivery phases

1. Verify official data availability, terms and CID; implement read-only live panel and stats.
2. Define stable flight lifecycle and aircraft cabin configurations.
3. Implement authenticated free booking with concurrency tests and virtual ticket.
4. Add account history, admin manifest and optional email delivery.
5. Optional loyalty, notifications, maps, licensed photos and wallet passes.

## Acceptance criteria

Offline/stale/live states correct; no duplicate flights on reconnect; no double-booked seats under concurrent requests; unsupported classes hidden; booking closes on departure; cancellations not counted as flown; admin and passenger data isolated; no payment; existing functionality unaffected. All implementation details remain proposals pending owner approval.

## Confirmed scope additions (2026-12-19)

These features are approved for inclusion in the future specification, not for immediate production implementation.

### Cabin experience

- Aircraft- and configuration-specific seat attributes: window, aisle, middle, extra legroom, cabin/class, wing position and emergency exit rows. Display filters, legends and seat details before booking.
- Visual cabin zones, wings and exit markers; optional virtual cabin previews using original or licensed assets. Do not imply real-world seat or safety guarantees. Support accessible keyboard navigation and mobile layouts.

### Passenger loyalty and progression

- Award virtual flight hours only for completed eligible booked flights, based on verified flight duration; prevent duplicate credits and reverse invalidated credits. Passenger levels depend on cumulative hours spent aboard, not ticket price or booking count. Level names, thresholds and rewards remain configurable and pending owner approval.
- Add loyalty dashboard, progress to next level, virtual miles/achievements and flight history. Rewards remain virtual, non-monetary and free of payment requirements.
- Add interactive visited-airport map based on completed flights, with airport codes, visit counts and route history; exclude cancelled flights. Define whether origin and destination both count (proposed: both, distinguish departures and arrivals).

### Flight notifications

- Opt-in subscriptions to upcoming flights, booking opening and departure reminders. Evaluate email and PWA web push; allow channel selection, unsubscribe and notification preferences. Prevent duplicate notifications and protect contact data. Upcoming flights require an admin schedule or reliable advance flight data; do not promise advance notice from live VATSIM data alone.

### Additional acceptance criteria

Seat attributes match selected cabin configuration; filters never permit reserved seats; wing/exit markers render correctly; completed flight credits are idempotent; level progression is based on verified hours; visited-airport map excludes cancelled flights; notifications respect consent and unsubscribe. No production changes until explicitly requested.

## Owner-approved refinements (2026-12-19; supersede earlier conflicting proposals)

Documentation only; no production implementation authorized.

### Cabin and fares

- Include Economy, Comfort, Business and First where supported by the selected aircraft configuration. Seat position and comfort are independent attributes. Standard and aisle seats use base fare; window seats carry a small premium, exit-row seats a higher premium, and Extra Legroom is the most expensive seat category within each class. Hide unavailable categories. Proposed configurable multipliers (not owner-approved): 1.00, 1.05, 1.10, 1.20 respectively; proposed maximum applicable premium rather than stacking, pending approval. All fares remain fictional and fully discounted to zero.
- Highlight seats in exit rows, not emergency exits as a standalone legend category. Draw wings without text labels. Draw lavatories at configuration-specific locations and label WC. Standard and Extra Legroom must be distinct; show window and aisle attributes. Preserve aircraft-specific virtual cabin previews.
- RU/EN/IT labels: Стандартное место / Standard Seat / Posto standard; Место у окна / Window Seat / Posto finestrino; Место у прохода / Aisle Seat / Posto corridoio; Место у аварийного выхода / Exit Row Seat / Posto in fila di emergenza; Место с повышенным комфортом (увеличенное пространство для ног) / Extra Legroom / Posto con maggiore spazio per le gambe; WC.

### Approved loyalty thresholds

Use lower-inclusive, upper-exclusive cumulative verified completed flight hours: Explorer [0,1), Bronze [1,4), Silver [4,10), Gold [10,20), Platinum [20,40), Diamond [40,80), Elite [80,infinity). Calculate using unrounded duration. Show tier immediately below profile nickname, including passenger statistics and leaderboard.

- Public Top Passengers: top three by cumulative verified completed flight duration, descending; display nickname, tier and hours only, never contact details. Proposed deterministic tie-breaker pending approval. Respect public-profile privacy preferences.
- Personal statistics: nickname, tier, completed flights, hours, distance, visited airports, countries, longest flight, progress to next tier. World map should use airport pins for airports visited together with Denis on completed booked flights, not all airports Denis has visited. Stylized world map acceptable; no route lines required. Preserve existing notification requirements.

## Live ATC and airport stand information (owner requested)

- Extend Live Flight panel with active pilot radio frequency (COM1 or actual selected radio when reliably available), matched controller callsign, facility name/type, and connection status. Verify VATSIM API availability; if pilot tuned frequency is unavailable, evaluate an opt-in local simulator/client connector. Do not infer actual communication solely from coverage or display speaking/PTT status without verified data. Handle UNICOM, unmatched frequencies, multiple controllers and stale data explicitly.
- Show departure and arrival gate/stand, including remote stands, airport code and status (estimated, planned, confirmed, unknown). Attempt automatic stand identification using reliable airport stand geometry and ground telemetry, with confidence thresholds and stationary-position checks. Do not fabricate an arrival gate before reliable assignment; show TBD if unknown. Preserve actual departure and arrival stands in flight history.
- Admin can manually assign/change/clear departure and arrival gates independently, especially arrival gate before landing. Manual override takes precedence over automatic estimates until explicitly reset to automatic; record actor, timestamp, previous/new values and source. Validate stand against airport data where available, allow legitimate custom stand identifiers. Propagate changes to live panel, passenger tickets/profile and optionally opted-in notifications. Distinguish planned arrival stand from actual parked stand. Localize RU/EN/IT.
- Evaluate airport stand data licensing, coverage and accuracy, and simulator scenery differences before implementation. Add tests for ambiguous stands, missing data, stale telemetry, manual override precedence and unauthorized edits. Documentation only; no production implementation authorized.

## Compact live radio and phase-dependent gate display (owner refinement)

Supersedes earlier conflicting UI proposals. ATC is a small inline strip within Live Flight, not a standalone section. Show COM1 and/or COM2 independently when reliably available and in use, with tuned frequency and optional controller name/callsign. Frequency-only fallback is acceptable; hide unknown radio data. Do not equate tuned frequency with active speech. Show departure gate while parked before departure/boarding; hide during pushback, taxi and takeoff. During airborne phases optionally show known planned arrival gate, explicitly labelled planned; hide if unknown. Hide during landing and arrival taxi; show actual arrival gate once parked. Hide live gate display offline, retain both stands in history. Existing admin manual override, source tracking and validation requirements remain. Documentation only; no production changes.

## Passenger notification refinement

Owner approved gate-change notifications for booked passengers, including departure and arrival gate changes. Proposed additional event matrix: upcoming flight and booking opening for subscribers; booking confirmation, schedule change, departure reminder, flight start, arrival and cancellation for relevant passengers; credited hours and tier upgrades for the individual passenger. Provide opt-in category/channel preferences (email and push), deduplicate events, and suppress routine ATC frequency, telemetry and phase-change noise. Additional event matrix remains a proposal. Documentation only.

## Gate visibility correction (owner approved)

Supersedes conflicting phase visibility rules: retain departure gate throughout pushback. From departure taxi onward (taxi-out, takeoff, climbing, cruising, descending), show planned arrival gate if known, explicitly labelled planned; otherwise hide. Existing landing, taxi-in, parked arrival and offline rules remain unchanged. Documentation only.

## Latest gate visibility refinement (supersedes all previous phase rules)

Show Departure Gate through pushback. Hide gate information during taxi-out and takeoff. Starting at climbing, show Planned Arrival Gate if known and retain it throughout cruise, descent, approach, landing and taxi-in until replaced by actual Arrival Gate. Actual Arrival Gate can be determined automatically from parked aircraft position or explicitly confirmed by administrator. Distinguish manual planned assignment from manual actual confirmation; do not treat a future assignment as actual occupancy. Hide unknown values and live display offline; preserve history and manual override precedence. Documentation only.

## Compact passenger airport weather (owner requested)

Show compact airport weather inline beneath the relevant airport in Live Flight, with condition icon, temperature Celsius and short localized RU/EN/IT description. Departure airport weather during boarding, departing, pushback, taxi-out and takeoff; hide during climbing/cruise; arrival airport weather during descending, approach, landing, taxi-in and arrived-at-gate; hide offline. Use actual airport ICAO and update on diversion. Evaluate official METAR data sources, availability, licensing and caching; distinguish observed real-world weather from simulator weather, show observation time and stale/unavailable status, never invent conditions. Proposed optional details on click: wind, visibility, raw METAR; proposed vector icons with accessible text and day/night variants. No production changes.

## Owner-approved weather and booking experience refinements

Use METAR-derived temperature, precipitation and concise condition icons in the phase-dependent airport weather display. Wind, visibility and raw METAR details are optional, not required. Owner approves visual weather symbols.
Use TCFB-Foundation/taxilux as the interaction/motion reference for virtual passenger booking. Reviewed request-flow.js, booking.js, motion.js and style.css; motion.js includes GSAP ticket(), tear() and takeOff() effects. Adapt the stepwise class selection, seat selection, passenger details, review/confirmation and ticket reveal into Denis Aviation colors and typography. Proposed layered card transitions, ticket assembly, stamp and ticket-stub motion; verify actual TaxiLux browser behavior and asset/license compatibility before reuse. Respect reduced motion, mobile and keyboard access; prevent duplicate submissions; animate confirmed ticket only after successful atomic server reservation, handle errors and retries without losing selections. No payment, fictional fare fully discounted. Documentation only; no production implementation authorized.

## Owner approval: visual design and motion

Owner approves the proposed aviation visual direction and TaxiLux-inspired booking animations, including panel reveal, class-card emphasis, layered step transitions, seat highlighting and fare updates, ticket assembly, discount reveal, confirmed stamp, ticket printing/stub separation and aircraft takeoff finale. Use appropriate existing TaxiLux motion techniques and Denis Aviation design tokens; GSAP timeline, SVG and CSS transforms where useful. Preserve reduced-motion and accessible fallbacks, mobile performance and server-confirmed booking semantics. Exact timing, assets and implementation choices remain subject to testing. Before implementation consolidate all requirements and superseding refinements in this document into a traceable checklist and acceptance tests covering live VATSIM/statistics, ATC, gates, METAR, cabin configurations, free booking/tickets, profiles, loyalty, leaderboard, airport map, notifications, administration, security, localization and PWA regression. Owner approval is for specification/design, not authorization to modify production code.

## Owner-approved immersive passenger terminology

Use natural aviation terminology in passenger-facing UI (Flight, Boarding Pass, E-Ticket, Passenger, Booking, Fare, Miles, Flight History), without repetitive Virtual/Simulation prefixes, prominent watermarks or intrusive disclaimer dialogs. Preserve a concise general simulation disclaimer in the site footer and a discreet non-valid-for-real-travel notice on standalone tickets as proposed placement. Keep free booking and no real travel entitlement unambiguous; avoid implying airline affiliation. Apply consistently across RU/EN/IT. Supersedes earlier conflicting presentation requirements. Documentation only.

## Owner-approved prerequisite: hybrid multipage architecture

Restructure the existing site BEFORE implementing the passenger system. Retain GitHub Pages with physical directory index.html pages and interactive JavaScript modules; no SPA fallback hack required. Proposed approved information architecture: Home (compact overview, statistics, live summary), Flights (live, upcoming, booking, history), Fleet (aircraft, 3D models, cabins), Destinations (hubs and map), SkyClub (loyalty and leaderboard), About, Resources, Contact, Account (profile, tickets, journeys, notifications, settings), Admin; preserve existing request functionality. Group navigation under Home, Flights, Explore, SkyClub, About and account menu, with responsive mobile navigation. Final route details may be refined during implementation.
Use shared build-time components/templates for navbar, footer and reusable UI; common design system, typography, tokens and motion; progressive View Transitions API with fallback and reduced-motion support; lazy loading of heavy assets/maps/3D; per-page code splitting; unified authentication/session across pages; per-page SEO metadata; preserve PWA scope, manifest, service-worker caching, offline behavior and update strategy. Ensure GitHub Pages project-base paths, direct links, legacy anchor migration, back/forward navigation, RU/EN/IT and existing functionality. Enforce admin authorization and data access in trusted backend/rules, not navigation visibility. Test direct navigation, auth persistence, accessibility, mobile, performance, caching and regressions before passenger development. Treat this as phase zero and a release gate. Consolidate all requirements before coding. The speech-transcribed reference to Zendesk may mean design system; external Zendesk integration is not assumed and requires clarification. Documentation only; no production implementation authorized.

## Owner refinements — shared cabin families, pricing and booking (2026-12-20)

These decisions supersede conflicting earlier proposals. Specification only; do not modify production.

- Use eight original top-view cabin templates: Boeing 737, Boeing 777-200, Boeing 777-300, Boeing 787, Airbus A320 (also used for A318/A319), Airbus A321, Airbus A330 and Airbus A350. A380 and B747 are explicitly deferred. One standard fictional seating configuration per template, independent of airline; use real airline seating arrangements as references where permitted, but draw original or appropriately licensed assets without airline branding. Do not copy third-party seat-map artwork merely by removing logos. Keep actual aircraft type in flight data; the cabin UI must not advertise that variants share a template. The standard configuration is illustrative, not an actual carrier-specific seat map. See FLEET for mappings and open layout decisions.
- Select the cabin automatically from the reported aircraft type (intended VATSIM source); normalize the type centrally. No airline-specific configuration selection. Unknown or unsupported types cannot silently fall back to another aircraft. Field availability and exact alias mapping need verification.
- Render numbered seats, boundaries of supported Economy/Comfort/Business/First classes, visual class differentiation by color and accessible text, aisles, labelled WC and unlabelled wings. Galley, bar, lounge and other optional zones are deferred. Seat attributes remain as previously agreed.
- The fictional base fare depends on route distance; use the highest applicable seat multiplier (never stack them), no additional premiums. Standard and aisle use base fare, window < exit row < extra legroom within the same class. The exact distance rate, class coefficients and seat coefficient values remain to be confirmed: earlier numeric values were proposals. All fares receive a 100% discount and total EUR 0; no real payment.
- Booking is allowed during pushback while otherwise eligible; no manual early closure/opening toggle. Proposed explicit transition interpretation: automatic close at start of taxi-out (after pushback), at the latest before takeoff; confirm precise transition if required. Fail closed if eligibility is unknown. One active booking/seat per authenticated account per flight, in addition to exclusive flight+seat reservation.
- Initial release: view the confirmed ticket; no passenger self-service seat change, class change or cancellation. These are future scope. Aircraft substitution after reservations remains undecided (no approved automatic reassignment, cancellation or 24-hour expiry). Preserve stored seat/version and pause affected new booking when compatibility cannot be established; a final substitution workflow requires owner approval.
- Passenger display identity: first and last name OR public nickname. Email is optional; when supplied from the account it is private and not exposed to other passengers. Class and seat are required. No payment, passport, date of birth or postal address is requested. Exact retention/privacy policy still requires approval.

## Owner approval — numeric fare and booking cutoff (2026-12-20)

> Superseded on 2026-12-21 (#89): the fare also counts the filed duration, (great-circle distance (km) × EUR 0.07 + filed minutes × EUR 0.50) × class factor × highest seat factor. The factors in force are in [RAD](RAD.md#34-passenger-booking-business-rules). The text below is the record of the first decision.

Supersedes earlier pending/proposed values. Approved fictional fare = great-circle distance between origin and destination airports (km) × EUR 0.07/km × class factor × highest applicable seat factor. Class factors: Economy 1.00, Comfort 1.50, Business 3.00, First 6.00. Seat factors: Standard/Aisle 1.00, Window 1.05, Exit Row 1.10, Extra Legroom 1.20. No stacking or additional premiums. Apply 100% discount; payable total EUR 0. Distance does not change with actual route deviations. Validate airport coordinate data and rounding in implementation.

Booking automatically closes at the start of taxi-out, immediately after pushback. No manual early closure. Aircraft substitution after reservations remains a deferred decision: no automatic expiry, reassignment or cancellation approved. Owner approves merging the documentation and proceeding issue-by-issue through separate branches, passing checks and PRs referencing Closes #issue. Do not treat unresolved requirements as implemented.
