# Repository and CI pipeline

Reference: DA-PIPE · Version: 0.1.0 · Status: Review draft

Reference implementation: repository baseline 3.11.1 / 60456ea5; current documentation branch checks recorded in [test report](test/TEST_REPORT.md). CI configuration was inspected in tracked workflows. GitHub reports main as protected, but the detailed branch-protection API returned 403 to this integration. Required owner review, deployment integration settings and live configuration have not been independently confirmed.

| Check              | Trigger                                  | Evidence / purpose                                                                                                                                |
| ------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code checks        | push and pull request                    | [ci.yml](../.github/workflows/ci.yml): Node 22, locked install, bundle/version/format/tests; separate Firestore emulator and request-service jobs |
| Firestore emulator | Code checks job                          | Java 17, pinned emulator download and isolated identities; no deployed-rules assertion                                                            |
| Request service    | Code checks job                          | locked Functions install, audit at moderate threshold, syntax and module import                                                                   |
| Dependency review  | PR to main                               | [dependency-review.yml](../.github/workflows/dependency-review.yml): high-severity threshold                                                      |
| CodeQL             | PR to main, push to main, weekly, manual | [codeql.yml](../.github/workflows/codeql.yml): actions, JavaScript/TypeScript and Python                                                          |
| Release smoke      | PR                                       | [release-smoke.yml](../.github/workflows/release-smoke.yml): simulated release check outcomes and Cloudflare public asset packaging               |
| Automatic version  | Successful main push Code checks         | [auto-release.yml](../.github/workflows/auto-release.yml): conditional version, Pages build, Cloudflare check, tag and release                    |

## Repository governance

The repository has [CODEOWNERS](../.github/CODEOWNERS) for the owner's account, Dependabot, security policy and reviewed workflows. CODEOWNERS provides ownership and review routing; required owner review depends on actual branch protection or ruleset configuration. See [GitHub documentation](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners). No branch-protection change is requested by this PR.

Developers use issue-specific branches and owner-approved pull requests. The existing automatic version workflow is a distinct, already-configured automation that can push a release commit to main under its own conditions; do not treat it as permission for manual direct pushes. Document any future proposal to change this automation separately.

```mermaid
flowchart TD
    I["Approved issue and design"] --> B["Branch from main"]
    B --> C["Changes and documentation"]
    C --> P["Pull request and CI"]
    P --> R{"Owner review"}
    R -->|Changes needed| C
    R -->|Approved| M["Merge"]
    M --> V["Existing release workflow"]
```

Record the exact head, CI conclusions, affected components and manual evidence before review. No claims of current production deployment follow from this diagram.
