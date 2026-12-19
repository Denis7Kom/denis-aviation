# Architecture decision register

Reference: DA-ADR · Version: 0.1.0 · Status: Draft

Accepted scope means the owner approved inclusion in the specification, not authorization to modify production. Pending decisions require evidence and an explicit choice before dependent implementation.

| ID     | Decision                                                  | Status                  | Consequence                                                            |
| ------ | --------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------- |
| ADR-01 | Retain static GitHub Pages with physical directory pages  | Accepted scope          | Shared navigation and build-time templates; no SPA fallback dependency |
| ADR-02 | Preserve RU/EN/IT and existing request functionality      | Accepted scope          | Phase-zero migration must pass regression before passenger development |
| ADR-03 | Separate requests from the passenger booking domain       | Proposed design         | Avoid changing established request semantics; evaluate shared identity |
| ADR-04 | Trusted atomic seat reservation, zero real payment        | Accepted scope / design | Concurrency and authorization are release gates                        |
| ADR-05 | Use verified elapsed hours for SkyClub progression        | Accepted scope          | Duplicate credits and invalid completion must be handled               |
| ADR-06 | Select passenger backend and test environment             | Pending                 | Compare capabilities, quotas, cost, migration and access controls      |
| ADR-07 | Choose flight observation and stable flight identity      | Pending                 | Verify fields, CID, reconnect behavior and completion evidence         |
| ADR-08 | Set cabin configuration, fare premiums and booking cutoff | Pending                 | Booking design and tests depend on exact approved values               |
| ADR-09 | Select METAR, radio and stand data sources                | Pending                 | Verify licensing, reliability and provenance; define fallback          |
| ADR-10 | Set public consent, ranking and airport counting rules    | Pending                 | Public leaderboard and private map cannot be finalized                 |
| ADR-11 | Set retention, deletion, recovery and audit policy        | Pending                 | Resolve before collecting new passenger data                           |
| ADR-12 | Select passenger notification channels and event policy   | Pending                 | Gate-change scope is accepted; other events and channels need review   |

For each pending decision, record alternatives, evidence, selection, rationale, approval date, affected requirements, migration impact and reversibility. Do not silently convert a proposal into a binding requirement.

See [RAD](RAD.md), [owner refinements](FUTURE_VATSIM_PASSENGER_EXPERIENCE.md) and [roadmap](ROADMAP_TRACEABILITY.md).
