# Workflows

GitHub Actions for the repository. The required local equivalents are `npm ci && npm run check` and, for rules changes, `npm run test:firestore-rules` (see the root [README](../../README.md)).

| Workflow                                                 | Trigger                                         | Purpose                                                                                              |
| -------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [ci.yml](ci.yml) (Code checks)                           | push, pull request, manual                      | Install, build check, formatting, unit tests, Firestore rules emulator tests, request service checks |
| [codeql.yml](codeql.yml) (CodeQL)                        | push and pull request to `main`, weekly, manual | Static analysis of JavaScript, Python and workflows                                                  |
| [dependency-review.yml](dependency-review.yml)           | pull request to `main`, manual                  | Blocks a PR that adds a dependency with a serious advisory                                           |
| [release-smoke.yml](release-smoke.yml)                   | pull request, manual                            | Smoke test of the release machinery                                                                  |
| [auto-release.yml](auto-release.yml) (Automatic version) | after the checks on `main`                      | Computes the next semantic version and opens the release PR (see [RELEASE](../../docs/RELEASE.md))   |

The empty list of required checks on `main` and the automatic merge of release and Dependabot PRs are intentional owner decisions; do not change them without an issue. Never add secrets to workflow files. Version logic lives in [scripts/](../../scripts/README.md).
