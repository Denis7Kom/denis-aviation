# Architecture review

Status: reconstructed from documents. Not minutes of a live meeting.

| Field          | Value         |
| -------------- | ------------- |
| Date           | not recorded  |
| Participants   | not recorded  |
| Related issues | #97, #89, #73 |

## Question

Are the module boundaries, data flows and decisions sound.

## Evidence

- [SDD](../SDD.md), [ODD](../ODD.md), [ICD](../ICD.md), [architecture](../architecture.md)
- [DECISION_REGISTER](../DECISION_REGISTER.md): ADR-08 (cabins, fare, cutoff), ADR-10 (top passengers), ADR-14 (filed plan read by the Worker)

## What the documents show

Browsers never write booking data; the Cloudflare Worker decides availability, fare and ownership. The filed flight plan is read by the Worker from the VATSIM feed, not by the owner's PC. The repository moved to Node 24 while Cloud Functions stay on Node 22. Pages are generated from `src/pages` and bundles from `src/` with esbuild.

## Open points

Telegram and browser push delivery are not verified in production (#47 to #51, #66).

## Not asserted

This record does not claim a meeting date, attendees, an approval or an executed test. See the [honesty rule](README.md#honesty-rule).
