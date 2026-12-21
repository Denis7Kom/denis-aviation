# .github

Repository automation and contribution infrastructure. Part of [Denis Aviation](../README.md); the working rules are in [AGENTS.md](../AGENTS.md) and [CONTRIBUTING.md](../CONTRIBUTING.md).

| Item                                                 | Responsibility                                                                                                 |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [ISSUE_TEMPLATE/](ISSUE_TEMPLATE/README.md)          | Issue forms and the issue chooser configuration                                                                |
| [workflows/](workflows/README.md)                    | GitHub Actions: checks, release versioning, CodeQL, dependency review                                          |
| [pull_request_template.md](pull_request_template.md) | Required PR sections: scope, verification, release and rollback                                                |
| [CODEOWNERS](CODEOWNERS)                             | The owner reviews everything, including this directory                                                         |
| [dependabot.yml](dependabot.yml)                     | Weekly dependency updates for npm packages and GitHub Actions                                                  |
| [VULNERABILITY_REPORT.yml](VULNERABILITY_REPORT.yml) | Template for the text of a private vulnerability report (not a GitHub form, see [SECURITY.md](../SECURITY.md)) |

Maintenance: a change here affects every contributor and the release process, so it goes through a normal issue and PR and needs the owner's approval. Do not put secrets in workflows; use repository secrets. Related: [project governance](../docs/PROJECT_GOVERNANCE.md), [release process](../docs/RELEASE.md).
