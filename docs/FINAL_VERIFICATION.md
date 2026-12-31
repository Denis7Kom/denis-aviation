# Documentation completeness and final verification

Reference: DA-FV · Version: 0.1.0 · Status: Review draft

Compared with TaxiLux (TCFB-Foundation/taxilux) and Fanta_D (fonzorandy03/Fanta_D) repository structure. The projects use different stacks and team models. Coverage is by purpose; separate documents are not duplicated solely to reproduce another repository's file names.

| Reference document or purpose                                                          | Aviation equivalent                                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SOW, RAD, SDD, DPD                                                                     | [SOW](SOW.md), [RAD](RAD.md), [SDD](SDD.md), [ODD](ODD.md), [DPD](DPD.md)                                                                                                                                                                      |
| Design, Fleet                                                                          | [Design system](DESIGN_SYSTEM.md), [Fleet](FLEET.md), [mockups](mockups/README.md)                                                                                                                                                             |
| Decision register, card map, traceability                                              | [Decision register](DECISION_REGISTER.md), [roadmap and traceability](ROADMAP_TRACEABILITY.md)                                                                                                                                                 |
| Architecture, use cases, class/data, deployment, activity, state and sequence diagrams | [Architecture diagrams](ARCHITECTURE_DIAGRAMS.md), [data model](DATA_MODEL.md), [DPD](DPD.md), [pipeline](PIPELINE.md)                                                                                                                         |
| Pattern documentation                                                                  | [Design patterns](DESIGN_PATTERNS.md)                                                                                                                                                                                                          |
| Team contract, Scrum and meeting records                                               | [Project governance](PROJECT_GOVERNANCE.md); solo-project roles, delivery lifecycle and meeting/decision template                                                                                                                              |
| Installation, use, maintenance manuals                                                 | [User/admin guide](USER_ADMIN_GUIDE.md), [release and recovery](RELEASE.md), [README](../README.md)                                                                                                                                            |
| Test plan, TCS, test report, TIR/TIRT/TSR                                              | [Test plan](test/TP.md), [test strategy](TEST_STRATEGY.md), [test report](test/TEST_REPORT.md), [test record templates](test/TEST_RECORD_TEMPLATES.md)                                                                                         |
| Pipeline and release                                                                   | [Pipeline](PIPELINE.md), [Release](RELEASE.md), [Changelog](../CHANGELOG.md)                                                                                                                                                                   |
| Final verification                                                                     | This document and exact-revision CI evidence in PR #65                                                                                                                                                                                         |
| Accessibility, security, code ownership and agent rules                                | [Accessibility](../ACCESSIBILITY.md), [security](../SECURITY.md), [risk register](SECURITY_PRIVACY_RISKS.md), [CODEOWNERS](../.github/CODEOWNERS), [AGENTS](../AGENTS.md)                                                                      |
| Contribution, PR/issue templates, support and conduct                                  | [Contributing](../CONTRIBUTING.md), [PR template](../.github/pull_request_template.md), [feature](../.github/ISSUE_TEMPLATE/feature.yml), [bug](../.github/ISSUE_TEMPLATE/bug.yml), [support](../SUPPORT.md), [conduct](../CODE_OF_CONDUCT.md) |

The Fanta_D agent rules apply to its Expo/React Native application, not this website. TaxiLux rules use its own JavaScript stack. Aviation uses its own package, build, renderer and verification contracts. Neither reference repository has a tracked CLAUDE.md in its inspected default tree. Aviation uses AGENTS.md as the single agent instruction source.

## Verification method

- Match current functionality to source inventory and classify planned scope separately. Compare the renderer fleet against the actual data array; the current six variants differ from the future cabin-family proposal.
- Check every RAD requirement against the traceability matrix and acceptance scenario, including cross-cutting requirements. Optional DA-FR-119 intentionally has no acceptance until approved.
- Resolve internal document, diagram and mockup references against the repository. Preserve historical source records.
- Run the actual project's configured CI and record exact head results. Verify static design artifacts separately from deployed functionality.
- Review governance and accessibility scope. Do not claim code-owner approval requirements from a CODEOWNERS file alone.

## Remaining owner decisions

Provider and backend choices, CID, exact seat layouts, airport data/rounding validation, deferred aircraft substitution, privacy and numerical targets remain implementation-stage decisions. They do not prevent review of this baseline. Production integrations and full accessibility conformance remain unverified. Telegram and existing push defects are tracked by #66 and #47–51. No production change or merge is authorized by this document.

## Content-level comparison (revision 0.2.0)

The actual Fanta_D Word originals were inspected, not just the repository file listing: `docs/SOW_FantaD C05.docx`, `docs/RAD/RAD.docx`, `docs/SDD/SDD.docx`, `docs/TESTING/TCS.docx` and `docs/TESTING/TP.docx`. Their domain-specific content is not reproduced.

| Fanta_D structural element                                                                        | Aviation location                                        |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| SOW strategy, business need, scope, deliverables, collaboration/technical constraints, acceptance | SOW §§1–9, milestones without invented dates             |
| RAD current/proposed activities, priority/difficulty, NFR categories                              | RAD §§2–3                                                |
| RAD scenarios, use-case model, object types, class model, dynamic state and sequence diagrams     | RAD §4.1–4.4                                             |
| RAD navigation and visual mockups                                                                 | RAD §4.5, nine screen references and responsive captures |
| SDD goal IDs, sources and trade-offs, subsystem architecture, deployment and persistence          | SDD §§1–4                                                |
| Object design and named patterns                                                                  | ODD, not a duplicate operations guide                    |
| TP system, scope, methods, pass/fail, suspension, materials, responsibilities, partitions         | TP §§1–6                                                 |
| TCS individual test frames with prerequisites, actions, specific inputs and expected oracle       | TCS detailed sheets, execution evidence separately       |

Formal documents are maintained as Markdown with GitHub-renderable diagrams rather than replicating the source Word formatting. Case frames are designed for Aviation's own domains; their count is based on coverage, not Fanta_D team size. An unnecessary CLAUDE.md pointer has been removed; AGENTS.md is the single source. The review does not certify unresolved provider data, approved aircraft layouts or deployed functionality.

## Owner refinements (2026-12-20)

See ADR-08, FLEET and the latest owner-refinement section in FUTURE_VATSIM_PASSENGER_EXPERIENCE. Updated RAD, SDD, object/data/interface design, test plan/cases and traceability; added four detailed frames (one blocked by substitution policy). Existing diagrams and mockups remain illustrative. No code change or production test claims. Subsequent owner approval fixed rate/factors and taxi-out cutoff; exact layouts and aircraft substitution remain pending/deferred; no new issue for deferred A380/B747 or passenger amendments.
