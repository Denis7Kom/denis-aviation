# tools/flight-collector

Local tool that runs on the owner's computer next to the simulator and reports the real flight to Firestore for the public live card, gates and journey timing.

| File                        | Responsibility                                                                                        |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| `run.mjs`                   | Main process: starts the SimConnect reader, matches the VATSIM observation, writes flight state       |
| `stands.mjs`                | Stand and gate matching from positions                                                                |
| `landing.mjs`               | Landing rate from the last touchdown of the simulator                                                 |
| `SimReader.cs`, `build.ps1` | SimConnect reader source and its build script for Windows (needs the MSFS SDK, not in the repository) |

Full description and setup: [FLIGHT_COLLECTOR](../../docs/FLIGHT_COLLECTOR.md). The collector holds credentials only in the owner's environment, never in the repository. It is optional: the live card also works from the public VATSIM feed alone.
