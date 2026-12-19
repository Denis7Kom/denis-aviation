# Release, configuration and recovery

Reference: DA-REL · Version: 0.1.0 · Status: Review draft

Use the repository's existing [automatic version workflow](../.github/workflows/auto-release.yml). SemVer rules are described in [README](../README.md). Documentation-only changes ordinarily do not bump the version when classified as docs commits. Actual release behavior depends on the resulting commit subjects and workflow; identify the expected outcome before merge.

## Deployment targets

### GitHub Pages

- Preflight: verify committed bundle, project-relative paths and cache version.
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

No production release or cloud settings change is authorized by the documentation baseline. See [operations guide](ODD.md) for incidents and [pipeline](PIPELINE.md) for checks.
