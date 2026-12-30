# Denis Aviation Flight Operations System (DA-FOS)

> **4.45.2 — current reference.** The dated stage inventory below is preserved; the current release contains flight schedule, gates, tracking, log, checklist, briefing, fleet, economy and staff/member workflows. [Current baseline](CURRENT_BASELINE.md) records present code; stage-level operational acceptance still requires its own records.

Reference: DA-FOS · Version: 0.2.12 · Status: Draft · Issues: #300, #307, #317, #319, #321, #323, #325, #327, #329, #331

DA-FOS is the next large stage of Denis Aviation: one operating system of the airline that joins the personal flight planner, the schedule, pre-booking, the fleet, pre-flight preparation and pilot analytics. The existing Live Flight, the booking service and SkyClub become its components and are not rewritten. Requirement: DA-FR-182 in [RAD](RAD.md).

This page is the map. A stage gets scenarios, use cases and test cases in [RAD](RAD.md) and [TEST_STRATEGY](TEST_STRATEGY.md) first; only then code. Priorities come from the owner's analysis of 28.12.2026. The owner approved the documents of stage 1 on the same day; the later stages are proposals.

## Lifecycle of a flight

1. Create the flight: the owner, in «Админка» (stage 1).
2. Publish the schedule: the public page «Полёты», part «Расписание» (stage 1).
3. Pre-booking: passengers choose seats on a published flight (stage 2).
4. Recognise the flight: a departure in Live Flight is matched with the planned flight by route and time; its completion gives «Завершён», no departure gives «Отменён» (stage 1, DA-FR-184). Tickets and hours of passengers use the same match in stage 2 (it also uses DA-FR-152 and DA-FR-181).
5. Fly the flight: the existing Live Flight and the collector.
6. Complete: history, statistics, SkyClub hours (existing).

The online flight is extended with the stages of planning and pre-booking; its code is not replaced.

## Stages

| Stage | Content                                                                      | Priority | Status                                                   |
| ----- | ---------------------------------------------------------------------------- | -------- | -------------------------------------------------------- |
| 1     | Flight planner, schedule, next flight from the schedule                      | P0       | Built in #300 (DA-SC-62 to 65, DA-UC-48 to 50, PLAN)     |
| 2     | Pre-booking of published flights                                             | P0       | Built in #307 (DA-SC-67 to 71, DA-UC-51 to 53, TCS-PRE)  |
| 3     | Fleet with individual aircraft                                               | P1       | Built in #319 (DA-SC-74 to 76, DA-UC-55, 56, FLT)        |
| 4     | SimBrief integration and pre-flight preparation                              | P1       | Built in #321 (DA-SC-77, 78, DA-UC-57, TCS-BRF)          |
| 5     | Pilot analytics and the personal log (cuts below)                            | P1       | Built in #323 (DA-SC-79, 80, DA-UC-58, TCS-LOG)          |
| 6     | Automatic choice of routes                                                   | P1       | Built in #325 (DA-SC-81, 82, DA-UC-59, TCS-RTE)          |
| 7     | Chains of flights and transfers; vote for new destinations                   | P2       | Built in #327 (DA-SC-83 to 86, DA-UC-60 to 62, CON, VOT) |
| 8     | Replay of flights for passengers                                             | P2       | Built in #329 (DA-SC-87, 88, DA-UC-63, TCS-RPL)          |
| 9     | Virtual economy; the view from the seat is dropped by the owner (28.12.2026) | P4       | Built in #331 (DA-SC-89, 90, DA-UC-64, TCS-ECO)          |

## What exists in the repository (checked 28.12.2026, main c09f10b)

| Capability                         | State                                                                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| One current flight                 | `liveFlight/current`, followed from the VATSIM feed or the collector (`booking-service/tracker.js`)              |
| Next flight                        | By hand in «Админка» (`/admin/flight-data`, DA-FR-130) or from the pre-filed VATSIM plan (DA-FR-152)             |
| Own calendar of flights            | Not found                                                                                                        |
| Individual aircraft                | Since #319: `booking-service/fleet.js`; before only types (renderer and cabin templates, [FLEET](FLEET.md))      |
| Series of flights                  | Since #327: «Следующий участок» and `booking-service/connections.js`                                             |
| Separate backend and authorisation | Not needed: the planner is a block of «Админка» and uses the owner's identity of the booking service (DA-FR-186) |

## Pilot log (stage 5, section 8.3 of the owner's analysis)

Statistics by aircraft modification and add-on; simulator and network; airport, country and route; day and night; punctuality; planned and actual time; landing quality where telemetry exists; number of virtual passengers carried.

## Stage 1 in short

- The owner plans flights in «Админка»: date and UTC time, ICAO airports, aircraft type, status «Черновик», «Запланирован» or «Опубликован» (DA-FR-183).
- Visitors see only published future flights in «Расписание» (DA-FR-184).
- The home card shows the nearest published flight when nothing stronger exists (DA-FR-185).
- Writing is for the owner only; Firestore rules refuse the rest (DA-FR-186).

Code: `booking-service/schedule.js` keeps all flights in one document `flightSchedule/current` (one read a minute instead of one per flight); `src/admin/schedule.js` is the block of the owner, `src/schedule/main.js` the public part.

## Stage 2 in short (#307)

- Tickets of a published flight are sold from its publication, without a plan in VATSIM (DA-FR-188, 189).
- The published flight and the live flight are one record, so tickets need no transfer and hours are credited as today (DA-FR-191).
- A cancelled flight cancels its tickets (DA-FR-193).
- A replaced ticket, a cancelled flight and a new departure time are announced in every channel that is on (DA-FR-197, #314; DA-FR-198, #317).
- Only the administrator cancels a ticket, in «Кто на борту»; a passenger cannot (DA-FR-199, #317).

## Stage 3 in short (#319)

- On the base of Volanta: an aircraft is made by its first flight, follows its flights by itself and has a location, hours and a history (DA-FR-200, 201). Volanta has no public access to its data that we could find, so the values it already holds are entered once by hand (DA-FR-204).
- The registration comes from the filed plan: SimBrief writes it as `REG/` in the remarks. On 28.12.2026 1902 of 2015 pilots in the VATSIM feed had it.
- Code: `booking-service/fleet.js` keeps the fleet in one document `fleet/current`; `src/fleet/main.js` is the public part, `src/admin/fleet.js` the block of the owner.

## Stage 4 in short (#321)

- SimBrief gives the last plan of a pilot by the Pilot ID, without a key ([documentation](https://developers.navigraph.com/docs/simbrief/fetching-ofp-data)); a new plan is made in SimBrief itself, opened by a link with the values of the flight ([guide](https://forum.navigraph.com/t/dispatch-redirect-guide/5299)). Making plans from our site would need a key of Navigraph and is not used.
- Code: `booking-service/simbrief.js` reads the plan, `booking-service/briefing.js` keeps it in `flightBriefings/<flight>` and computes the list, `src/admin/briefing.js` is the block of the owner.

## Stage 5 in short (#323)

- The section «Записано в Volanta» keeps the totals of Volanta. Volanta has no public access to its data that we could find, so the site counts its own flights apart from them and the two are never added up.
- The numbers are computed in the browser from the public log; the service only writes one entry per completed flight. Code: `booking-service/flight-log.js`, `booking-service/night.js`, `src/flight-log/`, `src/admin/flight-log.js`.
- The landing rate is entered by the owner. Reading it from the simulator needs a new build of the collector's reader on the owner's computer and is still open.

## Stage 6 in short (#325)

- where2fly finds the airports ([API](https://where2fly.today/api)); our service only asks, filters and hands the route to the planner. Airlines and real routes are not in its API by the terms of its data provider.
- The key is free for non-commercial use and is given by the author on Discord. Keys may be bound to an IP address; a Worker has no fixed one, so the key must be without this binding. It is entered as the Worker secret `WHERE2FLY_KEY`.
- Code: `booking-service/where2fly.js` asks, `booking-service/route-finder.js` checks and filters, `src/admin/route-finder.js` is the block of the owner.

## Stage 7 in short (#327)

- A chain is not a record of its own: flights connect by their airports and times, so a moved or cancelled flight never leaves a wrong chain behind. The limits, 60 minutes and 24 hours, follow the practice of airlines for a connection.
- A journey is booked flight by flight. Every ticket stays an ordinary ticket, so changes of aircraft, notices and hours work as before.
- The vote is one document `destinationVote/current` with numbers only; the choice of a passenger is in the closed data of the account.
- Code: `booking-service/connections.js`, `booking-service/vote.js`, `src/schedule/main.js`, `src/vote/main.js`, `src/admin/vote.js`.

## Stage 8 in short (#329)

- The record is the real track from the VATSIM feed, one point a minute, in one document `flightTracks/<flight>`; `flightTracks/index` lists the flights that can be replayed. The points are one text field, so that the minute task of a free Worker reads 12 hours of flight in a few milliseconds.
- A flight without a record has no replay: a great circle between two airports would not be the flight of the passenger.
- Code: `booking-service/flight-track.js` records and gives the track, `src/replay/track.js` computes a moment, `src/replay/player.js` draws it for «Кабинет» and «Админка».

## Stage 9 in short (#331)

- One model with five rates, computed from the flight log at every reading: nothing but the rates is stored, so new rates change the past too.
- Real passengers are few and fly with a discount, so the revenue is that of a normally filled aircraft at the fares of the site. The money is virtual, and only the owner sees it.
- The fuel has one rate per seat and km for all types: the project has no verified table of consumption by type.
- Code: `booking-service/economy.js`, `src/admin/economy.js`, document `virtualEconomy/current`.

## Decisions of the owner (28.12.2026)

1. The next flight: live, then the VATSIM plan, then the schedule (DA-FR-185). The flight entered by hand is a line of the live flight only.
2. A flight is recognised by route and a departure within 3 hours of the plan. The final statuses follow airline practice: «Завершён» after the landing, however long the flight lasts (the owner flies up to 12 hours), «Отменён» without a departure (DA-FR-184).
3. Aircraft types: only the types of the site (DA-FR-183).
4. The public schedule shows date, time, route and type; the callsign and the note are for the owner only (DA-FR-184).
5. The owner cancels a flight by hand, as an airline does; the mark «Отменён» stays in public until the planned departure (DA-FR-184).
6. Another aircraft after the sale: the service seats the passengers again in the same class, then in the class below; a ticket is cancelled only when there are more passengers than seats (DA-FR-192).
7. The fare without a filed plan uses the estimated block time, distance / 830 km/h + 30 minutes, for published flights only; the rule of #89 stays for every other flight (DA-FR-190).
8. A change of aircraft cancels the old ticket and puts a new one, «Замена борта», below it, with a realistic animation (DA-FR-195, 196).
9. A passenger does not cancel a ticket; the administrator can (DA-FR-199).
10. Sources of the later stages: the fleet follows the site and Volanta; stage 4 uses SimBrief; stage 5 joins what the site has; stage 6 uses the service where2fly; stages 7 to 9 follow, without the view from the seat.

## Still open

- The landing rate comes from the simulator by itself (#344) after the owner has built the reader again; not verified in the real simulator.
- Deployment: merging a pull request deploys neither the booking service `denis-aviation-booking` nor the Firestore rules; each waits for the owner's separate word.
