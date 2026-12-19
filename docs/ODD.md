# Operations and deployment guide

Reference: DA-ODD · Version: 0.1.0 · Status: Draft  
Baseline: 3.11.1 / 60456ea5. This document describes a review procedure; it is not evidence that any deployment, restoration or device test was performed.

## Components and ownership

| Component                             | Purpose                                                             | Deployment boundary                                                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub Pages                          | Serves static application and PWA assets                            | A Pages release does not automatically deploy Firestore rules, Firebase Functions or Cloudflare Worker.                               |
| Firebase Authentication and Firestore | Existing request identity, data and client access rules             | Active project, rules version and settings must be verified separately. Privileged service IAM is a distinct security boundary.       |
| Optional Firebase Functions           | Trusted request and notification operations available in repository | Active deployment and billing status are unknown; follow the existing deployment guide only after authorization.                      |
| Cloudflare Worker and D1              | Scheduled Telegram alert and browser-push processing in repository  | Identify the active Worker, environment, schedule and database binding before troubleshooting. Preserve existing database and cursor. |
| Telegram and browser push provider    | External notification delivery                                      | Provider response is not proof of device display. Telegram is reported broken; see #66. Push is tracked in #47–51.                    |

## Development and verification

1. Start an issue-specific branch from current `main`, record its base commit and agreed scope, and follow [AGENTS.md](../AGENTS.md).
2. Check the repository's Node requirement and locked dependencies; run `npm ci` and `npm run check`. Record actual output, not an assumed pass. Run `npm run test:firestore-rules` for rule changes, plus relevant component and acceptance scenarios.
3. For browser tests, record browser/version, device, viewport, language, account type, network and service-worker state. Use authorized test identities and sanitized data.
4. Review the diff, dependency/license changes, documentation and known limitations. Open a PR referencing the issue and include rollback considerations. Owner approval is required for merge and for production changes.

## Release preparation

- Identify each changed deployment target and its current version. Document independent rollout order, required configuration, compatibility and responsible operator.
- Verify authentication, security rules, data access, migration and backward compatibility in an isolated environment before production. Do not copy production personal data into test fixtures.
- Capture the previous deployable version and a tested rollback plan for each changed component. A code revert alone does not necessarily restore database state, cached clients or external configuration.
- Assess quotas and billing before using an external service or enabling paid options. Do not change billing without owner approval.
- Decide who can authorize release and cloud changes. This draft and its PR do not grant deployment permission.

## Verification after an authorized release

Check direct page links and project-relative paths; login, request ownership and admin access; service-worker scope/update and offline behavior; relevant localized and mobile views. For cloud changes, confirm the intended deployed version and test only the authorized integration path. Record environment, time, expected and actual result, sanitized evidence and limitations. A passing build is not an end-to-end notification test.

For delivery tests, distinguish provider acceptance, client receipt and visible notification. For Telegram use a private authorized test chat and test request, and do not expose credentials, chat ID or request content. Browser/device restrictions can prevent delivery even if the server accepts the send.

## Incident response

1. Record the observed symptom, approximate time, affected environment and user impact without secrets or personal content.
2. Identify the active release and the failing boundary before changing configuration. Compare safe status codes and sanitized logs; distinguish actual errors from hypotheses.
3. Preserve D1 state and existing data. Do not reset cursors, redeploy, change secrets or alter rules merely to test a theory.
4. If mitigation requires a production or cloud change, prepare the exact action and rollback and obtain owner approval. Do not change billing.
5. Verify the outcome with a controlled test; document unresolved cases and link the relevant issue.

Historical Telegram error `Missing Worker configuration` was observed on 2026-10-29 and is not proof of the current cause. The notifier's [troubleshooting guide](../telegram-notifier/README.md) lists possible binding and authentication failures. Follow #66 for Telegram; reuse shared investigation from #47.

## Rollback and recovery

Static assets, database rules, functions, Worker code, configuration, cached service workers and persistent data may need separate rollback steps. Before a release, document the exact previous versions, compatibility of old code with new data, backup/restoration method, expected user impact and verification steps. Do not promise that restoring an older application will undo an external notification or safely reverse a schema migration. Backup frequency, retention, recovery objectives and restore tests remain owner decisions.
