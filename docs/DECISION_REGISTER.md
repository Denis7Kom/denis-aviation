# Architecture decision register

Reference: DA-ADR · Version: 0.1.1 · Status: Draft

Accepted scope means the owner approved inclusion in the specification, not authorization to modify production. Pending decisions require evidence and an explicit choice before dependent implementation.

| ID     | Decision                                                  | Status                                                                | Consequence                                                                                                                                                                                                                    |
| ------ | --------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ADR-01 | Retain static GitHub Pages with physical directory pages  | Accepted scope                                                        | Shared navigation and build-time templates; no SPA fallback dependency                                                                                                                                                         |
| ADR-02 | Preserve RU/EN/IT and existing request functionality      | Accepted scope                                                        | Phase-zero migration must pass regression before passenger development                                                                                                                                                         |
| ADR-03 | Separate requests from the passenger booking domain       | Proposed design                                                       | Avoid changing established request semantics; evaluate shared identity                                                                                                                                                         |
| ADR-04 | Trusted atomic seat reservation, zero real payment        | Accepted scope / design                                               | Concurrency and authorization are release gates                                                                                                                                                                                |
| ADR-05 | Use verified full-flight hours for SkyClub progression    | Accepted design (2026-12-20)                                          | Block-off to parked arrival, including ground movement; one credit, with auditable reversal and correction                                                                                                                     |
| ADR-06 | Select passenger backend and test environment             | Pending                                                               | Compare capabilities, quotas, cost, migration and access controls                                                                                                                                                              |
| ADR-07 | Choose flight observation and stable flight identity      | Pending                                                               | Verify fields, CID, reconnect behavior and completion evidence                                                                                                                                                                 |
| ADR-08 | Set cabin configuration, fare premiums and booking cutoff | Accepted scope (2026-12-20); substitution and fare validation pending | Eight approved layouts; EUR 0.07/km great-circle distance, approved factors, max premium, pushback eligible until taxi-out; no manual closure; one seat/account/flight                                                         |
| ADR-09 | Select METAR, radio and stand data sources                | Pending                                                               | Verify licensing, reliability and provenance; define fallback                                                                                                                                                                  |
| ADR-10 | Set public consent, ranking and airport counting rules    | Private airport counting accepted; public ranking pending             | Distinct actual departure/arrival airports on credited booked journeys; public consent and ties remain in #73                                                                                                                  |
| ADR-11 | Set retention, deletion, recovery and audit policy        | Pending                                                               | Resolve before collecting new passenger data                                                                                                                                                                                   |
| ADR-12 | Select passenger notification channels and event policy   | Pending                                                               | Gate-change scope is accepted; other events and channels need review                                                                                                                                                           |
| ADR-13 | Align development and CI on Node.js 24                    | Accepted (owner, 2026-12-21)                                          | `.nvmrc` is the single version source for CI; firebase 13 and rules-unit-testing 6 require Node >=24.12. `functions/` stays on Node 22 until Firebase Functions Node 24 support is verified and a deployment is approved (#96) |

For each pending decision, record alternatives, evidence, selection, rationale, approval date, affected requirements, migration impact and reversibility. Do not silently convert a proposal into a binding requirement.

See [RAD](RAD.md), [owner refinements](FUTURE_VATSIM_PASSENGER_EXPERIENCE.md) and [roadmap](ROADMAP_TRACEABILITY.md).

### ADR-08 refinement — accepted and pending

| Accepted scope                                                                                                  | Pending decision                                                                                          |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Eight [approved airline-neutral layouts](CABIN_LAYOUTS_DESIGN.md) mapped from reported type; A380/B747 deferred | —                                                                                                         |
| Distance-based fictional fare: EUR 0.07/km, class/seat factors in RAD, no stacking; 100% discount               | Airport coordinate data source and rounding validation; numbers approved in RAD                           |
| Eligible through pushback, no manual early closure, automatic close before takeoff                              | Approved: close automatically at start of taxi-out                                                        |
| One active booking per account/flight; private ticket viewing; passenger edits/cancellation deferred            | Deferred: aircraft substitution after booking; no approved expiry, automatic reassignment or cancellation |
| Full name or nickname, optional private email, required class/seat                                              | Retention and deletion under ADR-11                                                                       |

A protective hold on affected new reservations is a proposed design safeguard while the aircraft substitution policy is unresolved; existing confirmed records must not be silently overwritten. Owner authorizes issue-based development and review/merge workflow; deployment and billing changes remain separately controlled.

## Revision history

| Version | Date       | Change                         |
| ------- | ---------- | ------------------------------ |
| 0.1.1   | 2026-12-21 | Added ADR-13, Node.js 24 (#96) |
