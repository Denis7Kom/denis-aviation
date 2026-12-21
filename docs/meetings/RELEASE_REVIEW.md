# Release review

Status: reconstructed from documents. Not minutes of a live meeting.

| Field          | Value        |
| -------------- | ------------ |
| Date           | not recorded |
| Participants   | not recorded |
| Related issues | #102, #105   |

## Question

Does versioning and release work without manual steps.

## Evidence

- [RELEASE](../RELEASE.md) and the [workflows](../../.github/workflows/README.md)
- Latest tag recorded at the time of writing: v3.12.0; version 4.0.0 is not released

## What the documents show

The Automatic version workflow opens and merges release pull requests; it was made idempotent for an existing release branch (#102). The version is never set by hand.

## Open points

Whether the next automatic release completes end to end on the live repository is not verified here.

## Not asserted

This record does not claim a meeting date, attendees, an approval or an executed test. See the [honesty rule](README.md#honesty-rule).
