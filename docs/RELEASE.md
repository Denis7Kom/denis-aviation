# Release, configuration and recovery

Reference: DA-REL · Version: 0.1.0 · Status: Review draft

## Release process

Use the repository's existing [automatic version workflow](../.github/workflows/auto-release.yml). SemVer rules are described in [README](../README.md). Documentation-only changes ordinarily do not bump the version when classified as docs commits. Actual release behavior depends on the resulting commit subject(s) and workflow; identify the expected outcome before merge.

| Target                  | Preflight                                                          | After approved deployment                                        | Recovery                                                                |
| ----------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| GitHub Pages            | Verify committed bundle, project-relative paths and cache version  | Check intended commit, direct links, locale, service worker      | Restore reviewed previous assets, verify cache update and legacy links  |
| Cloudflare web assets   | Validate public asset package                                      | Verify deployed version/check, public paths                      | Restore compatible previous artifact with owner approval                |
| Firestore rules/indexes | Emulator tests; active project and rules snapshot                  | Verify deployed rules version and controlled authorization tests | Restore approved previous rules only after checking compatibility       |
| Functions               | Confirm configuration, billing, package and isolated test          | Verify active function version and authorized fixture            | Restore compatible version/config without exposing secrets              |
| Worker/D1               | Confirm binding names and active version; preserve existing cursor | Verify scheduled run and authorized test delivery                | Restore compatible Worker version; preserve database and delivery state |

Do not assume rolling back code reverses data or sent notifications. Any schema change needs a separate reversible migration plan, backups, compatibility assessment and restore test. Record approved service targets and configuration names, never values.

## Release record template

- Issue/PR, approved version and exact commit:
- Owner approval and deployment operator:
- Targets and previous versions:
- Checks and manual evidence:
- Migration, backup and rollback readiness:
- Observed production result and limitations:
- Rollback decision or fo…1938 tokens truncated…ews and opted-in notification events.                                                                          |
| Credit completed journey       | Trusted completion evidence, flight and eligible passenger                                          | Record an idempotent credit; later invalidation creates an auditable reversal.                                                                                                           |
| Change notification preference | Authenticated owner, category and channel selection                                                 | Persist consent choice and honor withdrawal; no unsolicited delivery.                                                                                                                    |

For every future contract, define authentication, authorization, payload schema, data classification, error codes, idempotency, rate limits, timeouts, versioning, observability and test fixtures before implementation. Define stale data and outage behavior without pretending that retries guarantee exact-once delivery.

## Security and privacy

Separate public data from personal booking and manifest data. Apply authorization at the trusted boundary, not by hiding controls. Keep secret values in an approved secret store and never in client bundles, documents or issue comments. Third-party terms, data retention, deletion and deployment costs require review. See [data model](DATA_MODEL.md), [RAD](RAD.md) and [test strategy](TEST_STRATEGY.md).
