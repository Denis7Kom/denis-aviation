# Denis Aviation engineering documentation

> **4.45.2 baseline with 4.49.0 supplement.** Repository audit: [CURRENT_BASELINE.md](CURRENT_BASELINE.md) and [IMPLEMENTATION_INVENTORY.md](IMPLEMENTATION_INVENTORY.md). These separate implementation, code references, test records and observed deployment. Earlier chapters remain historical proposals where explicitly dated.

Status: kept with the code; the reverse-engineered baseline is version 3.11.1 at `60456ea5`, each document names its later revisions

Start with [engineering baseline](ENGINEERING_BASELINE.md). Existing functionality is reconstructed from repository evidence; a code reference does not prove a feature is deployed or operational. The passenger system (tickets, Cabinet, SkyClub, live flight, administrator page) has been published since 3.12.0; what changed in each version is in the [changelog](../CHANGELOG.md).

| Document                                                             | Purpose                                                                                              |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [Statement of work](SOW.md)                                          | Scope, phases, exclusions and deliverables                                                           |
| [Requirements analysis](RAD.md)                                      | Existing and future functional and nonfunctional requirements                                        |
| [System design](SDD.md)                                              | Current and proposed architecture                                                                    |
| [Product design](DPD.md)                                             | Page responsibilities and conceptual screen layouts                                                  |
| [Data model](DATA_MODEL.md)                                          | Existing request records and proposed passenger entities                                             |
| [Interface control](ICD.md)                                          | Existing boundaries and proposed integration contracts                                               |
| [Object design (ODD)](ODD.md)                                        | Domain objects, contracts, patterns and invariants                                                   |
| [Security, privacy and risks](SECURITY_PRIVACY_RISKS.md)             | Trust boundaries, controls and open risks                                                            |
| [Security review before 4.0.0](SECURITY_REVIEW_4_0.md)               | Self-review of the 4.0.0 changes: verified, not verified, accepted limits                            |
| [Release notes 4.0](RELEASE_NOTES_4_0.md)                            | What changed in 4.0 and what to check after deployment                                               |
| [Roadmap and traceability](ROADMAP_TRACEABILITY.md)                  | Proposed work packages, dependencies and requirement mappings                                        |
| [DA-FOS](DA_FOS.md)                                                  | Map of the Flight Operations System: stages, priorities, what exists                                 |
| [Test strategy](TEST_STRATEGY.md)                                    | Proposed acceptance, security and regression cases                                                   |
| [Future passenger experience](FUTURE_VATSIM_PASSENGER_EXPERIENCE.md) | Chronological owner refinements; latest explicit refinements supersede earlier conflicting proposals |
| [Repository workflow](../AGENTS.md)                                  | Issue, branch, PR, verification and security rules                                                   |

The documentation is prepared for owner review. The static visual concept is available for review; detailed screen states, approved cabin layouts and browser validation remain open. Test cases describe expected behavior and are not test results. Confirm open choices before implementing dependent features. Existing technical references retain their historical context. Telegram delivery works ([issue #66](https://github.com/Denis7Kom/denis-aviation/issues/66) is closed); browser push is followed in #47–51.

## Additional design references

- [Architecture diagrams](ARCHITECTURE_DIAGRAMS.md)
- [User and administrator guide](USER_ADMIN_GUIDE.md)
- [Decision register](DECISION_REGISTER.md)

- [Passenger visual concept](mockups/passenger-experience.html)

## Existing technical references

- [Aircraft rendering architecture](architecture.md)
- [Request and notification documentation](requests-and-notifications.md)
- [Request service deployment](request-service-deployment.md)
- [Browser push configuration](browser-push-spark.md)
- [Prior future request design](future-flight-requests.md)
- [Prior security review](security-review.md)

These files retain their original scope, language and historical context. Where they conflict with the consolidated future requirements, use RAD and the latest explicit owner refinements; verify active deployment separately.

## Governance, design and verification

- [Accessibility policy](../ACCESSIBILITY.md) and [accessibility specification](ACCESSIBILITY_SPEC.md)
- [Design system](DESIGN_SYSTEM.md) and [workflow state mockup](mockups/workflow-states.html)
- [CI pipeline](PIPELINE.md) and [release guide](RELEASE.md)
- [Test plan](test/TP.md), [test report](test/TEST_REPORT.md) and [test incident and summary templates](test/TEST_RECORD_TEMPLATES.md)
- [Code ownership](../.github/CODEOWNERS), [support](../SUPPORT.md) and [code of conduct](../CODE_OF_CONDUCT.md)

- [Multipage structure mockup](mockups/site-structure.html)

## Review and completion gate

The baseline package covers the current system, agreed future scope, architecture, accessibility, visual concepts, governance, testing and operations. Review with the owner before merging. Implementation-dependent details in the decision register (backend, sources, cabin maps, exact cutoff, privacy and numerical targets) are deliberately unresolved until evidence and owner decisions exist. Do not treat them as omitted or approved values.

Visual assets: [mockup sources and captured desktop/mobile previews](mockups/README.md). All mockups are illustrative and do not replace the site.

- [Project governance and delivery process](PROJECT_GOVERNANCE.md)

## Completeness review

- [Comparison and final verification](FINAL_VERIFICATION.md)
- [Fleet catalog](FLEET.md) and [design patterns](DESIGN_PATTERNS.md)
- [Changelog](../CHANGELOG.md)
- [Scrum-inspired process](SCRUM.md), [working agreement](TEAM_CONTRACT.md) and [meeting and review records](meetings/README.md)
- Directory guides: [.github](../.github/README.md), [src](../src/README.md), [tests](../tests/README.md), [scripts](../scripts/README.md), [booking-service](../booking-service/README.md), [functions](../functions/README.md), [telegram-notifier](../telegram-notifier/README.md), [assets](../assets/README.md), [test documents](test/README.md)

The [multipage navigation guide](MULTIPAGE_NAVIGATION.md) records the Issue #67 route map, build and rollback.
