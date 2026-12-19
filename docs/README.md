# Denis Aviation engineering documentation

Status: working draft · Baseline: repository version 3.11.1 at `60456ea5`

Start with [engineering baseline](ENGINEERING_BASELINE.md). Existing functionality is reconstructed from repository evidence; a code reference does not prove a feature is deployed or operational. The planned passenger system is future scope; its design does not authorize implementation.

| Document                                                             | Purpose                                                                                              |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [Statement of work](SOW.md)                                          | Scope, phases, exclusions and deliverables                                                           |
| [Requirements analysis](RAD.md)                                      | Existing and future functional and nonfunctional requirements                                        |
| [System design](SDD.md)                                              | Current and proposed architecture                                                                    |
| [Product design](DPD.md)                                             | Page responsibilities and conceptual screen layouts                                                  |
| [Data model](DATA_MODEL.md)                                          | Existing request records and proposed passenger entities                                             |
| [Interface control](ICD.md)                                          | Existing boundaries and proposed integration contracts                                               |
| [Operations and deployment](ODD.md)                                  | Verification, release, incidents and rollback                                                        |
| [Security, privacy and risks](SECURITY_PRIVACY_RISKS.md)             | Trust boundaries, controls and open risks                                                            |
| [Roadmap and traceability](ROADMAP_TRACEABILITY.md)                  | Proposed work packages, dependencies and requirement mappings                                        |
| [Test strategy](TEST_STRATEGY.md)                                    | Proposed acceptance, security and regression cases                                                   |
| [Future passenger experience](FUTURE_VATSIM_PASSENGER_EXPERIENCE.md) | Chronological owner refinements; latest explicit refinements supersede earlier conflicting proposals |
| [Repository workflow](../AGENTS.md)                                  | Issue, branch, PR, verification and security rules                                                   |

The documentation remains a working draft. The static visual concept is available for review; detailed screen states, approved cabin layouts and browser validation remain open. Test cases describe expected behavior and are not test results. Confirm open choices and reconcile existing historical documents before adopting this baseline. Existing Telegram delivery is reported broken; see [issue #66](https://github.com/Denis7Kom/denis-aviation/issues/66), with shared push diagnostics in #47–51.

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
