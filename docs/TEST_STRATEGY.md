# Test Case Specification (TCS) and acceptance scenarios

Reference: DA-TCS · Version: 0.2.54 · Status: Draft · Baseline: 3.11.1 / 60456ea5

This document specifies tests; it is not a test execution report. All future scenarios are **not executed**. Existing implementation claims in [RAD](RAD.md) are based on code inspection, not proof of deployed behavior. Source and precedence for future requirements: [owner refinements](FUTURE_VATSIM_PASSENGER_EXPERIENCE.md). Record environment, commit, configuration, date, operator, result and sanitized evidence for every run. Do not record credentials, tokens or real passenger data.

## Test levels and release gates

- Static checks: install locked dependencies with `npm ci`, then `npm run check`. Record Node version and command output. These do not prove cloud delivery.
- Domain/integration: test lifecycle, booking transactions and loyalty ledger against isolated data. Run `npm run test:firestore-rules` when rules are changed; exercise unauthorized reads and writes.
- Browser: test keyboard, screen reader, mobile and desktop, RU/EN/IT, reduced motion and PWA behavior in supported browser versions. Specify actual devices and browser versions in the result.
- Controlled end-to-end: only with authorized test accounts, a dedicated test flight, sanitized logs and test environment. Record any untested production integration as such.
- Phase-zero gate: direct page links and legacy anchors, shared sign-in, existing requests/chat/admin, fleet/3D, map and offline shell pass before passenger development.
- Release gate: relevant functional, security and regression cases pass; unresolved blockers, external API limits, rollback and cloud deployment status are documented and approved.

## Phase and data display

| ID          | Setup and action                                                                                                                                                                                                                              | Expected result                                                                                                                                                                                                                                                                                                                                                       | Requirements                  |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| TCS-LIVE-01 | Supply live, offline, stale, unavailable and incomplete feed fixtures for the owner's CID.                                                                                                                                                    | Correct distinct state; missing fields hidden; timestamps and estimates labelled; no invented data.                                                                                                                                                                                                                                                                   | DA-FR-101, 102; DA-NFR-006    |
| TCS-LIVE-02 | Reconnect a session, then simulate a disconnect without arrival evidence.                                                                                                                                                                     | No duplicate flight or automatic completed status; authorized review can resolve uncertainty.                                                                                                                                                                                                                                                                         | DA-FR-103                     |
| TCS-LIVE-03 | Test available COM1 and COM2 separately, unmatched frequency, stale feed and absent fields.                                                                                                                                                   | Known frequency and optional controller identity only; no inferred speech; unknown values hidden.                                                                                                                                                                                                                                                                     | DA-FR-104                     |
| TCS-LIVE-04 | Synthetic flight plans: normal, delayed, across midnight, invalid or missing fields, revised plan, lost telemetry, completed flight (#88).                                                                                                    | Planned, estimated and actual arrival stay separate and labelled in UTC; delay uses the first plan; no timestamp is invented; actual arrival comes only from block-on of a completed flight.                                                                                                                                                                          | DA-FR-102, 120                |
| TCS-LIVE-05 | Render a live, offline and stale observation; missing airport; flight phases from at gate to parked; pilot minutes 26678 (#114).                                                                                                              | Live: callsign, departure left, arrival right, progress by phase, no position or connection time; missing airport shows a dash; offline and stale show no route; 26678 minutes show as 444 hours.                                                                                                                                                                     | DA-FR-102, 123                |
| TCS-LIVE-08 | Feed with the owner's pre-filed plan: 3 hours ahead with `DOF`, 1 hour ago, 30 hours ahead, no `DOF`, bad airport, owner also among the pilots, stale feed (#215).                                                                            | Planned flight only for a fresh feed and a plan from 2 hours ago to 24 hours ahead; the live flight wins; no date takes the nearest day; times in UTC.                                                                                                                                                                                                                | DA-FR-152                     |
| TCS-HUB-01  | Open the home page without a flight, with a planned flight, in flight, at the gate, and after the feed stops; open «Билеты» and «Кабинет → Профиль»; look up a wrong and an own ticket reference; remove the data with a test account (#218). | One block in the order status, booking, top three; booking only with a flight, and kept while the feed is stale; no update date; lookup, ticket list and removal only in «Кабинет»; a planned flight offers seats; the callsign stands on its board and the state over the route line; no cabin in the flight card; three metal steps with free places shown as free. | DA-FR-115, 124, 153, 154, 157 |
| TCS-GATE-01 | Step through boarding, pushback, taxi-out, takeoff, climb, cruise, descent, approach, landing and taxi-in with known planned arrival stand.                                                                                                   | Departure gate through pushback; no gate during taxi-out/takeoff; labelled planned arrival gate from climb through taxi-in until actual arrival gate is reliably established or confirmed.                                                                                                                                                                            | DA-FR-105                     |
| TCS-GATE-02 | Vary unknown planned stand, parked position, manual planned assignment, manual actual confirmation, override reset and offline state.                                                                                                         | Unknown gate and offline live gate hidden; planned is never presented as actual; actual is shown only when supported; override provenance and history preserved.                                                                                                                                                                                                      | DA-FR-105, 118                |
| TCS-WX-01   | Decode reports with wind, gusts, variable and calm wind, metric and mile visibility, CAVOK, clouds, pressure in hPa and inches, snow; a stale, foreign and missing report; read both airports of a planned and a live flight (#227).          | Values in m/s, metres and hPa exactly as reported, unknown values absent; stale, foreign and missing reports give no entry; both airports are collapsed and speak in words, no METAR code on the page.                                                                                                                                                                | DA-FR-106; DA-NFR-006         |

## Booking and passenger experience

| ID           | Setup and action                                                                                                                                                                                                                                                                                                           | Expected result                                                                                                                                                                                                                                                                                                              | Requirements                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| TCS-BOOK-01  | Map reported aircraft types to each supported family and press seats of each cabin on the scheme; traverse by keyboard and touch.                                                                                                                                                                                          | Only configured classes/seats offered; seat attributes, wing and WC are consistent with that configuration; disabled and selected states are accessible.                                                                                                                                                                     | DA-FR-107, 108; DA-NFR-001                                    |
| TCS-BOOK-02  | Try booking during boarding/pushback, at taxi-out boundary, takeoff, cancelled and uncertain flight; attempt manual toggle.                                                                                                                                                                                                | Trusted service permits only eligible states; a stale client cannot bypass the server. Pushback eligible, no manual toggle; automatic closure at start of taxi-out.                                                                                                                                                          | DA-FR-109; DA-NFR-003                                         |
| TCS-BOOK-03  | Two accounts reserve same seat concurrently; same account reserves different seats; retry after timeout.                                                                                                                                                                                                                   | At most one successful active reservation; retried submission is idempotent and does not create another booking or charge.                                                                                                                                                                                                   | DA-FR-109; DA-NFR-005                                         |
| TCS-BOOK-04  | Select standard, aisle, window, exit-row and extra-legroom seats; review fare and submit manipulated client values.                                                                                                                                                                                                        | Correct approved pricing policy applied by trusted service; fictional amount fully discounted to zero. Distance-based fare, max applicable premium only; approved distance/rate/class/seat values in RAD; no payment collected.                                                                                              | DA-FR-110; DA-NFR-003, 008                                    |
| TCS-BOOK-05  | Complete booking and repeat after an error; access ticket as owner and a different user.                                                                                                                                                                                                                                   | Confirmation animation follows successful reservation; retry preserves selections; unique reference and ticket saved to owner; other user cannot read it. Ticket carries discreet simulation notice.                                                                                                                         | DA-FR-111, 112; DA-NFR-004                                    |
| TCS-BOOK-06  | Run booking flow with reduced motion, narrow viewport, keyboard and all three locales.                                                                                                                                                                                                                                     | All steps remain understandable and operable without motion; errors and focus are clear; translations preserve meaning.                                                                                                                                                                                                      | DA-FR-112; DA-NFR-001, 002                                    |
| TCS-LOYAL-06 | Rank passengers with equal and different hours, with and without a nickname, after a reversal, a correction, a new credit and data removal; read the public list (#73).                                                                                                                                                    | At most three entries; hours descending, equal hours by the earlier achiever, then account identifier; only nickname, tier and hours are returned; unlisted without a nickname or a credited journey; changes and removal are reflected; the response contains no identifier or contact data.                                | DA-FR-115; DA-NFR-004                                         |
| TCS-BOOK-08  | Recover own tickets after a reload, after a lost confirmation and after a repeated booking attempt; sign in as another account (#86).                                                                                                                                                                                      | The list shows only the signed-in passenger's tickets; opening one returns the stored ticket; a repeated attempt returns the same reference and creates no second reservation or ticket; another account sees none of them.                                                                                                  | DA-FR-111, 122; DA-NFR-004                                    |
| TCS-BOOK-09  | Open the home page and the booking page; compare the reservation block; no plan and closed registration (#118).                                                                                                                                                                                                            | Both pages offer the same flow and the same closed message; a reservation made on either page yields the same ticket; the home page has one booking block.                                                                                                                                                                   | DA-FR-109, 121, 124                                           |
| TCS-BOOK-11  | Draw each of the twelve layouts; compare the classes and prices of the legend with the service's fare; press seats 1A, 8B, 22B and a taken seat of an A321 by mouse and arrow keys, with the nose left and up; choose before signing in; confirm, lose the answer, have the seat taken; repeat with reduced motion (#227). | Every seat of the layout is drawn once and has exactly one class; the legend factor equals the fare ratio for every seat; the ticket shows the pressed seat; the choice survives the sign-in; one reservation; the stub tears only after the confirmation; the taken seat is not offered again and the name stays.           | DA-FR-107, 108, 110, 111, 112, 124, 158, 159; DA-NFR-001, 002 |
| TCS-BOOK-12  | Two accounts ask for one seat at once; keep a scheme open while another account takes a seat; save discounts 100, 50, 0, 101 as the owner and 50 as a passenger; issue a ticket after each valid save.                                                                                                                     | One ticket per seat, the other request answers «taken»; the open scheme marks the seat within 15 s; the ticket shows the percent and the amount due, earlier tickets keep theirs; 101 and the passenger are refused.                                                                                                         | DA-FR-164, 166                                                |
| TCS-BOOK-13  | Compare the seats of each class and the toilets of the twelve cabins with docs/CABIN_LAYOUTS_DESIGN.md; draw every deck at 1252, 390 and 320 px; on an A388 switch the decks with a chosen seat (#242); draw A343, MD11 and B752 (#295).                                                                                   | The numbers are equal; every seat that is sold is drawn once, is at least 24 px, lies inside the page and over no other seat; only the A380 and the B747 have a switch; the A340 has the seats of the A330 and four engines; the chosen seat survives the switch.                                                            | DA-FR-107, 108, 158, 169                                      |
| TCS-BOOK-14  | On a CRJ9 press 1A, 6C, 25F and 2A; on a B78X press 3A, 4D and 3D; compare the words and the price with the fare of the service (#244).                                                                                                                                                                                    | 1A is the first row, +10 %; 6C the quiet row, +3 %; 25F the last row, 10 % off; 2A has none of them; on the B789 1A is right by the window, 2D is side by side with 2G, 1D is neither.                                                                                                                                       | DA-FR-110, 158, 170                                           |
| TCS-BOOK-15  | Compare the B735 with the B739, the A321 and the C172; count the classes of the B772; look for 8A on an A339; draw each deck with a taken seat, at 1366 and 390 px (#249).                                                                                                                                                 | The B735 has fewer Economy seats than the B739; the C172 has the cabin of the E190; the B772 has 12 Business, 56 Comfort, 252 Economy; the A339 has no 8A; only seats of an exit row are orange; the taken seat is grey and hatched and cannot be pressed; the exits over the wing of narrow aircraft lie between its edges. | DA-FR-107, 158, 169, 170                                      |
| TCS-BOOK-16  | Count the seats, rows and exits of the B735, B738 and B78X (#253).                                                                                                                                                                                                                                                         | The B735 has 126 Economy seats in rows 1–21 and one exit row, 10; the B738 has the 212 seats of the B739; the B78X has 8 First, 28 Business, 28 Comfort and 252 Economy with the exit row 30 and 8 toilets.                                                                                                                  | DA-FR-169                                                     |
| TCS-BOOK-17  | Book with a new name; open the form again; book with another name; sign in with another account; make the saving of the name fail (#275).                                                                                                                                                                                  | The field is filled with the last name and may be changed; the cabinet and SkyClub show the last name; issued tickets keep theirs; the other account sees an empty field; a failed saving does not touch the ticket; the cabinet has no nickname field.                                                                      | DA-FR-176                                                     |
| TCS-BOOK-18  | Book a seat; read `/availability` without signing in; hide the passenger as the owner; have a seat taken before the rule; remove the passenger's data. On the page point at, press and focus a named seat, an unnamed taken seat and a free one; 1440, 390 and 320 px in three languages (#281).                           | The answer has the name and not the account; hidden, old and removed ones have no name and the seat stays taken (automated by `tests/booking.cjs`, `tests/booking-removal.cjs`; letters by `tests/seat-map.cjs`). A named seat shows its label inside the aircraft and is not chosen; the free one is chosen.                | DA-FR-164, DA-FR-178                                          |
| TCS-BOOK-19  | Open the page of tickets with the answer of `/availability` delayed by 3 s: a flight, no flight (409), no answer; press a seat during the wave; change the language and the width after it; the home page with a planned flight; animation off, reduced motion; 1440, 390 and 320 px (#287).                               | Before the answer: silhouette with the message, no seat in the focus order, the message is read out once. With a flight: all seats visible within 1.5 s, the pressed one is chosen, the wave does not repeat. Without: no silhouette, the message stays. Without motion: no animation, seats at once.                        | DA-FR-180                                                     |
| TCS-BOOK-07  | Quote and reserve with a valid filed plan, with a missing, invalid, out-of-range or mismatching plan, and with an unavailable feed (#89).                                                                                                                                                                                  | Valid plan: fare includes the time component, EUR 0 payable. Otherwise "No data" and "Registration for this flight is closed", no quote or reservation; the client cannot supply duration or fare.                                                                                                                           | DA-FR-110, 121; DA-NFR-003                                    |

## Loyalty, privacy and notifications

| ID           | Setup and action                                                                                                                                                        | Expected result                                                                                                                                                                                                                                                                              | Requirements               |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| TCS-LOYAL-01 | Credit completed eligible flight twice, cancel another, then invalidate a credited flight.                                                                              | One ledger credit per eligible passenger/flight; cancellation has no credit; invalidation produces auditable reversal.                                                                                                                                                                       | DA-FR-114; DA-NFR-005      |
| TCS-LOYAL-02 | Calculate tiers immediately below and exactly at 1, 4, 10, 20, 40 and 80 verified hours.                                                                                | Lower bound inclusive and upper bound exclusive; calculations use unrounded duration; display does not change calculation.                                                                                                                                                                   | DA-FR-113, 114             |
| TCS-LOYAL-03 | Compare personal map for two passengers, completed booked, pending, reversed and cancelled journeys; public leaderboard consent remains in #73.                         | Personal map includes distinct departure and actual arrival airports only from the owner's credited journeys. Public top three awaits #73.                                                                                                                                                   | DA-FR-115, 116; DA-NFR-004 |
| TCS-LOYAL-04 | Correction form on the admin page: select correction, submit without timestamps, submit a valid correction, then submit a reversal without toggling the selector (#87). | Timing fields are required only for correction; a valid correction resets the form; the next reversal submits without reload. Automated by `tests/account-review-form.cjs`.                                                                                                                  | DA-FR-114                  |
| TCS-LOYAL-05 | Active flight with reliable block timing; the collector restarts in cruise and reconnects within 90 seconds; compare with a continuous session (#85).                   | A new collector session clears timing reliability for the rest of the flight; a continuous session keeps it. Unreliable flights are not credited automatically and the owner can credit them through the review form. Automated by `tests/flight-lifecycle.cjs` and `tests/loyalty.cjs`.     | DA-FR-114                  |
| TCS-NOT-01   | Change departure and arrival gates for a booked passenger with notifications enabled, disabled and unsubscribed; replay same event.                                     | Only authorized opted-in recipients receive a deduplicated event; preferences are respected. Actual delivery requires separate device/channel verification.                                                                                                                                  | DA-FR-117; DA-NFR-004, 005 |
| TCS-NOT-02   | In isolated environment, follow a new request through existing Telegram notifier with authorized test data, including missing configuration and transient failure.      | Confirm actual delivery or identify and record the precise failure; no sensitive data in logs; retry/deduplication behavior documented. Owner reports failure; cause and deployed configuration remain unverified.                                                                           | DA-FR-NOT-001              |
| TCS-NOT-03   | Exercise browser push with permission granted/denied, open and closed tab, account switch and supported devices.                                                        | No cross-account delivery; report delivery by device and browser state, preserving known platform limitations. Reference existing issues #47–51.                                                                                                                                             | DA-FR-014                  |
| TCS-NOT-04   | Sign in for the first time; read the sentence under the button; open the policy page; sign in again after the policy version changes.                                   | Sentence with link on booking, account and requests while signed out and hidden after sign-in; the account stores version and time; a new version asks again; the page shows the same text as `docs/PRIVACY_POLICY.md`, and in English as `docs/PRIVACY_POLICY_EN.md` with the same version. | DA-FR-133, 134             |
| TCS-NOT-05   | Request a Telegram link code; use it once; reuse it; use an expired one; disconnect; block the bot.                                                                     | One chat linked; reused or expired code rejected; a chat is bound to one account; disconnect removes the link; a blocked bot drops the link.                                                                                                                                                 | DA-FR-135                  |
| TCS-NOT-06   | Change a request status and reply as administrator for owners with push only, Telegram only, both and none; replay the same change.                                     | One message per connected channel; none for disabled channels; no duplicate on replay; no contact or email in Telegram; own actions do not notify.                                                                                                                                           | DA-FR-136, 138             |
| TCS-NOT-07   | Change a departure and an arrival gate for a flight with confirmed, cancelled and other-flight tickets; replay the change.                                              | Only confirmed passengers of that flight are notified once per channel with the new and old gate; replay and unchanged gate send nothing.                                                                                                                                                    | DA-FR-137, 138             |
| TCS-NOT-08   | Switch email on and off with and without the provider secrets, from another site, with an unverified address and with a foreign address in the request.                 | The channel is offered only with both secrets; only the verified address of the account is stored; foreign origins and unverified accounts are refused.                                                                                                                                      | DA-FR-147; DA-UC-35        |
| TCS-NOT-09   | Run the schedule with closed and open registration, repeat it, correct the plan.                                                                                        | One notice per channel for the open flight; none for a closed one, a repetition or a corrected plan.                                                                                                                                                                                         | DA-FR-148; DA-UC-36        |
| TCS-NOT-10   | Book a seat, repeat the schedule; send letters with a refused key, then with an accepted one.                                                                           | The passenger gets the ticket once per channel; nobody else does; the name is escaped and is only in the letter; a refused key keeps the queue.                                                                                                                                              | DA-FR-149; DA-UC-36        |
| TCS-NOT-11   | Switch a channel off with a waiting notice; remove the account data.                                                                                                    | Waiting notices and the address, chat and devices of that account are gone; other accounts are unchanged.                                                                                                                                                                                    | DA-FR-147, 150; DA-UC-35   |
| TCS-NOT-12   | Run the schedule without waiting letters 59, 61 and 62 days after the last letter, once with a refused key.                                                             | No letter on day 59; one service letter to the owner on day 61, repeated after the refusal; none on day 62.                                                                                                                                                                                  | DA-FR-151; DA-UC-37        |

## Regression and authorization

| ID         | Setup and action                                                                                                         | Expected result                                                                                                  | Requirements                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| TCS-REG-01 | Navigate direct project-base URLs, refresh, back/forward and old anchor links across pages.                              | Routes and legacy links resolve on GitHub Pages; shared navigation, locale and authentication persist.           | DA-FR-100; DA-NFR-007                       |
| TCS-REG-02 | Exercise existing portfolio, fleet renderer, airport network, flight tools, gallery and resources on mobile and desktop. | Existing behaviors remain available; record actual browser and rendering limitations.                            | DA-FR-001 through 007                       |
| TCS-REG-03 | Using separate test identities, submit, view, cancel and administer requests and exchange messages.                      | Existing validation, ownership, permissions and messages work; unauthorized access is rejected by backend rules. | DA-FR-008 through 013, 015, 016; DA-NFR-003 |
| TCS-REG-04 | Install app; update service worker, reload and repeat offline, then reconnect.                                           | Correct app scope, cache upgrade and recovery; no stale account data exposed. Report unsupported environments.   | DA-FR-017; DA-NFR-007                       |
| TCS-SEC-01 | Non-admin attempts manifest read and gate change directly; user requests another user's profile or ticket.               | Backend denies access regardless of hidden UI; denied actions do not mutate data.                                | DA-FR-118; DA-NFR-003, 004                  |
| TCS-SEC-02 | Inspect repository artifacts, logs and sanitized test reports.                                                           | No secrets, contact information, notification tokens or real request content committed or exposed.               | DA-NFR-004                                  |

DA-FR-119 remains unresolved; define tests only when its optional scope is approved. Service quotas, browser support matrix, privacy retention and numerical performance targets require decisions before they can be measured.

## Governance acceptance

- TCS-GOV-01 (DA-NFR-009): before approving an integration, record current official provider terms, quotas, field availability, asset license and applicable constraints; reject unsupported assumptions.
- TCS-GOV-02 (DA-NFR-010): verify each PR references an issue, requirement and applicable cases, records exact revision, actual results and limitations, and awaits owner approval.

These are review gates, not production runtime tests.

## Site structure and administration (#128)

| ID            | Setup and action                                                                                                                                                                                                                                                                                                                                      | Expected result                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TCS-NAV-01    | Open the site as guest and as signed-in user; open every section menu and «Кабинет»; open every previous address; keyboard, mobile, RU/EN/IT, reduced motion.                                                                                                                                                                                         | Five sections and a personal menu; guest sees sign-in and a language selector; every old address lands on its new place; no dead link; language and animation persist.                                                                                                                                                                                                                               |
| TCS-NAV-02    | Open Flights, SkyClub, About and «Кабинет»; look for a second row of tabs; scroll each page; open `booking/`, `fleet/`, `destinations/`, `gallery/`, `resources/`, `contact/`, `privacy/` and old fragments `#atc`, `#simulation`, `#gallery`.                                                                                                        | No tab row; Flights order Game, log, hangar, destinations, gallery; SkyClub order booking, club; About order pilot, resources, contacts, policy; Cabinet shows overview, requests, tickets, profile; every old address lands on its part.                                                                                                                                                            |
| TCS-HOME-01   | Open the home page; scroll past the top three; follow each tile, «Все фото», «Подать заявку», «О пилоте», «Контакты»; reduced motion.                                                                                                                                                                                                                 | Tiles in the order log, hangar, destinations, game with data from the flight log and fleet; six photos; each link lands on its part; the airport map has land; the radar stands still with reduced motion.                                                                                                                                                                                           |
| TCS-HOME-02   | Run the small radar with fixed random numbers: ten minutes without a press; a pair head-on with a press and without one; animation off; language change (#261).                                                                                                                                                                                       | Without a press there are warnings, no loss and no score; a press in time gives a point; a forgotten pair of a playing visitor is a loss and the score is 0; nothing moves with animation off; words in RU, EN and IT.                                                                                                                                                                               |
| TCS-BTN-01    | Open the ticket lookup and the data-removal block in «Кабинет», the other cards of «Кабинет» and the administrator panel; look at primary, secondary, danger and disabled buttons; focus with the keyboard.                                                                                                                                           | Buttons are 48 px high with radius 12 px; the removal button is the danger kind and is disabled until the box is ticked; the lookup is one row; the same classes are used in the cabinet and admin; focus ring visible.                                                                                                                                                                              |
| TCS-NAV-03    | Open «Билеты», «Кабинет», the home page, `skyclub/` and `booking/`; read the menu and the club block.                                                                                                                                                                                                                                                 | Menu: Главная, Полёты, Билеты, О пилоте, Кабинет; «Билеты» holds the booking; the club with seven tiers and its description follows «Мои рейсы» in the cabinet; the home page has a club tile; `skyclub/` opens `account/#club`, `booking/` opens `tickets/#sim-reservations`; after sign-in the current tier on the podium has `aria-current`, signed out none.                                     |
| TCS-NAV-04    | Open all eight pages at 1440, 1366, 820, 390 and 320 px in RU, EN and IT; run axe; read every style sheet for font sizes; compare the clock of the first screen with the guide button (#256).                                                                                                                                                         | No sideways scroll and no script error; no font size below 10 px; axe finds no contrast, label or keyboard violation of WCAG 2.2 AA; the clock and the button do not overlap; disclosure rows are at least 44 px high.                                                                                                                                                                               |
| TCS-NAV-05    | Open the cabinet as a guest, with two tickets and two requests (one with an unread reply), with none, and with the booking service down; 1440, 1366, 820, 390 and 320 px, RU, EN, IT; open a ticket, a request, the removal link; switch each channel from the keyboard (#272).                                                                       | Order: journeys, tiers without a gap, tickets, requests, settings; two columns from 901 px, one below; rows show the state, «Новый ответ» only until the reply is read; no field for a ticket reference and no note about missing journeys; switches say on or off to a screen reader; nothing is removed without the tick; no horizontal scroll, axe finds nothing. Automated: `tests/cabinet.cjs`. |
| TCS-LIVE-09   | Open the home page with an empty feed, with a feed that fails, with a planned and with a live flight, at 1366 and 390 px, in RU, EN and IT (#235).                                                                                                                                                                                                    | Empty feed: picture, state, title and two buttons; failed feed: the title about the lost connection; planned and live: no picture; no horizontal scroll.                                                                                                                                                                                                                                             | DA-FR-168            |
| TCS-LIVE-10   | Read a feed with stations of EYVI, KJFK, YSSY and EDDM: tower, ground twice on one frequency, approach, area control, an observer, 199.998, ATIS for departures and arrivals, ATIS without text; open the page with a changed arrival airport at 1366 and 390 px (#246).                                                                              | Only positions of the airport, in the order delivery, ground, tower, departure, approach, without repeats; the ATIS of the right direction; the planned airport struck out beside the new one; no horizontal scroll.                                                                                                                                                                                 | DA-FR-171, 172       |
| TCS-EVT-01    | Read a list with an event on now, a coming one, a past one, an examination, a foreign link, a broken date and an event of several days; an answer of another shape (#246).                                                                                                                                                                            | Current and coming events in order of start; no examination, past, foreign or broken entry; a running event stands under today; another shape gives no list.                                                                                                                                                                                                                                         | DA-FR-173            |
| TCS-LIVE-07   | Compute the route share for positions at the start, in the middle and near the end, on the ground and with an unknown airport; read the home page markup and the city names; take a route between airports outside the pilot's log.                                                                                                                   | The share follows the position between 0.02 and 0.98; ground phases and unknown coordinates use the phase; the card has four tiles, the idle state with two links and one reserve link.                                                                                                                                                                                                              |
| TCS-REQ-UI-01 | Open the requests page as a guest, a passenger and the owner; open the cabinet menu; switch the language.                                                                                                                                                                                                                                             | One header, one main landmark, the same menu links as on other pages, one button system; the language changes the menu and the page together; no old «Разделы сайта» list; the header and the page share one Firebase app with one configuration in either start order (#196).                                                                                                                       |
| TCS-TRACK-01  | Feed one flight minute by minute: gate, 3 kt, 12 kt, 150 kt, climb, cruise, descent, 20 kt at the arrival, standing 5 minutes; repeat with a disconnection while standing (#188).                                                                                                                                                                     | Phases gate, pushback, taxiOut, takeoff, climb, cruise, descent, taxiIn, parked; boarding closes at 12 kt; block-off is the first movement, block-on the first standing minute; an eligible ticket is credited.                                                                                                                                                                                      |
| TCS-TRACK-02  | Disconnect for 3 and for 11 minutes in cruise; connect first in the air; change the plan at the gate; return flight on the same connection; stale and broken feed; a feed text with neighbours of the owner.                                                                                                                                          | 3 minutes: the same flight; 11 minutes: uncertain; first seen in the air: timing not reliable, no credit; new plan and return flight: a new id; bad feed: no write; only the owner's entry is parsed.                                                                                                                                                                                                |
| TCS-TRACK-03  | Run the scheduled job with a fresh and a silent collector record, with no flight, and with both schedules.                                                                                                                                                                                                                                            | A fresh collector record is not changed; a silent one is continued; two records and the observer state are written in one transaction; the daily schedule only removes expired contacts.                                                                                                                                                                                                             |
| TCS-TRACK-04  | Complete a flight with four tickets and one ticket of another flight; let one read fail; run the schedule until the queue is empty (#221).                                                                                                                                                                                                            | All four passengers are credited once, a few per run, the failed one on the repeat; the ranking shows them at once; the other ticket is untouched.                                                                                                                                                                                                                                                   | DA-FR-114, 115, 155  |
| TCS-TRACK-05  | File a plan while offline; repeat it, lose it for a minute, move its time; fly it; leave the flown plan in the feed; file the route again; change the aircraft; let a plan expire; reserve a seat and read the filed time before the connection (#224).                                                                                               | One planned record with open registration; the same record after the connection and an eligible ticket after the landing; the flown plan is not sold; another aircraft or a later flight gets a new record; registration closes 6 hours after the planned departure or without a plan.                                                                                                               | DA-FR-145, 156       |
| TCS-TRACK-06  | In cruise change the arrival airport, change it again, change it back; repeat with a landing at the new airport (#246).                                                                                                                                                                                                                               | One flight record; the airport planned first is kept, disappears after the return, stays after the landing; the ticket is credited.                                                                                                                                                                                                                                                                  | DA-FR-172            |
| TCS-TRACK-07  | Run the real program of the collector with a replaced reader, feed (15 s pictures, 22 s late), Firestore and clock: GSX pushback, simulator tug, no signal, unknown stand, pause, lost connection, diversion, go-around, turnaround, flight taken over from the booking service, wrong pairing code, refused writes, expiry, closed simulator (#290). | One flight record with the right phases, stands and block times; a late feed at 460 kt does not make it uncertain; a pause or a lost connection does and clears the reliable timing; nothing is sent before the pairing or after the exit (`tests/flight-collector.cjs`). A flight in the real MSFS with GSX is a separate acceptance step.                                                          | DA-FR-103, 105, 181  |
| TCS-TRACK-08  | Let the collector complete a flight with a ticket; run the schedule twice while the owner stands at the arrival and again after the owner has disconnected (#296).                                                                                                                                                                                    | The ticket is credited once with the block times of the collector; the second run writes nothing; the record of the flight is not changed.                                                                                                                                                                                                                                                           | DA-FR-155            |
| TCS-PASS-01   | Build passes for a full ticket, a ticket without a gate, a 121-letter name, markup in the name and a credited flight, in three languages and both layouts; read the barcode.                                                                                                                                                                          | Every stored value is on the pass; unknown gate is a dash; text never leaves its column; markup is shown as text; the barcode reads as the ticket number; «arrived» only for the credited flight.                                                                                                                                                                                                    |
| TCS-PASS-02   | Press «Скачать билет» after booking and in «Кабинет».                                                                                                                                                                                                                                                                                                 | A PDF with one A4 page is saved; its name has the flight and the seat; the page is not printed and no request leaves the browser.                                                                                                                                                                                                                                                                    |
| TCS-PASS-03   | Book seat 2B with the movement on; with reduced motion; with the animation of the site off; with the file of the library refused; with an answer «taken»; read the colours of the page, the PDF and the letter; 1440, 390 and 320 px in three languages (#284).                                                                                       | The stub tears only after the confirmation; the issued pass is complete within 5 s and nothing is left on the page; without movement it is there at once; «taken» tears nothing; the bars stand still when the animation is off; no dark paper anywhere; no sideways scrolling.                                                                                                                      |
| TCS-LIVE-06   | Render the live block with fixtures: cruise, boarding with gate, unknown arrival gate, manual gate, offline, stale; compare the order of home blocks.                                                                                                                                                                                                 | Airports centred; network state and phase above the line, distance left below, readings in tiles; gates and times labelled planned, estimated or manual; no "watch" control; block order as specified.                                                                                                                                                                                               |
| TCS-BOOK-10   | Compare the ticket block under the live block with the booking page for a valid plan, no plan and closed registration.                                                                                                                                                                                                                                | Same reservation flow and result; the closed message when registration is closed; block is prominent and follows the live block.                                                                                                                                                                                                                                                                     |
| TCS-SIM-01    | Open the game directly (`flights/#simulation`, `#atc`) and from the home tile; check the layout; play; reduced motion; canvas unsupported.                                                                                                                                                                                                            | Playing field left, Game, Record and Controls cards right (mockup O); game and scoring behave as before, the record shows the best local result; fallback and reduced motion respected; old addresses work.                                                                                                                                                                                          |
| TCS-ADM-01    | As administrator enter, save and reset manual flight data; as a non-admin try the same; try to override phase, speed or altitude; invalid time.                                                                                                                                                                                                       | Manual values stored with author and time and shown labelled; reset restores VATSIM; non-admin denied; telemetry-owned fields cannot be overridden; invalid input rejected.                                                                                                                                                                                                                          |
| TCS-ADM-02    | As administrator open the page: who is on board, gates, flight data, discount, requests, correction, SkyClub passengers in this order; use each; make the booking service unavailable; repeat as non-admin.                                                                                                                                           | Actions authorised on the server and logged; manifest read-only; hiding keeps data; with the service down each part says so and the gates still work; non-admin denied; the forms are not on the account or requests page. Order automated by `tests/admin-layout.cjs`.                                                                                                                              | DA-FR-118, DA-FR-130 |
| TCS-ADM-03    | As the owner save gates of a planned flight on the admin page; try lower-case and forbidden characters; open the page as a passenger.                                                                                                                                                                                                                 | The card and a new ticket show the gate; lower case is stored in capitals; forbidden characters give a red message; the passenger has no form.                                                                                                                                                                                                                                                       | DA-FR-165            |
| TCS-ADM-04    | Open the Cabinet menu as the administrator, as a passenger and as a guest. On the page: a flight with tickets, without tickets, finished, no flight, an A388; press a taken and a free seat; use the keyboard; 1440, 1366, 820, 390, 320 px in three languages (#276).                                                                                | «Админка» is only in the administrator's menu (automated by `tests/navbar-request-status.cjs`). Taken seats stand out; a pressed one shows its passenger and marks the row; a free one does nothing; the A388 opens on the deck with passengers with the count on both decks; each state has its sentence; no horizontal page scroll.                                                                | DA-FR-177            |

## Flight planner of DA-FOS, stage 1 (#300)

| ID          | Setup and action                                                                                                                                                                                                                                                                                                                                                              | Expected result                                                                                                                                                                                                                                                                                                  | Requirements   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| TCS-PLAN-01 | As the owner, open «Админка»; add LIRN → EGLL, 24 Dec 14:00 UTC, A320; add EGLL → KJFK, 26 Dec 10:30 UTC, A350-900; add KJFK → KBOS, 28 Dec 16:00 UTC, B737-800; move the second to 11:00 UTC; try LIRX as an airport, LIRN → LIRN, an empty time, and an overlap with another flight; delete the third.                                                                      | The list is ordered by time with date, UTC time, route, type and status; the move reorders it; the invalid cases show a sentence and save nothing; the overlap saves with a warning; the deleted flight is gone after a reload.                                                                                  | DA-FR-183, 186 |
| TCS-PLAN-02 | Set the first flight «Опубликован», the second «Запланирован», the third «Черновик»; read the public schedule; publish the second; withdraw it; try to publish a flight in the past; fly a published flight on another aircraft type with a delay of 2 hours; let another published flight pass 2 hours after departure without being flown; fly the same route 4 hours late. | Only the first is public; the second appears at the next refresh and disappears when withdrawn; the past flight is refused; the unflown flight leaves the public list and is «Пропущен» for the owner; the flown flight is «Выполнен» although the type differs; the flight flown 4 hours late stays «Пропущен». | DA-FR-183, 184 |
| TCS-PLAN-03 | Open the page «Полёты» as a guest on a phone and on a computer, in RU, EN and IT, with reduced motion; once with no published flight; once with the answer delayed 3 s; once with the answer failing.                                                                                                                                                                         | «Расписание» lists the published future flights in UTC; the empty case says so in one sentence; a late or failed answer says it could not load and the rest of the page works; no draft or scheduled flight is ever shown.                                                                                       | DA-FR-184      |
| TCS-PLAN-04 | With no live flight, open the home page: with a published flight within 24 hours; then add a plan pre-filed in VATSIM; then a next flight by hand; then connect and fly; also with the nearest flight farther than 24 hours and with only a draft.                                                                                                                            | The schedule is shown first alone as «Рейс запланирован» with the time left; the VATSIM plan replaces it; the manual flight wins over both; the live flight replaces all; far flights and drafts give the usual idle sentence.                                                                                   | DA-FR-185      |
| TCS-PLAN-05 | Run `npm run test:firestore-rules`: a guest, a signed-in non-owner and the owner create, change, delete and read a draft, a scheduled and a published flight.                                                                                                                                                                                                                 | Only the owner writes; guests and non-owners read published flights only; no flight holds personal data of a passenger.                                                                                                                                                                                          | DA-FR-186      |

## Detailed test case sheets

Revision 0.2.0 (BOOK-04 and BOOK-07 frames revised in 0.2.4, #89). The preceding tables are the family index. The following test frames refine it into reproducible inputs, event flows and oracles, following category partition. All fixtures are fictional; all cases are **not executed against the target implementation**. Each frame is independently reset unless stated otherwise. The result field belongs in the execution report. Numeric source freshness, booking cutoff and pricing values must be taken from approved configuration; tests affected by unresolved decisions remain blocked.

### DA-TF-LIVE-01-A — Matched pilot, current observation

| Field                        | Specification                                                                 |
| ---------------------------- | ----------------------------------------------------------------------------- |
| Test case family / frame     | TCS-LIVE-01 / DA-TF-LIVE-01-A                                                 |
| Level / environment          | System / synthetic                                                            |
| Preconditions / input values | Fixture CID=PILOT_TEST, current timestamp, callsign TEST01, source available. |
| Action / event flow          | Load Flights; inspect status and recorded observation time.                   |
| Expected result (oracle)     | Online and known values shown; source time visible.                           |
| Execution status             | Not executed; record actual result separately                                 |

### DA-TF-LIVE-01-B — Offline vs stale vs unavailable

| Field                        | Specification                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| Test case family / frame     | TCS-LIVE-01 / DA-TF-LIVE-01-B                                                        |
| Level / environment          | Unit/system                                                                          |
| Preconditions / input values | Use successful feed without owner; stale matched fixture; failed feed.               |
| Action / event flow          | Load each fixture independently; inspect status and previous data.                   |
| Expected result (oracle)     | Three distinct states; no stale sample labeled fresh or failed feed labeled offline. |
| Execution status             | Not executed; record actual result separately                                        |

### DA-TF-LIVE-02-A — Reconnect and uncertainty

| Field                        | Specification                                                               |
| ---------------------------- | --------------------------------------------------------------------------- |
| Test case family / frame     | TCS-LIVE-02 / DA-TF-LIVE-02-A                                               |
| Level / environment          | Integration                                                                 |
| Preconditions / input values | Flight F1, two matching sessions, ambiguous disconnect.                     |
| Action / event flow          | Reconcile reconnect; disconnect without arrival; inspect flight and credit. |
| Expected result (oracle)     | One identity; unresolved completion; no loyalty credit.                     |
| Execution status             | Not executed; record actual result separately                               |

### DA-TF-LIVE-03-A — Radio presence

| Field                        | Specification                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-LIVE-03 / DA-TF-LIVE-03-A                                                                     |
| Level / environment          | Unit/browser                                                                                      |
| Preconditions / input values | COM1 known, COM2 absent; then COM2 known with unmatched controller; then both missing.            |
| Action / event flow          | Render each; inspect radio strip and labels.                                                      |
| Expected result (oracle)     | Known independent frequency only, optional verified controller; no speech assertion; hide absent. |
| Execution status             | Not executed; record actual result separately                                                     |

### DA-TF-LIVE-04-A — Planned, estimated and actual arrival

| Field                        | Specification                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-LIVE-04 / DA-TF-LIVE-04-A                                                                                                                                                                                                                                                                                                                                                                                                     |
| Level / environment          | Unit / synthetic                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Preconditions / input values | Observation at 2026-12-20T23:40Z; plan A: deptime 2330, enroute 0450. Plan B: deptime 0010 at 23:55Z. Plan C: deptime 2400 or 9999, empty enroute. Airborne sample 600 NM from arrival at 300 kt. Revised plan: deptime 2345. Completed flight with block-on 2026-12-21T04:31Z.                                                                                                                                                   |
| Action / event flow          | Resolve planned times, estimate, delay and actual for each input; lose telemetry; revise the plan; complete the flight.                                                                                                                                                                                                                                                                                                           |
| Expected result (oracle)     | A: planned departure 2026-12-20T23:30Z, planned arrival 2026-12-21T04:20Z. B: departure 2026-12-21T00:10Z (next day). C: no planned values. Estimate 120 minutes after the observation, plus up to 5 minutes for the detour and the approach, only while airborne with live telemetry. Revised plan keeps the first plan as baseline. Delay with actual 04:31Z against baseline 04:20Z is +11 minutes. Actual only from block-on. |
| Execution status             | Not executed; record actual result separately                                                                                                                                                                                                                                                                                                                                                                                     |

### DA-TF-LIVE-04-B — Arrival estimate against real landings

| Field                        | Specification                                                                                                                                                                                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-LIVE-04 / DA-TF-LIVE-04-B                                                                                                                                                                                                                                                             |
| Level / environment          | Unit / recorded VATSIM feed, `tests/fixtures/vatsim-landings.json`                                                                                                                                                                                                                        |
| Preconditions / input values | Every n-th landing of the network feed of 2026-12-22, 12:13–13:10 UTC, seen for at least 15 minutes before the landing: position, altitude, ground speed, phase, cruise speed and level of the plan, minutes to the real landing. No pilot, callsign or airport is kept.                  |
| Action / event flow          | Estimate the landing at five moments of each flight; compare with the real landing and with distance divided by ground speed. Then a climb at 300 kt with a planned 450 kt, a short flight that cannot reach its planned level, a plan without cruise values.                             |
| Expected result (oracle)     | Mean error under 5 minutes and under 60 % of the error of the plain division; mean bias under 2 minutes either way. In the climb the estimate is earlier than the plain division on a long flight. The short flight gives a finite time. Without cruise values the current speed is used. |
| Execution status             | Automated, `tests/live-flight-eta.cjs`                                                                                                                                                                                                                                                    |

### DA-TF-LIVE-05-A — Route summary and recorded hours

| Field                        | Specification                                                                                                                                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-LIVE-05 / DA-TF-LIVE-05-A                                                                                                                                                                                    |
| Level / environment          | Unit / synthetic                                                                                                                                                                                                 |
| Preconditions / input values | Phases unknown, at gate, pushback, taxi-out, takeoff, climb, cruise, descent, approach, landing, taxi-in, parked; airports LEMD and KJFK, an empty departure, no airports; pilot minutes 26678, 59, 0, null, -1. |
| Action / event flow          | Compute the route progress for each phase and the whole recorded hours for each minutes value.                                                                                                                   |
| Expected result (oracle)     | Unknown gives no progress; at gate 0; parked 1; the values rise in phase order and stay within 0..1. 26678 gives 444; 59 gives 0; 0 gives 0; null and negative give no value.                                    |
| Execution status             | Not executed; record actual result separately                                                                                                                                                                    |

### DA-TF-LIVE-08-A — Nearest planned flight

| Field                        | Specification                                                                                                                                                                                                                                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-LIVE-08 / DA-TF-LIVE-08-A                                                                                                                                                                                                                                                                       |
| Level / environment          | Unit / synthetic                                                                                                                                                                                                                                                                                    |
| Preconditions / input values | Now 2026-12-22 20:05 UTC. Prefile of the owner IBE6251 LEMD → LIRF, deptime 2315, enroute 0215, remarks DOF/261222. Variants: deptime 1800 (2 h 05 min ago), 1900 (1 h 05 min ago), DOF/261223 with 2315 (27 h ahead), no DOF, arrival `XX`, another CID, owner also in pilots, feed 5 minutes old. |
| Action / event flow          | Read the plan for each variant with the planned-flight reader.                                                                                                                                                                                                                                      |
| Expected result (oracle)     | Main: departure 23:15 UTC on 22.12, arrival 01:30 UTC on 23.12, 190 minutes to go. 1900 gives a flight; 1800 and the 27-hour plan give none; no DOF with 2315 gives 22.12; bad airport, another CID and a stale feed give none; the live pilot gives no planned flight.                             |
| Execution status             | Not executed; record actual result separately                                                                                                                                                                                                                                                       |

### DA-TF-GATE-01-A — Departure and airborne phases

| Field                        | Specification                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-GATE-01 / DA-TF-GATE-01-A                                                                            |
| Level / environment          | Unit/browser                                                                                             |
| Preconditions / input values | Departure D1, planned A1; phase list defined by RAD.                                                     |
| Action / event flow          | Advance through each phase in order and capture displayed gate.                                          |
| Expected result (oracle)     | D1 through pushback, hidden taxi-out/takeoff, planned A1 climb through taxi-in; actual only on evidence. |
| Execution status             | Not executed; record actual result separately                                                            |

### DA-TF-GATE-02-A — Plan vs actual and override

| Field                        | Specification                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-GATE-02 / DA-TF-GATE-02-A                                                           |
| Level / environment          | Integration                                                                             |
| Preconditions / input values | Plan A1; automatic candidate A2; manual plan A3; later actual A4.                       |
| Action / event flow          | Assign manual plan; process candidate; confirm actual; reset override; inspect history. |
| Expected result (oracle)     | Manual precedence, provenance retained; planned never mislabeled actual.                |
| Execution status             | Not executed; record actual result separately                                           |

### DA-TF-GATE-02-B — Missing and offline

| Field                        | Specification                                            |
| ---------------------------- | -------------------------------------------------------- |
| Test case family / frame     | TCS-GATE-02 / DA-TF-GATE-02-B                            |
| Level / environment          | Unit                                                     |
| Preconditions / input values | No supported gate; then known stand with offline status. |
| Action / event flow          | Render both; inspect historical record separately.       |
| Expected result (oracle)     | Unknown and offline live gate absent; history retained.  |
| Execution status             | Not executed; record actual result separately            |

### DA-TF-WX-01-A — Phase and diversion

| Field                        | Specification                                                                                                                |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-WX-01 / DA-TF-WX-01-A                                                                                                    |
| Level / environment          | Unit/browser                                                                                                                 |
| Preconditions / input values | Two fictional METAR observations, departure and arrival; stale and absent variants.                                          |
| Action / event flow          | Show a planned, then a live flight; open both entries; replace a fixture with stale and unavailable.                         |
| Expected result (oracle)     | Both airports in both states, in plain words with the observation time; a stale or absent report removes only its own entry. |
| Execution status             | Not executed; record actual result separately                                                                                |

### DA-TF-BOOK-01-A — Supported classes and layout

| Field                        | Specification                                                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-BOOK-01 / DA-TF-BOOK-01-A                                                                                          |
| Level / environment          | Browser                                                                                                                |
| Preconditions / input values | Synthetic config C1 with Economy/Comfort only; row 10 has window/aisle, exit and extra-legroom flags, WC.              |
| Action / event flow          | Inspect the scheme and its legend, use the keyboard; switch to an unsupported aircraft.                                |
| Expected result (oracle)     | Only configured classes; distinct labels and attributes; wings unlabelled, WC labelled; inaccessible seat not offered. |
| Execution status             | Not executed; record actual result separately                                                                          |

### DA-TF-BOOK-02-A — Eligibility boundary

| Field                        | Specification                                                                                                         |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-BOOK-02 / DA-TF-BOOK-02-A                                                                                         |
| Level / environment          | Integration                                                                                                           |
| Preconditions / input values | Eligible flight at boarding, pushback, start of taxi-out, takeoff and cancelled/unknown state.                        |
| Action / event flow          | Submit independently in each phase/outcome; attempt manual open/close control.                                        |
| Expected result (oracle)     | Eligible through pushback, auto-close at start of taxi-out; no manual override. Denied/uncertain cases have no write. |
| Execution status             | Not executed; record actual result separately                                                                         |

### DA-TF-BOOK-03-A — Concurrent seat

| Field                        | Specification                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| Test case family / frame     | TCS-BOOK-03 / DA-TF-BOOK-03-A                                                        |
| Level / environment          | Integration                                                                          |
| Preconditions / input values | F1/C1/10A free; two distinct authorized test users with independent operation IDs.   |
| Action / event flow          | Submit two reservations concurrently; reload persisted state.                        |
| Expected result (oracle)     | Exactly one confirmed active reservation; other receives conflict; no second ticket. |
| Execution status             | Not executed; record actual result separately                                        |

### DA-TF-BOOK-03-B — Ambiguous response

| Field                        | Specification                                              |
| ---------------------------- | ---------------------------------------------------------- |
| Test case family / frame     | TCS-BOOK-03 / DA-TF-BOOK-03-B                              |
| Level / environment          | Integration                                                |
| Preconditions / input values | Valid operation K1; response lost after successful commit. |
| Action / event flow          | Retry same operation K1, then read own bookings.           |
| Expected result (oracle)     | Same confirmed reference, one reservation and zero total.  |
| Execution status             | Not executed; record actual result separately              |

### DA-TF-BOOK-04-A — Fare partitions

| Field                        | Specification                                                                                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-BOOK-04 / DA-TF-BOOK-04-A                                                                                                                                                                     |
| Level / environment          | Unit/integration                                                                                                                                                                                  |
| Preconditions / input values | Two distances and two filed durations, each supported class; Standard, aisle, window, exit, extra-legroom and window + extra-legroom; approved numerical policy (RAD).                            |
| Action / event flow          | Request quote for each distance/class/seat, submit and compare trusted values and discount.                                                                                                       |
| Expected result (oracle)     | (Distance × EUR 0.07/km + filed minutes × EUR 0.50) × approved class × max seat factor, rounded once to cents; 1,000 km, 120 min, Business window+extra = EUR 468 before discount, EUR 0 payable. |
| Execution status             | Not executed; record actual result separately                                                                                                                                                     |

### DA-TF-BOOK-04-B — Untrusted fare input

| Field                        | Specification                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-BOOK-04 / DA-TF-BOOK-04-B                                                            |
| Level / environment          | Integration                                                                              |
| Preconditions / input values | Valid fixture with client-provided inconsistent fare.                                    |
| Action / event flow          | Submit through authorized test interface; inspect persisted total.                       |
| Expected result (oracle)     | Server applies approved fare, rejects or ignores inconsistent values; no payment fields. |
| Execution status             | Not executed; record actual result separately                                            |

### DA-TF-BOOK-05-A — Successful ticket

| Field                        | Specification                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-BOOK-05 / DA-TF-BOOK-05-A                                                   |
| Level / environment          | System                                                                          |
| Preconditions / input values | Valid eligible seat, account A.                                                 |
| Action / event flow          | Review details; submit; observe pending then confirmation; reload account.      |
| Expected result (oracle)     | Ticket only after commit, reference and details persist; notice and zero total. |
| Execution status             | Not executed; record actual result separately                                   |

### DA-TF-BOOK-05-B — Conflict recovery

| Field                        | Specification                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------ |
| Test case family / frame     | TCS-BOOK-05 / DA-TF-BOOK-05-B                                                  |
| Level / environment          | System                                                                         |
| Preconditions / input values | Seat becomes occupied after selection.                                         |
| Action / event flow          | Submit and return to seat choice; choose another seat; confirm.                |
| Expected result (oracle)     | Clear recoverable error; details preserved where appropriate; no false ticket. |
| Execution status             | Not executed; record actual result separately                                  |

### DA-TF-BOOK-08-A — Own tickets and recovery

| Field                        | Specification                                                                                                                                                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-BOOK-08 / DA-TF-BOOK-08-A                                                                                                                                                                                                                                       |
| Level / environment          | Unit and integration with synthetic accounts                                                                                                                                                                                                                        |
| Preconditions / input values | Accounts alice and bob; alice holds two tickets on different flights, bob one; the current flight is alice's second ticket; a list with no tickets; a ticket without a flight id.                                                                                   |
| Action / event flow          | Build the recovery list from each account's data; pick the ticket of the current flight; repeat alice's reservation with the same operation key and with a new key.                                                                                                 |
| Expected result (oracle)     | Alice's list holds her two tickets, newest first, and never bob's; the current-flight ticket is alice's second one, or none; the same key returns the existing reference; a new key on the same flight answers `alreadyBooked`; no extra ticket or seat is written. |
| Execution status             | Not executed; record actual result separately                                                                                                                                                                                                                       |

### DA-TF-BOOK-07-A — Filed plan partitions

| Field                        | Specification                                                                                                                                                                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-BOOK-07 / DA-TF-BOOK-07-A                                                                                                                                                                                                                            |
| Level / environment          | Unit/integration with a synthetic VATSIM feed                                                                                                                                                                                                            |
| Preconditions / input values | Current flight TEST72 UUEE-LIRF. Plans: enroute 0200 (valid); 0001 and 2400 (boundaries); 0000, 2401, 2500, empty, absent, non-text (invalid); same callsign with other airports; other callsign; owner absent from feed; feed error; two owner entries. |
| Action / event flow          | Request a quote and a reservation for each input; submit a client-supplied duration and fare with a valid plan.                                                                                                                                          |
| Expected result (oracle)     | 0200 gives 120 minutes and the fare formula; 0001 and 2400 are accepted (1 and 1,440 minutes); every other input gives no quote and no reservation, error `noPlan`. Client duration and fare are ignored. Cached feed is reused within 15 seconds.       |
| Execution status             | Not executed; record actual result separately                                                                                                                                                                                                            |

### DA-TF-BOOK-06-A — Reduced motion / locales

| Field                        | Specification                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-BOOK-06 / DA-TF-BOOK-06-A                                                                     |
| Level / environment          | Browser/manual                                                                                    |
| Preconditions / input values | RU, EN, IT; reduced-motion setting; 320 and representative desktop widths.                        |
| Action / event flow          | Complete every booking step via keyboard and mobile; inspect focus and errors.                    |
| Expected result (oracle)     | Equivalent flow without effects, readable labels, no layout overflow or inaccessible interaction. |
| Execution status             | Not executed; record actual result separately                                                     |

### DA-TF-LOYAL-01-A — Credit and reversal

| Field                        | Specification                                                    |
| ---------------------------- | ---------------------------------------------------------------- |
| Test case family / frame     | TCS-LOYAL-01 / DA-TF-LOYAL-01-A                                  |
| Level / environment          | Integration                                                      |
| Preconditions / input values | Verified 2-hour F1 booked by account A; cancelled F2; repeat F1. |
| Action / event flow          | Credit F1 twice, attempt F2, invalidate F1.                      |
| Expected result (oracle)     | 2 hours once; F2 zero; reversal restores prior total and audit.  |
| Execution status             | Not executed; record actual result separately                    |

### DA-TF-LOYAL-02-A — Tier boundaries

| Field                        | Specification                                                            |
| ---------------------------- | ------------------------------------------------------------------------ |
| Test case family / frame     | TCS-LOYAL-02 / DA-TF-LOYAL-02-A                                          |
| Level / environment          | Unit                                                                     |
| Preconditions / input values | Precise duration immediately below and exactly at 1,4,10,20,40,80 hours. |
| Action / event flow          | Calculate tier for each value without rounding first.                    |
| Expected result (oracle)     | Below threshold previous tier; at threshold next tier per RAD.           |
| Execution status             | Not executed; record actual result separately                            |

### DA-TF-LOYAL-06-A — Public top passengers

| Field                        | Specification                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Test case family / frame     | TCS-LOYAL-06 / DA-TF-LOYAL-06-A                                                                                                                                                                                                                                                                                                                        |
| Level / environment          | Unit and integration with synthetic accounts                                                                                                                                                                                                                                                                                                           |
| Preconditions / input values | Five accounts: A 10 h credited at 10:00; B 10 h credited at 09:00; C 12 h; D 3 h without nickname; E 2 h; a sixth with a nickname and no credited journey.                                                                                                                                                                                             |
| Action / event flow          | Build entries, read the public list; reverse C's journey; change B's nickname; remove A's data; credit E a further 9 h.                                                                                                                                                                                                                                |
| Expected result (oracle)     | First read: C, B, A (B before A: same hours, earlier achiever); D, E and the sixth are absent or beyond three. After reversal C drops out of first place or disappears; after the nickname change B shows the new nickname; after removal A is gone; after the credit E (11 h) enters the top three. Entries carry nickname, tier and durationMs only. |
| Execution status             | Not executed; record actual result separately                                                                                                                                                                                                                                                                                                          |

### DA-TF-LOYAL-03-A — Personal map and public ranking

| Field                        | Specification                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-LOYAL-03 / DA-TF-LOYAL-03-A                                                          |
| Level / environment          | Integration; ranking rules in DA-TF-LOYAL-06-A                                           |
| Preconditions / input values | Four test accounts; consent true/false; booked completed and cancelled journeys.         |
| Action / event flow          | Read own map and public ranking; change consent; reload.                                 |
| Expected result (oracle)     | Eligible shared completed journeys only; maximum three allowed entries; no contact data. |
| Execution status             | Not executed; record actual result separately                                            |

### DA-TF-NOT-01-A — Gate event and preference

| Field                        | Specification                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-NOT-01 / DA-TF-NOT-01-A                                                             |
| Level / environment          | Integration                                                                             |
| Preconditions / input values | Three booked test recipients: opted-in, disabled, unsubscribed; same event ID replayed. |
| Action / event flow          | Commit gate change; dispatch twice; inspect eligible delivery records.                  |
| Expected result (oracle)     | Only permitted recipient targeted; one logical event; minimal content.                  |
| Execution status             | Not executed; record actual result separately                                           |

### DA-TF-NOT-02-A — Telegram delivery

| Field                        | Specification                                                                                         |
| ---------------------------- | ----------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-NOT-02 / DA-TF-NOT-02-A                                                                           |
| Level / environment          | Controlled integration; existing defect                                                               |
| Preconditions / input values | Authorized test request, isolated notifier configuration and test recipient.                          |
| Action / event flow          | Trigger approved normal processing; observe delivery receipt; record timestamp and sanitized outcome. |
| Expected result (oracle)     | Actual generic alert received, or exact blocker recorded and case not passed.                         |
| Execution status             | Not executed; record actual result separately                                                         |

### DA-TF-NOT-02-B — Provider/configuration fault

| Field                        | Specification                                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-NOT-02 / DA-TF-NOT-02-B                                                                         |
| Level / environment          | Isolated integration                                                                                |
| Preconditions / input values | Dedicated test configuration with missing required setting or simulated transient provider failure. |
| Action / event flow          | Run normal test processing; restore fixture; inspect outcome and retry.                             |
| Expected result (oracle)     | Failure explicit; no secret/PII output; no corrupted processing state or duplicate logical alert.   |
| Execution status             | Not executed; record actual result separately                                                       |

### DA-TF-NOT-02-C — Push delivery isolation and retry

| Field                        | Specification                                                                                                                                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Test case family / frame     | TCS-NOT-02 / DA-TF-NOT-02-C (DA-SC-15, DA-FR-125)                                                                                                                                                                  |
| Level / environment          | Automated integration, `tests/browser-push.cjs` and `tests/telegram-notifier.cjs`; fake provider, in-memory database                                                                                               |
| Preconditions / input values | Two registered devices; provider answers 503 for one, then recovers; another case answers 400 for one; scheduler runs with and without Telegram.                                                                   |
| Action / event flow          | Change request status and run delivery; run again after recovery; run the scheduler with no Telegram settings and with only one of them.                                                                           |
| Expected result (oracle)     | Healthy device alerted at once; failed alert retried once at next run, not duplicated; 400 token removed; run reports the retained failure; Web Push runs without Telegram, partial Telegram settings still error. |
| Execution status             | Automated, passes locally; live delivery on real devices not executed                                                                                                                                              |

### DA-TF-NOT-02-F — Recent requests first

| Field                        | Specification                                                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-NOT-02 / DA-TF-NOT-02-F (DA-SC-15, DA-FR-125, #194)                                                                                  |
| Level / environment          | Automated integration, `tests/browser-push.cjs`; fake provider, in-memory database                                                       |
| Preconditions / input values | 41 requests, 40 of them older; two registered devices                                                                                    |
| Action / event flow          | Change the status of the newest request and run once; change the oldest one and run a full rotation                                      |
| Expected result (oracle)     | The newest change is sent by the next run, the oldest within the rotation, each once; messages carry a 24-hour lifetime and high urgency |
| Execution status             | Automated, passes locally; live delivery on real devices not executed                                                                    |

### DA-TF-NOT-02-D — Site deployment keeps the notifier

| Field                        | Specification                                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-NOT-02 / DA-TF-NOT-02-D (DA-FR-126)                                                                                                           |
| Level / environment          | Automated static check, `tests/wrangler-config.cjs`; live check in the Cloudflare console                                                         |
| Preconditions / input values | Root `wrangler.jsonc` and `telegram-notifier/wrangler.jsonc`; deployed Worker after a push to main.                                               |
| Action / event flow          | Compare the two configurations; after deployment open the Worker's cron events and request `/push/config` from the site origin.                   |
| Expected result (oracle)     | Same Worker name, notifier entry point, cron, D1 binding and variable in the root file; cron events show Success, `/push/config` returns the key. |
| Execution status             | Static check passes locally; live check recorded separately after deployment                                                                      |

### DA-TF-NOT-02-E — Telegram alert shows the request details

| Field                        | Specification                                                                                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Test case family / frame     | TCS-NOT-02 / DA-TF-NOT-02-E (DA-FR-132)                                                                                                                                              |
| Level / environment          | Automated, `tests/telegram-notifier.cjs`; live check by the administrator                                                                                                            |
| Preconditions / input values | Request documents with all fields, with notes of 500 characters and without optional contact and notes.                                                                              |
| Action / event flow          | Run the notifier against mocked Firestore and Telegram; read the message text sent for each request.                                                                                 |
| Expected result (oracle)     | One message per request with type, network, date, time, time zone, callsign, route, requester email and status; optional lines omitted when empty; notes shortened; link at the end. |
| Execution status             | Automated, passes locally; live delivery confirmed by the owner on 2026-12-21 for the earlier short message                                                                          |

### DA-TF-NOT-04-A — Consent sentence and policy page

| Field                        | Specification                                                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | DA-TF-NOT-04-A (TCS-NOT-04)                                                                                                                          |
| Level / environment          | Automated page and Worker tests                                                                                                                      |
| Preconditions / input values | Pages booking, account, requests; policy version 1.0 and a test 1.1.                                                                                 |
| Action / event flow          | Read the sentence and link; sign in; load the account; raise the version and load again.                                                             |
| Expected result (oracle)     | Link to `privacy/` on all three pages; consent version and time stored once; version 1.1 marks consent as outdated; policy text equals the document. |
| Execution status             | Not executed; automated checks added with the code, live delivery recorded separately                                                                |

### DA-TF-NOT-05-A — Telegram link code

| Field                        | Specification                                                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | DA-TF-NOT-05-A (TCS-NOT-05)                                                                                                              |
| Level / environment          | Automated, fake Telegram updates and in-memory database                                                                                  |
| Preconditions / input values | Account A and B; code for A; chat 1 and chat 2.                                                                                          |
| Action / event flow          | Send Start with the code from chat 1; repeat; send from chat 2; wait past expiry; disconnect; send a blocked-bot error.                  |
| Expected result (oracle)     | Chat 1 linked to A; repeat and chat 2 rejected; expired code rejected; disconnect removes the row; a blocked-bot error removes the link. |
| Execution status             | Not executed; automated checks added with the code, live delivery recorded separately                                                    |

### DA-TF-NOT-06-A — Request status and reply

| Field                        | Specification                                                                                                                                  |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | DA-TF-NOT-06-A (TCS-NOT-06)                                                                                                                    |
| Level / environment          | Automated, fake FCM and Telegram                                                                                                               |
| Preconditions / input values | Request owned by Anna with push and Telegram; Anna2 with none; Anna3 with push only.                                                           |
| Action / event flow          | Change the status; add an administrator reply; add Anna's own reply; run twice.                                                                |
| Expected result (oracle)     | One push and one Telegram message for Anna per change; none for Anna2; push only for Anna3; own reply sends nothing; second run sends nothing. |
| Execution status             | Not executed; automated checks added with the code, live delivery recorded separately                                                          |

### DA-TF-NOT-07-A — Gate change

| Field                        | Specification                                                                                                                                                     |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | DA-TF-NOT-07-A (TCS-NOT-07)                                                                                                                                       |
| Level / environment          | Automated, fake FCM and Telegram                                                                                                                                  |
| Preconditions / input values | Flight IBE6251 with confirmed, cancelled and unsubscribed tickets, and another flight's ticket.                                                                   |
| Action / event flow          | Change the departure gate B12 to B14; replay; set the same gate again; change the arrival gate.                                                                   |
| Expected result (oracle)     | Only confirmed consenting passengers get one message per channel with new and old gate; replay and same gate send nothing; arrival gate sends a separate message. |
| Execution status             | Not executed; automated checks added with the code, live delivery recorded separately                                                                             |

### DA-TF-NOT-03-A — Browser device states

| Field                        | Specification                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| Test case family / frame     | TCS-NOT-03 / DA-TF-NOT-03-A                                                          |
| Level / environment          | Controlled browser                                                                   |
| Preconditions / input values | Authorized device, granted/denied permission, open/closed tab and account switch.    |
| Action / event flow          | Trigger test alert under each state; observe actual receipt and account association. |
| Expected result (oracle)     | No cross-account alert; denied state clear; results by device/browser recorded.      |
| Execution status             | Not executed; record actual result separately                                        |

### DA-TF-REG-01-A — Direct and legacy navigation

| Field                        | Specification                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-REG-01 / DA-TF-REG-01-A                                                                  |
| Level / environment          | Browser                                                                                      |
| Preconditions / input values | Approved project-base deployment fixture, existing anchor links, authenticated test session. |
| Action / event flow          | Open direct paths, refresh, go back/forward, navigate legacy links and switch locale.        |
| Expected result (oracle)     | Correct destination and shared session/locale; no broken asset path.                         |
| Execution status             | Not executed; record actual result separately                                                |

### DA-TF-REG-02-A — Portfolio feature regression

| Field                        | Specification                                                                                      |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-REG-02 / DA-TF-REG-02-A                                                                        |
| Level / environment          | Browser                                                                                            |
| Preconditions / input values | Baseline app, desktop/mobile; reference fleet, airports and flight fixtures.                       |
| Action / event flow          | Open stats, fleet, renderer controls, destinations, replay, challenge, ATC, gallery and resources. |
| Expected result (oracle)     | Existing interactions retained; rendering fallback and any divergence recorded.                    |
| Execution status             | Not executed; record actual result separately                                                      |

### DA-TF-REG-03-A — Request lifecycle

| Field                        | Specification                                                                                                    |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-REG-03 / DA-TF-REG-03-A                                                                                      |
| Level / environment          | Isolated integration/browser                                                                                     |
| Preconditions / input values | Authorized requester A, requester B and admin test identities.                                                   |
| Action / event flow          | A signs in, submits, reads, chats; admin replies/updates; A cancels eligible request; B attempts unrelated read. |
| Expected result (oracle)     | Valid requests and messages persist; only allowed status updates; B denied.                                      |
| Execution status             | Not executed; record actual result separately                                                                    |

### DA-TF-REG-04-A — PWA update/offline

| Field                        | Specification                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-REG-04 / DA-TF-REG-04-A                                                              |
| Level / environment          | Browser/device                                                                           |
| Preconditions / input values | Supported test browser, static release A and B; private account previously opened.       |
| Action / event flow          | Install; update; reload offline; reconnect and refresh.                                  |
| Expected result (oracle)     | Correct project scope and public cache upgrade; no private data exposed; recovery works. |
| Execution status             | Not executed; record actual result separately                                            |

### DA-TF-SEC-01-A — Authorization partitions

| Field                        | Specification                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-SEC-01 / DA-TF-SEC-01-A                                                               |
| Level / environment          | Isolated integration                                                                      |
| Preconditions / input values | Anonymous, passenger A, passenger B, authorized admin; isolated test records.             |
| Action / event flow          | Exercise normal test interface for respective/foreign data and privileged admin commands. |
| Expected result (oracle)     | Only assigned scope permitted; denied requests do not mutate state.                       |
| Execution status             | Not executed; record actual result separately                                             |

### DA-TF-SEC-02-A — Sanitized artifacts

| Field                        | Specification                                                               |
| ---------------------------- | --------------------------------------------------------------------------- |
| Test case family / frame     | TCS-SEC-02 / DA-TF-SEC-02-A                                                 |
| Level / environment          | Review                                                                      |
| Preconditions / input values | PR artifacts, build output and logs generated from synthetic test fixtures. |
| Action / event flow          | Review for credentials, private request content and subscription tokens.    |
| Expected result (oracle)     | No such data committed or exposed; any discovery blocks release.            |
| Execution status             | Not executed; record actual result separately                               |

### DA-TF-GOV-01-A — Integration evidence

| Field                        | Specification                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-GOV-01 / DA-TF-GOV-01-A                                                             |
| Level / environment          | Review                                                                                  |
| Preconditions / input values | Proposed provider or asset; dated official documentation and licensing records.         |
| Action / event flow          | Review availability, fields, quota, cost and permitted use.                             |
| Expected result (oracle)     | Approval only with documented evidence; unresolved provider assumption remains blocked. |
| Execution status             | Not executed; record actual result separately                                           |

### DA-TF-GOV-02-A — PR traceability

| Field                        | Specification                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------- |
| Test case family / frame     | TCS-GOV-02 / DA-TF-GOV-02-A                                                      |
| Level / environment          | Review                                                                           |
| Preconditions / input values | Proposed implementation PR with issue, requirements, tests and revision.         |
| Action / event flow          | Examine branch/base, results, limitations, rollback and review status.           |
| Expected result (oracle)     | One requirement increment; no unauthorized merge; actual test evidence recorded. |
| Execution status             | Not executed; record actual result separately                                    |

## Owner-refined test frames (2026-12-20)

### DA-TF-BOOK-01-B — Family and unsupported type mapping

| Field                  | Specification                                                                                                                                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Family / frame         | TCS-BOOK-01 / DA-TF-BOOK-01-B                                                                                                                                                                                                                                         |
| Level                  | Unit/browser                                                                                                                                                                                                                                                          |
| Preconditions / inputs | Reported types corresponding to all ten FLEET templates (B747 and A380 added in #116); A318/A319/A320; A330-900; B737-800; two different carriers with same B777-300ER; cargo, invalid and unknown types                                                              |
| Action                 | Resolve a template and load the configured map; inspect actual flight type and UI                                                                                                                                                                                     |
| Oracle                 | Matching family independent of airline; variants share approved template; actual type preserved; no arbitrary fallback; deferred/unknown types cannot be booked; class boundaries and numbered seats, aisles, toilets, kitchens and wings; no airline name on the map |
| Status                 | Passed for version 3 in the unit suite and local browser fixtures. See [test report](test/TEST_REPORT.md).                                                                                                                                                            |

### DA-TF-BOOK-03-C — One passenger, two seats

| Field                  | Specification                                                                                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Family / frame         | TCS-BOOK-03 / DA-TF-BOOK-03-C                                                                                                     |
| Level                  | Integration                                                                                                                       |
| Preconditions / inputs | Eligible F1, account A, two free seats, distinct operation identities                                                             |
| Action                 | Submit requests for different seats concurrently under A; retry winning operation; try another flight                             |
| Oracle                 | At most one active booking on F1 for A; retry returns same reference; eligible booking on another flight possible; no real charge |
| Status                 | Not executed                                                                                                                      |

### DA-TF-BOOK-05-C — Minimal details and read-only confirmed ticket

| Field                  | Specification                                                                                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Family / frame         | TCS-BOOK-05 / DA-TF-BOOK-05-C                                                                                                                                                         |
| Level                  | Integration/browser                                                                                                                                                                   |
| Preconditions / inputs | Separate valid test bookings with full name or nickname only; optional email omitted or supplied; missing identity/class/seat                                                         |
| Action                 | Submit fixtures and read own ticket; inspect public view; attempt passenger seat/class modification or cancellation                                                                   |
| Oracle                 | Name OR nickname sufficient; email optional/private; class and seat required; ticket view works; no self-service changes/cancellation; no exposure of email or excess private details |
| Status                 | Not executed                                                                                                                                                                          |

### DA-TF-BOOK-05-D — Aircraft substitution (policy blocked)

| Field                  | Specification                                                                                                                                                                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Family / frame         | TCS-BOOK-05 / DA-TF-BOOK-05-D                                                                                                                                                                                        |
| Level                  | Integration                                                                                                                                                                                                          |
| Preconditions / inputs | Flight F1 has confirmed bookings for configuration C1; reported type changes to another family C2                                                                                                                    |
| Action                 | Observe the transition and existing ticket snapshots; attempt new reservation with mismatched version                                                                                                                |
| Oracle                 | Policy-specific final outcome is pending; never silently overwrite existing reservations or infer seat compatibility. Proposed safety hold to be approved; no automatic expiration/cancellation/reassignment assumed |
| Status                 | Blocked by owner decision; not executed                                                                                                                                                                              |
