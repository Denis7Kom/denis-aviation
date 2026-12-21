# Security and privacy review

Status: reconstructed from documents. Not minutes of a live meeting.

| Field          | Value                             |
| -------------- | --------------------------------- |
| Date           | not recorded                      |
| Participants   | not recorded                      |
| Related issues | #73, #89 and the repository audit |

## Question

Are trust boundaries, data handling and dependencies under control.

## Evidence

- [security-review](../security-review.md) (dated 30 October 2026, Russian)
- [SECURITY_PRIVACY_RISKS](../SECURITY_PRIVACY_RISKS.md) and [SECURITY.md](../../SECURITY.md)
- Firestore rules tests (`npm run test:firestore-rules`), CodeQL and dependency review workflows

## What the documents show

Firestore rules deny browser access to booking data and to the public ranking collection; trusted decisions are in the Worker. The public top-three list exposes only nickname, tier and duration. A repository audit on 2026-12-21 produced findings that the owner reviewed; empty required checks on `main` and automatic merging of release pull requests were declared intentional.

## Open points

The review does not cover live Firebase or Cloudflare configuration, penetration testing or legal advice. A formal pre-4.0.0 security pass is still to do.

## Not asserted

This record does not claim a meeting date, attendees, an approval or an executed test. See the [honesty rule](README.md#honesty-rule).
