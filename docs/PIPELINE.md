# Repository and CI pipeline

> **4.45.2 — current reference.** The code-check job runs npm run check (version, build equality, TS, formatting, all tests/*.cjs); documentation structure and trace completeness are included through tests/documentation.cjs. Existing Firestore and request-service jobs are unchanged. Deployment/version parity remains independent of CI; see [current baseline](CURRENT_BASELINE.md#operational-evidence).

Reference: DA-PIPE · Version: 0.1.4 · Status: Review draft

Reference implementation: repository baseline 3.11.1 / 60456ea5; current documentation branch checks recorded in [test report](test/TEST_REPORT.md). CI configuration was inspected in tracked workflows. GitHub reports main as protected, but the detailed branch-protection API returned 403 to this integration. Required owner review, deployment integration settings and live configuration have not been independently confirmed.

| Check              | Trigger                                  | Evidence / purpose                                                                                                                                                                                                                                                                      |
| ------------------ | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code checks        | push, pull request and manual dispatch   | [ci.yml](../.github/workflows/ci.yml): Node 24 from `.nvmrc`, locked install, bundle/version/format/tests; separate Firestore emulator and request-service jobs (the request-service job stays on Node 22 to match the deployed Firebase Functions runtime in `functions/package.json`) |
| Firestore emulator | Code checks job                          | Java 17, pinned emulator download and isolated identities; no deployed-rules assertion                                                                                                                                                                                                  |
| Request service    | Code checks job                          | locked Functions install, audit at moderate threshold, syntax and module import                                                                                                                                                                                                         |
| Dependency review  | PR to main and manual dispatch           | [dependency-review.yml](../.github/workflows/dependency-review.yml): high-severity threshold                                                                                                                                                                                            |
| CodeQL             | PR to main, push to main, weekly, manual | [codeql.yml](../.github/workflows/codeql.yml): actions, JavaScript/TypeScript and Python                                                                                                                                                                                                |
| Release smoke      | PR and manual dispatch                   | [release-smoke.yml](../.github/workflows/release-smoke.yml): simulated release check outcomes and Cloudflare public asset packaging                                                                                                                                                     |
| Automatic version  | Successful main push Code checks         | [auto-release.yml](../.github/workflows/auto-release.yml): opens or reuses a release PR (safe to rerun), dispatches checks, enables protected auto-merge, then verifies Pages and Cloudflare before publishing                                                                          |

## Repository governance

The repository has [CODEOWNERS](../.github/CODEOWNERS) for the owner's account, Dependabot, security policy and reviewed workflows. CODEOWNERS provides ownership and review routing; required owner review depends on actual branch protection or ruleset configuration. See [GitHub documentation](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners). No branch-protection change is requested by this PR.

Developers use issue-specific branches and owner-approved pull requests. The automatic version workflow also uses a dedicated release PR and GitHub's protected auto-merge; it does not bypass branch rules. Since a PR created with `GITHUB_TOKEN` does not trigger normal PR workflows, the workflow explicitly dispatches Code checks, Release smoke, CodeQL and Dependency review for the exact release commit before enabling auto-merge. Repository Actions settings must allow workflows to create and approve pull requests, and auto-merge must be enabled. Required review, deployment and any other branch policies remain enforced; if a required gate is not satisfied, the PR remains unmerged and release publication does not proceed.

```mermaid
flowchart TD
    I["Approved issue and design"] --> B["Branch from main"]
    B --> C["Changes and documentation"]
    C --> P["Pull request and CI"]
    P --> R{"Owner review"}
    R -->|Changes needed| C
    R -->|Approved| M["Merge"]
    M --> V["Automatic release PR"]
    V --> A{"Required checks, review and deployment"}
    A -->|Ready| AM["Protected auto-merge"]
    AM --> D["Pages and Cloudflare verification"]
    D --> T["Tag and GitHub release"]
```

Record the exact head, CI conclusions, affected components and manual evidence before review. No claims of current production deployment follow from this diagram.

## Revision history

| Version | Date       | Change                                                                                      |
| ------- | ---------- | ------------------------------------------------------------------------------------------- |
| 0.1.1   | 2026-12-21 | Development and CI toolchain moved to Node 24 via `.nvmrc` (#96); Functions job stays on 22 |
| 0.1.2   | 2026-12-21 | Automatic version workflow reruns are idempotent (#101)                                     |
| 0.1.3   | 2026-12-21 | Conflicting stale release PR is closed and the release recreated (#121)                     |
| 0.1.4   | 2026-12-21 | Root Worker configuration also declares the notifier, cron and D1 (#125)                    |
