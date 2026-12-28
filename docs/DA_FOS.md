# Denis Aviation Flight Operations System (DA-FOS)

Reference: DA-FOS · Version: 0.1.0 · Status: Draft · Issue: #300

DA-FOS is the next large stage of Denis Aviation: one operating system of the airline that joins the personal flight planner, the schedule, pre-booking, the fleet, pre-flight preparation and pilot analytics. The existing Live Flight, the booking service and SkyClub become its components and are not rewritten. Requirement: DA-FR-182 in [RAD](RAD.md).

This page is the map. A stage gets scenarios, use cases and test cases in [RAD](RAD.md) and [TEST_STRATEGY](TEST_STRATEGY.md) first; only then code. Priorities come from the owner's analysis of 28.12.2026 and are proposals until the owner approves them.

## Lifecycle of a flight

1. Create the flight: the owner, in «Админка» (stage 1).
2. Publish the schedule: the public page «Полёты», part «Расписание» (stage 1).
3. Pre-booking: passengers choose seats on a published flight (stage 2).
4. Recognise the flight: a departure in Live Flight is matched with the planned flight by route and time; its completion gives «Выполнен», no departure gives «Пропущен» (stage 1, DA-FR-184). Tickets and hours of passengers use the same match in stage 2 (it also uses DA-FR-152 and DA-FR-181).
5. Fly the flight: the existing Live Flight and the collector.
6. Complete: history, statistics, SkyClub hours (existing).

The online flight is extended with the stages of planning and pre-booking; its code is not replaced.

## Stages

| Stage | Content                                                    | Priority | Status                                                    |
| ----- | ---------------------------------------------------------- | -------- | --------------------------------------------------------- |
| 1     | Flight planner, schedule, next flight from the schedule    | P0       | Documents in #300 (DA-SC-62 to 64, DA-UC-48 to 50, PLAN)  |
| 2     | Pre-booking of published flights                           | P0       | Not started: needs its own scenarios; touches the booking |
| 3     | Fleet with individual aircraft                             | P1       | Not started                                               |
| 4     | SimBrief integration and pre-flight preparation            | P1       | Not started                                               |
| 5     | Pilot analytics and the personal log (cuts below)          | P1       | Not started                                               |
| 6     | Automatic choice of routes                                 | P1       | Not started                                               |
| 7     | Chains of flights and transfers; vote for new destinations | P2       | Not started                                               |
| 8     | Replay of flights for passengers                           | P2       | Not started                                               |
| 9     | Virtual view from the seat; virtual economy                | P3, P4   | Not started                                               |

## What exists in the repository (checked 28.12.2026, main c09f10b)

| Capability                         | State                                                                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| One current flight                 | `liveFlight/current`, followed from the VATSIM feed or the collector (`booking-service/tracker.js`)              |
| Next flight                        | By hand in «Админка» (`/admin/flight-data`, DA-FR-130) or from the pre-filed VATSIM plan (DA-FR-152)             |
| Own calendar of flights            | Not found                                                                                                        |
| Individual aircraft                | Not found: only types (renderer and cabin templates, [FLEET](FLEET.md))                                          |
| Series of flights                  | Not found                                                                                                        |
| Separate backend and authorisation | Not needed: the planner is a block of «Админка» and uses the owner's identity of the booking service (DA-FR-186) |

## Pilot log (stage 5, section 8.3 of the owner's analysis)

Statistics by aircraft modification and add-on; simulator and network; airport, country and route; day and night; punctuality; planned and actual time; landing quality where telemetry exists; number of virtual passengers carried.

## Stage 1 in short

- The owner plans flights in «Админка»: date and UTC time, ICAO airports, aircraft type, status «Черновик», «Запланирован» or «Опубликован» (DA-FR-183).
- Visitors see only published future flights in «Расписание» (DA-FR-184).
- The home card shows the nearest published flight when nothing stronger exists (DA-FR-185).
- Writing is for the owner only; Firestore rules refuse the rest (DA-FR-186).

Object names for the code (collection of planned flights, fields) are not invented here: they are proposed in the list of files and functions that the owner approves before any code is written.

## Open decisions for the owner

1. Order of the next flight: live, then by hand, then VATSIM plan, then schedule (DA-FR-185). Alternative: the schedule above the VATSIM plan.
2. A flight is recognised by route and a departure within 3 hours of the plan; with no such departure it is «Пропущен» (DA-FR-184). Alternative: another limit, or closing by hand only.
3. Aircraft type: proposed are only the types of the site (DA-FR-183). Alternative: any ICAO type.
4. The public schedule shows date, time, route and type; the callsign and the note are for the owner only (DA-FR-184). Alternative: show them too.
5. Stage 2 and the privacy policy: a notice that booking has opened needs a change of the policy (see RAD, open decisions).
6. Deployment: stage 1 changes the booking service and the Firestore rules. Merging a pull request deploys neither; the deployment of `denis-aviation-booking` and the publication of the rules each wait for the owner's separate word.
