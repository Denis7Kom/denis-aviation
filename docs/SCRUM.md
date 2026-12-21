# Scrum-inspired process for a single-owner project

Reference: DA-SCRUM · Version: 0.1.0 · Status: Draft

Denis Aviation is developed by one person, Denis Komarov, who is Product Owner, Scrum Master and Developer at the same time. AI assistants (Claude and others) prepare work for the owner; they are tools, not team members, and they never approve or merge. This document adapts the ideas of Scrum to that reality. It is **not** a full Scrum team: there is no team to hold each other accountable, no fixed sprint commitment and no velocity target. The general rules are in [PROJECT_GOVERNANCE](PROJECT_GOVERNANCE.md), [TEAM_CONTRACT](TEAM_CONTRACT.md) and [AGENTS.md](../AGENTS.md).

## Roles

| Role          | Who                                                 | Responsibility                                                          |
| ------------- | --------------------------------------------------- | ----------------------------------------------------------------------- |
| Product Owner | Denis Komarov                                       | Decides what is built and in what order; accepts or rejects results     |
| Scrum Master  | Denis Komarov                                       | Keeps the process lightweight and the rules in this repository followed |
| Developer     | Denis Komarov, with AI assistants preparing changes | Builds and verifies; assistants follow AGENTS.md                        |

## Backlog

The product backlog is GitHub Issues (forms in [.github/ISSUE_TEMPLATE](../.github/ISSUE_TEMPLATE/README.md)). Requirements live in the [RAD](RAD.md) and map to tests in [ROADMAP_TRACEABILITY](ROADMAP_TRACEABILITY.md). Priority is set on the issue (P0 to P3). A roadmap issue groups the order of related work (for example the 4.0.0 plan).

## Cadence

There are no time-boxed sprints. Work flows one issue at a time:

1. **Planning (per item).** Pick the next issue, agree scope and the list of affected files, and get the owner's "approved" before code.
2. **Doing.** One branch, one pull request. Documents first: scenario, use case, test case, then code.
3. **Review (per item).** The owner looks at the pull request and its verification evidence and decides whether to merge.
4. **Retrospective (per milestone).** After a milestone such as a release, record what worked and what did not in [meetings](meetings/README.md). Reconstructed records are labeled as such.

## Definition of Ready and Definition of Done

They are defined in [PROJECT_GOVERNANCE](PROJECT_GOVERNANCE.md#definition-of-ready) and apply unchanged. In short: ready means a clear requirement, acceptance criteria and an approved list of files; done means the scope is implemented, checks are recorded with their real results, documentation and traceability are updated, and the owner accepts the merge.

## Change control

A change to scope, a requirement or a decision is recorded in the issue and, where it matters, in the [decision register](DECISION_REGISTER.md). Later explicit owner decisions supersede earlier proposals. Nothing outside the agreed scope is added to a pull request. Production changes, cloud configuration, billing and merges need the owner's explicit approval.
