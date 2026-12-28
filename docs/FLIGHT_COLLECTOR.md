# Flight collector setup

The owner-only collector uses the installed Microsoft Flight Simulator 2020 SDK. It reads aircraft and parking data through SimConnect. It sends observations through Firebase's existing verified Google owner identity. It makes no simulator control calls.

The collector is optional. Without it the booking service follows the flight from the VATSIM feed (DA-FR-145). The collector adds stands, exact pushback detection and block times to the second.

## Build and start on Windows

Run these commands from the repository root in PowerShell with Node 24.12 or later (see `.nvmrc`). Set `-Sdk` to the installed MSFS 2020 SDK directory if it differs from the default.

```powershell
$readerPath = & ./tools/flight-collector/build.ps1 -Sdk 'C:\MSFS SDK'
node tools/flight-collector/run.mjs $readerPath
```

Open the simulator and load the aircraft before starting the collector. Sign in to the site as the verified owner and open **Админка** in the Cabinet menu. In the **Гейты** card open **Подключить симулятор** and enter the collector's local pairing code. If the browser asks for local network access, allow it only on the owner's trusted site. Pairing hands a short-lived Firebase ID token to the collector over loopback. The collector stores the token only in memory. Pair again when the collector reports expiry, and stop it with Ctrl+C when finished.

The status and gate controls depend on the Issue #72 Firestore rules. Apply those rules to a test project first and obtain explicit owner approval before any production rules deployment. The local emulator and generated fixtures can validate authorization and lifecycle behavior without opening a request or changing the production database.

## Operation

- The collector matches its own aircraft position with the configured VATSIM CID before publishing. The two positions may differ by 5 nm plus the distance flown since the feed's position, which is up to a minute old (DA-FR-181). It accepts a fresh simulator tug attachment or the GSX pushback freeze variable as pushback. The [GSX Pro developer guide](https://studylib.es/doc/9363554/gsx-manual-msfs) describes the freeze signal. SimConnect reads this value without changing it. Taxi-out needs forward movement with no reported tug attachment. If GSX does not expose a compatible signal, the collector may report an unknown phase and booking stays closed. Verify the signal before relying on phase-based booking.
- After takeoff, the collector tracks observed flight progression, landing, taxi-in and stationary arrival. Disconnects or gaps without arrival evidence remain uncertain. Block timing stays reliable only while one collector session observes the flight without a gap longer than 90 seconds; each collector start has a new session id, so a restart during the flight clears reliability and automatic SkyClub credit waits for owner review (Issue #85). The owner can close an uncertain flight without recording completion. A confirmed turnaround on the same connection can start a distinct flight after a completed arrival.
- Gate matching uses the scenery's parking data, sustained stationary evidence, heading and a strict single-candidate distance check. Unknown or ambiguous stands are left blank. The owner panel supports separate manual departure, planned arrival and actual arrival assignments. Clearing a manual entry restores the simulator estimate when one exists. Manual edits are audited. If the aircraft is stationary after taxi-in and the geometry match is unknown, the owner can confirm the actual stand from the same form. This action records the confirmation and completes the flight atomically. Merely stopping on the ground does not complete the flight.
- The landing rate comes from `PLANE TOUCHDOWN NORMAL VELOCITY` ([MSFS SDK](https://docs.flightsimulator.com/html/Programming_Tools/SimVars/Aircraft_SimVars/Aircraft_Misc_Variables.htm)): the speed along the ground normal at the last touchdown. It is sent only when it has changed since the aircraft was in the air, so the value of the flight before is not taken. The flight log takes it, and the owner can still correct it (DA-FR-231). A reader built before 28 December 2026 does not send it: build it again after the new Firestore rules are published.
- The Home page can show a display estimate without the collector. After 30 minutes of continuously observed stationary time near departure it can show **Pushback**. This timer does not affect eligibility, a confirmed phase, gate assignments or flight history.
- The public panel reads the minimal current projection and the corresponding public gates when the VATSIM session matches. Historical records and audit events are restricted to the verified owner.

## Verification

Run `npm run check` and `npm run test:firestore-rules`. `tests/flight-collector.cjs` runs the program through whole flights with a replaced simulator, feed and Firestore (TCS-TRACK-07); it does not replace the flight in the real simulator. Compile the local reader with `tools/flight-collector/build.ps1`. Record a controlled MSFS 2020 + GSX ground sequence consisting of parked, active pushback and first forward taxi movement. Confirm actual gate behavior against the loaded scenery, including an ambiguous stand and a parked arrival. Verify that closing the collector makes the trusted state ineligible after its freshness window.

For SkyClub credit, the collector now records the first observed pushback or movement from the departure stand as `blockOffAt` and the verified parked arrival as `blockOnAt`. A missed or incompatible observation sets `timingReliable` to false for that flight. Old records without these fields cannot earn automatic credit. Check a full uninterrupted flight and a deliberately interrupted one before claiming live timing acceptance.
