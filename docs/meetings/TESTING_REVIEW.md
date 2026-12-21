# Testing review

Status: reconstructed from documents. Not minutes of a live meeting.

| Field          | Value        |
| -------------- | ------------ |
| Date           | not recorded |
| Participants   | not recorded |
| Related issues | #99, #113    |

## Question

Is there enough verification, and is it reliable.

## Evidence

- [TEST_STRATEGY](../TEST_STRATEGY.md), [TP](../test/TP.md), [TEST_REPORT](../test/TEST_REPORT.md) (evidence date 2026-12-19/20)
- [tests/](../../tests/README.md) and the Code checks workflow

## What the documents show

Automated tests run in `npm run check` and the emulator suite. A flaky booking test (#99) was caused by the test assuming which of two concurrent users wins; it was rewritten and passed 60 repeated runs. A contract test pins the home page and stylesheet to reviewed hashes.

## Open points

Browser, accessibility and end-to-end checks on the deployed site are not recorded in the test report. Test cases in the strategy are specifications, not results.

## Not asserted

This record does not claim a meeting date, attendees, an approval or an executed test. See the [honesty rule](README.md#honesty-rule).
