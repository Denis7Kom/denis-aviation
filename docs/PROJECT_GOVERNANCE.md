# Project governance and delivery process

Reference: DA-GOV · Version: 0.1.1 · Status: Review draft

Denis Aviation is a solo owner-led project. The owner (Denis7Kom) approves product scope, technical choices, production changes and merges. No additional team members, sprint commitments or review capacity are assumed. CODEOWNERS records repository ownership. A contributor or assistant may prepare work and evidence but does not independently approve a production merge.

Revision 0.1.1 (#75): adds links to the [Scrum-inspired process](SCRUM.md), the [working agreement](TEAM_CONTRACT.md) and the [issue forms](../.github/ISSUE_TEMPLATE/README.md); the rules below are unchanged.

## Work item lifecycle

1. Record a functional or nonfunctional requirement, defect or investigation in GitHub Issues. Do not duplicate existing work.
2. Agree on scope, affected modules, acceptance cases, decisions and dependencies.
3. Create one dedicated branch from current main for the approved item.
4. Implement and update associated requirements, designs and documentation. Run relevant checks and record actual results.
5. Open a PR to main, with the issue, required reviews, verification, risks and rollback. Address review feedback.
6. Owner decides whether the item is done and authorizes merge. Verify any resulting release and update issue state appropriately.

This adapts the team-contract and Scrum-style documentation used in TaxiLux and Fanta_D to a single-owner project without inventing formal sprint ceremonies, roles or deadlines. The backlog and traceability are maintained in [roadmap](ROADMAP_TRACEABILITY.md), decisions in [decision register](DECISION_REGISTER.md), review workflow in [AGENTS.md](../AGENTS.md), and verification in [test plan](test/TP.md).

## Definition of ready

- Requirement, expected result and boundaries are clear.
- Dependencies and open decisions are identified.
- Acceptance criteria and relevant accessibility/security cases exist.
- Owner approves implementation plan and affected components.

## Definition of done

- Agreed scope implemented or a specific verified blocker documented.
- Relevant CI and manual checks recorded with exact revision, environment and limitations.
- Documentation and traceability updated, privacy/security impact reviewed.
- Release and rollback plan prepared where applicable.
- Owner accepts and explicitly authorizes merge.

## Lightweight review record

For material design discussions, record date, participants, question, alternatives, evidence, decision, owner approval, affected requirements and next action. Historical discussion is not a substitute for an approved requirement. Keep unresolved proposals marked pending.
