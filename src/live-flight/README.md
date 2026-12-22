# src/live-flight

The live flight card on the home page. Reads the public VATSIM feed for the owner's account and shows the route summary, phase, weather of both airports, radio frequency and arrival times.

| File                                | Responsibility                                                                          |
| ----------------------------------- | --------------------------------------------------------------------------------------- |
| `main.js`                           | Page controller: polling, rendering, language, reservation link                         |
| `state.js`                          | Parses the feed into an observation (live, stale, offline, unavailable)                 |
| `sources.js`                        | Network, radio and METAR fetches with timeouts                                          |
| `weather.js`                        | METAR decoding                                                                          |
| `weather-words.js`                  | The decoded report in plain RU/EN/IT words                                              |
| `stations.js`                       | Controllers on air and ATIS of an airport                                               |
| `eta.js`                            | Planned, estimated and actual arrival times and delay                                   |
| `summary.js`                        | Route progress by flight phase; whole recorded pilot hours                              |
| `pilot-time.js`, `pilot-hours.json` | Recorded pilot minutes and the snapshot refreshed by `scripts/refresh-vatsim-hours.mjs` |

Requirements: [RAD](../../docs/RAD.md) DA-FR-101 to 106, 120, 123, 171, 172. Tests: `tests/live-flight*.cjs`. The owner's VATSIM CID is a constant in `state.js`.
