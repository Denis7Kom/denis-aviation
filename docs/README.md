# Denis Aviation engineering documentation

Status: working draft · Baseline: repository version 3.11.1 at `60456ea5`

Start with [engineering baseline](ENGINEERING_BASELINE.md). Existing functionality is reconstructed from repository evidence; a code reference does not prove a feature is deployed or operational. The planned passenger system is future scope; its design does not authorize implementation.

| Document | Purpose |
| --- | --- |
| [Statement of work](SOW.md) | Scope, phases, exclusions and deliverables |
| [Requirements analysis](RAD.md) | Existing and future functional and nonfunctional requirements |
| [System design](SDD.md) | Current and proposed architecture |
| [Product design](DPD.md) | Page responsibilities and conceptual screen layouts |
| [Data model](DATA_MODEL.md) | Existing request records and proposed passenger entities |
| [Interface control](ICD.md) | Existing boundaries and proposed integration contracts |
| [Operations and deployment](ODD.md) | Verification, release, incidents and rollback |
| [Security, privacy and risks](SECURITY_PRIVACY_RISKS.md) | Trust boundaries, controls and open risks |
| [Roadmap and traceability](ROADMAP_TRACEABILITY.md) | Proposed work packages, dependencies and requirement mappings |
| [Test strategy](TEST_STRATEGY.md) | Proposed acceptance, security and regression cases |
| [Future passenger experience](FUTURE_VATSIM_PASSENGER_EXPERIENCE.md) | Chronological owner refinements; latest explicit refinements supersede earlier conflicting proposals |
| [Repository workflow](../AGENTS.md) | Issue, branch, PR, verification and security rules |

The documentation and visual mockups remain incomplete. Test cases describe expected behavior and are not test results. Confirm open choices and reconcile existing historical documents before adopting this baseline. Existing Telegram delivery is reported broken; see [issue #66](https://github.com/Denis7Kom/denis-aviation/issues/66), with shared push diagnostics in #47–51.
