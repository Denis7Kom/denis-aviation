# Engineering documentation baseline

> **4.45.2 — current reference.** The original 3.11.1 inventory below is historical. The [current 4.45.2 baseline](CURRENT_BASELINE.md) supersedes its as-is claims; the [requirement inventory](IMPLEMENTATION_INVENTORY.md) distinguishes code from acceptance.

| Field     | Value                                             |
| --------- | ------------------------------------------------- |
| Reference | DA-DOC-001                                        |
| Version   | 0.1.0                                             |
| Date      | 2026-12-19                                        |
| Baseline  | 3.11.1 / 60456ea5f19f7fdb75931126a8ac0a7620911266 |
| Status    | Draft                                             |
| Owner     | Denis7Kom                                         |

## Evidence and status

AS-IS describes repository evidence; TO-BE describes approved future scope. Implementation and verification are independent. Use Implemented, Partially Implemented, Planned, Proposed or Deprecated for implementation and Verified, Partially Verified or Not Verified for verification. A source inspection is not an end-to-end test.

Process and governance: [Scrum-inspired process](SCRUM.md), [working agreement](TEAM_CONTRACT.md), [project governance](PROJECT_GOVERNANCE.md) and [review records](meetings/README.md). Runtime: Node.js 24 is pinned in `.nvmrc` and used by CI (decision recorded in #97); `functions/` stays on Node 22.

## Inventory

| Subsystem                                           | Evidence                                                             | Operational verification      |
| --------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------- |
| Portfolio and static statistics                     | index.html                                                           | Not verified in this audit    |
| Fleet and procedural aircraft                       | src/data/aircraft.js, src/aircraft/geometry.js, aircraft-renderer.js | Historical checks only        |
| Airport network, replay, flight challenge, ATC demo | src/main.js, src/data/                                               | Historical checks only        |
| Gallery and resources                               | gallery-data.js, index.html, aviation-resources.css                  | Not verified                  |
| Requests, account, chat, administration             | requests.html, requests.js, firestore.rules                          | Mock/emulator coverage exists |
| Optional server request service                     | functions/index.mjs, functions/domain.mjs                            | Deployment unverified         |
| Browser push                                        | sw.js, telegram-notifier/browser-push.js                             | Known reliability work #47–51 |
| Telegram                                            | telegram-notifier/worker.js                                          | Owner reports not operational |
| PWA                                                 | manifest.webmanifest, sw.js, pwa.js                                  | Not verified                  |
| Build, CI and release                               | package.json, scripts/, .github/workflows/                           | Not executed in this audit    |

## Known documentation discrepancies

README describes bilingual content and port 8000; current HTML supports RU/EN/IT and package.json uses port 4173. Historical notification guides require reconciliation with the newer Worker push path. Preserve dated observations rather than treating them as current test results.

## Telegram defect

> Closed on 2026-12-21: Telegram works, the owner confirmed the delivery with the details of a request (#66, #131). The text below records the baseline 3.11.1.

DA-FR-NOT-001: restore administrator Telegram notifications for new requests. Historical scheduled invocation on 2026-10-29 reported Missing Worker configuration. Current root cause is unknown. Check active bindings privately, preserve D1 state, verify authorized test delivery and retry behaviour without personal data. See telegram-notifier/README.md. Telegram issue #66; reuse shared diagnostic findings from #47 and avoid duplicating browser-push issues #48–51.

## Planned documentation

SOW, RAD, SDD, DPD, ODD, ICD, data model, design system, diagrams, mockups, security and privacy, threat model, risk register, decisions, roadmap, backlog, traceability, test plan and specifications, incident and summary reports, pipeline, deployment, release, rollback, configuration, monitoring and user/admin/maintenance manuals. Existing documents will be reconciled, not silently discarded.

No production changes are authorized by this baseline.
