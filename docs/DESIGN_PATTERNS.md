# Design patterns and applicability

Reference: DA-PAT · Version: 0.1.0 · Status: Review draft

TaxiLux documents named patterns for specific working modules. Denis Aviation records its own interfaces and proposed patterns below. The names identify design options, not claims that a pattern has already been implemented.

| Pattern             | Application                                                                                                                           | Status and verification                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Adapter             | Translate external VATSIM, METAR, radio and stand inputs into a normalized observation with source, timestamp and freshness.          | Proposed; verify actual provider contract, missing inputs and errors in TCS-LIVE-01, 03 and TCS-WX-01.        |
| Facade              | A stable boundary for shared page initialization or trusted booking operations, so callers do not depend on storage/provider details. | Proposed; choose concrete modules only after approved design. TCS-REG-01 and TCS-BOOK-02–05.                  |
| Repository / ledger | Isolate persistence of reservations and loyalty credits while enforcing atomicity and auditable reversals.                            | Conceptual; backend undecided. TCS-BOOK-03 and TCS-LOYAL-01.                                                  |
| State machine       | Make flight and delivery transitions explicit, distinguishing uncertain disconnect, completion and provider acceptance.               | Conceptual diagrams in [architecture diagrams](ARCHITECTURE_DIAGRAMS.md). TCS-LIVE-02 and TCS-NOT-01–03.      |
| Proxy               | Consider only if a verified external integration requires a trusted boundary or controlled caching.                                   | Not a committed component; do not add a generic proxy or paid service without approval and a documented need. |

See [SDD](SDD.md) and [ICD](ICD.md). Reuse patterns where they simplify actual dependencies, not merely to match another project's document names.
