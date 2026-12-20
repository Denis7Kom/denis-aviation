# Interface control document

Reference: DA-ICD · Version: 0.1.0 · Status: Draft  
Baseline: 3.11.1 / 60456ea5. Future contracts are conceptual and are not implemented or approved API schemas.

## Existing integration boundaries

| Boundary                                    | Repository evidence                                                                              | Contract and operational status                                                                                                                                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser → Firebase Auth                     | [requests.js](../requests.js)                                                                    | Google sign-in supports request users. Actual deployed provider configuration and session behavior require verification.                                                                                            |
| Browser → Firestore                         | [firestore.rules](../firestore.rules), requests.js                                               | Rules govern direct client access and validation. `requestService/config` controls whether direct creation or the optional trusted path is used. Inspect active configuration before claiming which path is in use. |
| Browser → optional callable request service | [functions/index.mjs](../functions/index.mjs), [deployment guide](request-service-deployment.md) | Trusted path is present in the repository; activation and deployment are unverified. Rules and privileged server IAM are separate controls.                                                                         |
| Worker → Firestore → Telegram               | [notifier README](../telegram-notifier/README.md), [worker.js](../telegram-notifier/worker.js)   | Scheduled processing reads requests and sends a generic alert. The owner reports failure; live state and cause are unverified. Historical README describes a five-minute schedule and cursor behavior.              |
| Browser/service worker → push delivery      | [sw.js](../sw.js), [browser-push.js](../telegram-notifier/browser-push.js)                       | Existing client, worker and push code are evidence of an implementation, not successful delivery. Follow issues #47–51.                                                                                             |
| GitHub Pages → browser                      | [manifest.webmanifest](../manifest.webmanifest), [sw.js](../sw.js)                               | Static assets and a PWA shell; Pages deployment does not by itself deploy Firebase rules, functions or Cloudflare Worker.                                                                                           |

No live provider configuration, external endpoint availability or deployed version was checked for this document. Do not copy credentials, device tokens or real request data into examples.

## Proposed external observations

| Adapter          | Minimum conceptual result                                                                  | Unknowns and failure behavior                                                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Live flight feed | Source, observation time, freshness, known session and flight fields                       | Verify VATSIM data fields, refresh limits, terms, CID and whether any cumulative statistics are available. Missing fields are absent, not guessed.                                   |
| Radio            | Source, observation time, known radio frequency and optional controller identity           | Verify actual frequency availability; coverage alone does not establish a pilot's tuned frequency or speech. Local connector, if needed, is a separate decision and requires opt-in. |
| Airport weather  | Airport ICAO, observation time, available condition, temperature, precipitation and source | Select and verify a METAR source, licensing and caching. Distinguish stale/unavailable real-world observations from simulator weather.                                               |
| Stand geometry   | Airport identifier, stand identifier, position and source metadata                         | Dataset quality, license, confidence thresholds and scenery differences are open; manual planned/actual controls remain distinct.                                                    |
| Notifications    | Event identity, authorized recipient, preference and minimal payload                       | Channel and provider are undecided. Provider acceptance, delivery and display are different events. Respect consent, unsubscribe, retries and quotas.                                |

## Proposed internal service contracts

These are behavioral obligations, not wire formats or commitments to a specific provider.

| Operation                      | Inputs and trust boundary                                                                           | Outcome                                                                                                                                                                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Observe flight                 | Validated feed observation with source and time                                                     | Store/derive an identifiable session and freshness; preserve uncertainty on disconnect.                                                                                                                                        |
| Reserve seat                   | Authenticated account, flight, class/seat, name or nickname, optional email, stable operation key   | Trusted service rechecks automatic eligibility, configuration, distance-based fare, seat and account/flight uniqueness and atomically reserves at most one seat. Repeat requests return the existing outcome where applicable. |
| Read confirmed ticket          | Authenticated booking owner and booking identity                                                    | Return authorized private ticket; passenger changes and cancellation deferred; aircraft substitution policy pending                                                                                                            |
| Change gate                    | Authorized administrator, flight, airport, planned or actual state, stand and reason where required | Validate and audit actor, previous/new value and source; update allowed views and opted-in notification events.                                                                                                                |
| Credit completed journey       | Trusted completion evidence, flight and eligible passenger                                          | Record an idempotent credit; later invalidation creates an auditable reversal.                                                                                                                                                 |
| Change notification preference | Authenticated owner, category and channel selection                                                 | Persist consent choice and honor withdrawal; no unsolicited delivery.                                                                                                                                                          |

For every future contract, define authentication, authorization, payload schema, data classification, error codes, idempotency, rate limits, timeouts, versioning, observability and test fixtures before implementation. Define stale data and outage behavior without pretending that retries guarantee exact-once delivery.

## Security and privacy

Separate public data from personal booking and manifest data. Apply authorization at the trusted boundary, not by hiding controls. Keep secret values in an approved secret store and never in client bundles, documents or issue comments. Third-party terms, data retention, deletion and deployment costs require review. See [data model](DATA_MODEL.md), [RAD](RAD.md) and [test strategy](TEST_STRATEGY.md).

Booking eligibility remains available through pushback where otherwise eligible, with automatic closure before takeoff (proposed exact boundary: start of taxi-out); no manual open/close override. Normalize reported type to an approved family template. Maximum applicable seat premium only; no stacking. Exact numeric rate and factors pending; total EUR 0.
