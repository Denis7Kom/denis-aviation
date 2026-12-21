# Working agreement (team contract)

Reference: DA-TEAM · Version: 0.1.0 · Status: Draft

An agreement between the repository owner and the AI assistants that prepare work. It reconciles and summarizes [AGENTS.md](../AGENTS.md), [CONTRIBUTING.md](../CONTRIBUTING.md) and [PROJECT_GOVERNANCE](PROJECT_GOVERNANCE.md); if they differ, AGENTS.md wins. The process is described in [SCRUM](SCRUM.md).

## Roles and decisions

- **Owner (Denis Komarov):** scope, priorities, technical and product decisions, approval of plans, production changes, cloud configuration, billing and every merge.
- **AI assistant:** studies the repository, proposes a plan, implements the approved plan, verifies it and reports real results. It does not approve its own work, merge without the owner's word, change cloud settings or deploy on its own.
- **Escalation:** when two documents contradict each other, information is missing or an existing test looks wrong, stop and ask the owner. Do not invent data, names or results.

## Work rules

- One issue, one branch from fresh `main`, one pull request: `feat/`, `fix/`, `docs/` or `chore/` with the issue number.
- Documentation first: scenario, use case, test case, then code.
- Before writing code, propose the files and functions to change and wait for "approved".
- Never push to `main`, force-push, rewrite history, close issues or merge without the owner's explicit approval.
- `Closes #N` only when the whole scope is done; otherwise `Refs #N`.

## Quality, security and testing

- Run `npm ci` and `npm run check`; run `npm run test:firestore-rules` when rules or booking transactions change. Record exact results and what could not be verified. Never claim a check passed that was not run.
- Generated files are rebuilt with `npm run build`, never edited by hand. Keep RU/EN/IT, accessibility, reduced motion, PWA and relative paths.
- No new dependency, paid service, external script or tracker without approval. No secrets, tokens, keys or personal data in the repository, issues, logs or screenshots.
- Vulnerabilities are reported privately ([SECURITY.md](../SECURITY.md)).
- Documentation is in English and is updated in the same pull request as the code, with a version and a revision line.

## Intentional owner decisions

These are choices, not defects; do not change them without an issue: no required status checks on `main` and automatic merging of release and Dependabot pull requests, so that versioning runs without manual steps.
