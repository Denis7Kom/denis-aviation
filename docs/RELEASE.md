# Release, configuration and recovery

Reference: DA-REL · Version: 0.1.2 · Status: Review draft

Use the repository's existing [automatic version workflow](../.github/workflows/auto-release.yml). SemVer rules are described in [README](../README.md). Documentation-only changes ordinarily do not bump the version when classified as docs commits. Actual release behavior depends on the resulting commit subjects and workflow; identify the expected outcome before merge.

## Deployment targets

### GitHub Pages

- Preflight: verify committed bundle, project-relative paths and cache version.
- Compare the published text with `firestore.rules` after every merge that changes the file: GitHub does not publish the rules. On 2026-12-28 the published rules of 20 December lacked the block-time fields and refused the collector; the owner approved the publication and the published text now matches the file (SHA-256 `f9e65e8b…`).
- After an authorized deployment: check intended revision, direct links, locale and service worker.
- Recovery: restore reviewed compatible assets, then check cache and legacy links.

### Cloudflare web assets

- Preflight: validate public asset package.
- After an authorized deployment: verify deployment check, version and public paths.
- Recovery: restore compatible previous artifact with owner approval.

### Firestore rules and indexes

- Preflight: run emulator tests; identify active project and previous rules.
- After an authorized deployment: verify rules version and controlled authorization tests.
- Recovery: restore approved previous rules only after checking data compatibility.

### Functions

- Preflight: confirm configuration, billing, package and isolated test results.
- After an authorized deployment: verify active version and authorized fixture.
- Recovery: restore compatible version and configuration without exposing credentials.

### Worker and D1

- Preflight: identify binding names and active Worker version; preserve existing cursor.
- After an authorized deployment: verify scheduled execution and authorized test delivery.
- Recovery: restore compatible Worker version; preserve database and delivery state.

A code rollback does not necessarily reverse data changes or sent notifications. Schema changes require separate migration, backup, compatibility and restore plans. Record configuration names, never secret values.

## Release record template

- Issue/PR, approved version and exact commit:
- Owner approval and deployment operator:
- Targets and previous versions:
- Checks and manual evidence:
- Migration, backup and rollback readiness:
- Observed production result and limitations:
- Rollback decision or follow-up issue:

No production release or cloud settings change is authorized by the documentation baseline. See [pipeline](PIPELINE.md) for checks.

## Development and verification

1. Start an issue-specific branch from current `main`, record its base commit and agreed scope, and follow [AGENTS.md](../AGENTS.md).
2. Check the repository's Node requirement and locked dependencies; run `npm ci` and `npm run check`. Record actual output, not an assumed pass. Run `npm run test:firestore-rules` for rule changes, plus relevant component and acceptance scenarios.
3. For browser tests, record browser/version, device, viewport, language, account type, network and service-worker state. Use authorized test identities and sanitized data.
4. Review the diff, dependency/license changes, documentation and known limitations. Open a PR referencing the issue and include rollback considerations. Owner approval is required for merge and for production changes.

## Rerunning the automatic release

The [automatic version workflow](../.github/workflows/auto-release.yml) can be rerun after a partial release without manual cleanup. The release branch is `chore/auto-release-vX.Y.Z` and the release always goes through a protected pull request.

| Situation on rerun                                      | Behaviour                                                                                                                                                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open release pull request exists                        | It is reused; no second branch or pull request is created                                                                                                                                                                 |
| Reused pull request is behind `main`                    | Its branch is updated through the GitHub update-branch API; if the update conflicts with `main`, the stale pull request is closed with a comment and its branch deleted, then the release is recreated from `main` (#121) |
| Release branch exists but has no open pull request      | The stale branch is deleted, then recreated from `main` with a new pull request                                                                                                                                           |
| Pull request creation fails after the push              | The run looks for an open pull request before failing                                                                                                                                                                     |
| Auto-merge is already enabled                           | The step is skipped instead of failing                                                                                                                                                                                    |
| Release commit already on `main`, tag or release exists | Existing steps skip the finished parts (tag at the same commit, existing GitHub release)                                                                                                                                  |

Known limits: an open release pull request for a different version number than the one computed now is not closed automatically, and a merged release branch is removed only by the repository setting "Automatically delete head branches". The behaviour was exercised against stubbed `gh` and a local git remote (#101); a live run happens on the next real release.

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

Historical Telegram error `Missing Worker configuration` was observed on 2026-10-29 and was repaired by 2026-12-21, when the owner confirmed the delivery. The notifier's [troubleshooting guide](../telegram-notifier/README.md) lists possible binding and authentication failures. The investigation is in #66 (closed) and #47.

## Revision history

| Version | Date       | Change                                                       |
| ------- | ---------- | ------------------------------------------------------------ |
| 0.1.1   | 2026-12-21 | Idempotent automatic release reruns documented (#101)        |
| 0.1.2   | 2026-12-28 | Telegram repaired; published Firestore rules compared (#291) |
