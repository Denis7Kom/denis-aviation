# Statement of Work (SOW)

| Field                        | Value                                      |
| ---------------------------- | ------------------------------------------ |
| Reference                    | DA-SOW                                     |
| Version                      | 0.2.0                                      |
| Date                         | 2026-12-20                                 |
| Owner / acceptance authority | Denis7Kom                                  |
| Baseline                     | 3.11.1 / 60456ea5                          |
| Status                       | Draft for owner review; documentation only |

## Revision history

| Revision | Date       | Change                                                   |
| -------- | ---------- | -------------------------------------------------------- |
| 0.1.0    | 2026-12-19 | Initial reverse-engineered baseline                      |
| 0.2.0    | 2026-12-20 | Formal scope, work breakdown, acceptance and constraints |

## 1. Strategic plan

Denis Aviation is a personal aviation portfolio and flight-simulation companion. The existing public site is the starting product, not a greenfield application. Preserve its portfolio, aircraft visualization, flight tools and request service while separating navigation and introducing a passenger experience around the owner's simulator flights.

## 2. Business needs and success criteria

| Need                                         | Observable outcome                                                                                                            |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Maintain current audience and content        | Legacy links and existing features remain usable after the page split                                                         |
| Make flights easier to follow                | Visitors distinguish available live data, offline state, stale observations and unavailable fields                            |
| Offer an immersive free passenger experience | An eligible passenger can select a configured seat and receive a confirmed ticket without payment                             |
| Reward repeat participation                  | Verified completed journeys contribute once to history, visited airports and SkyClub tier                                     |
| Reduce administrative friction               | Authorized owner can manage requests, flight gates, booking availability and manifests                                        |
| Restore notification reliability             | A controlled test establishes Telegram delivery or an explicitly recorded blocker; browser push remains independently tracked |

## 3. Product scope

**Included AS-IS:** portfolio, fleet and airport explorers, replay/challenge/radar, ATC information, gallery/resources, Google-authenticated requests, private request chat, admin handling, localization and PWA. Existing code is evidence; live deployment has not been independently certified.

**Included TO-BE:** shared physical pages and navigation; live VATSIM status and telemetry; lifecycle, radio, gate and METAR; configured cabin selection and zero-total booking; tickets, account history, SkyClub, visited airports and top-three leaderboard; passenger notification preferences and admin controls. Maintenance tracks Telegram and browser push separately. Detailed boundaries and acceptance are in [RAD](RAD.md).

**Excluded:** real travel entitlement, real payments, airline affiliation, unapproved paid providers, undocumented cloud changes, aircraft operational guidance, unrelated application rewrites. DA-FR-119 optional delivery and media features are outside committed implementation until separately approved.

## 4. Work breakdown and milestones

No delivery date or budget has been approved. The following gates express dependency, not calendar commitments. Dates and effort estimates are assigned after scope and provider decisions.

| Work package | Deliverable / issue                                                          | Entry dependency                                                            | Exit evidence                                                                                      |
| ------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| WP-00        | Formal documentation, PR #65                                                 | Source baseline and owner refinements                                       | Owner reviews complete RAD/SDD/SOW, diagrams, mockups and test specifications                      |
| WP-01        | Multipage foundation #67                                                     | WP-00 accepted                                                              | Legacy/direct navigation, shared session and regression tests pass                                 |
| WP-02        | Live data #70                                                                | WP-01; API evidence                                                         | CID, freshness, missing data and phase tests                                                       |
| WP-03        | Flight lifecycle and gates #72                                               | WP-02                                                                       | Stable identity, gate precedence and reviewed completion                                           |
| WP-04        | Cabin configurations #68                                                     | WP-01; family templates (twelve since version 5); approved numbered layouts | Configured class and seat maps verified                                                            |
| WP-05        | Booking and ticket #74                                                       | WP-03, WP-04; trusted backend                                               | Atomic seat and account/flight uniqueness, pushback eligibility, zero fare, access and retry tests |
| WP-06        | Personal history and loyalty #71                                             | WP-05; completion evidence                                                  | Idempotent verified credit and private history                                                     |
| WP-07        | Ranking #73                                                                  | WP-06; consent and tie policy                                               | Privacy-safe top three                                                                             |
| WP-08        | Passenger notifications #69                                                  | WP-03, WP-05; channel decision                                              | Gate-change delivery and opt-out verification                                                      |
| WP-M         | Existing delivery repair #66 (closed, delivery confirmed 2026-12-21), #47–51 | Authorized isolated configuration                                           | Actual channel tests or documented blockers                                                        |

## 5. Deliverables

| Category     | Deliverable                                                                                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements | SOW, [RAD](RAD.md), [traceability](ROADMAP_TRACEABILITY.md), [decision register](DECISION_REGISTER.md)                                                                                |
| Design       | [SDD](SDD.md), [ODD](ODD.md), [DPD](DPD.md), [ICD](ICD.md), [data model](DATA_MODEL.md), diagrams and [visual mockups](mockups/README.md)                                             |
| Quality      | [Test plan](test/TP.md), [test case specification](TEST_STRATEGY.md), [test reporting templates](test/TEST_RECORD_TEMPLATES.md), [accessibility specification](ACCESSIBILITY_SPEC.md) |
| Operations   | [Pipeline](PIPELINE.md), [release and rollback](RELEASE.md), [user/admin guide](USER_ADMIN_GUIDE.md), [security/privacy](SECURITY_PRIVACY_RISKS.md)                                   |
| Governance   | [Contribution rules](../CONTRIBUTING.md), [agent instructions](../AGENTS.md), [code ownership](../.github/CODEOWNERS), dedicated issue/branch/PR per requirement increment            |

## 6. Roles and responsibilities

| Role                          | Responsibility                                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Product owner / administrator | Approve scope, trade-offs, budget, deployments, acceptance and merges                                            |
| Developer / contributor       | Analyze task, propose affected files/functions, implement only approved work on a dedicated branch, supply tests |
| Reviewer / code owner         | Check requirement traceability, code quality, privacy, accessibility and evidence before acceptance              |
| Tester                        | Execute relevant test cases in approved environments; record actual result and limitations                       |
| Visitor / passenger           | Provide feedback and use public or own-account functions; no privileged administration                           |

One individual may fulfill several roles; independent review is desirable, not falsely assumed.

## 7. Constraints

- Technical: static GitHub Pages project paths; retain current build and PWA contracts; trusted authorization for private mutations; verify provider APIs, licenses and quotas.
- Domain: only simulator journeys; no payments; no assumed actual gate, radio, live flight completion or aircraft layout.
- Collaboration: current AGENTS workflow; no direct main updates or merges without approval; preserve backup; issues only for outstanding work.
- Quality: model current and proposed system separately, specify testable requirements, provide scenario/interaction/state/deployment/data diagrams, mockups and test cases; tests must distinguish mocks from deployed behavior.
- Language: documentation English, product RU/EN/IT. Accessibility and reduced motion are acceptance requirements.
- Schedule and expenditure: no unapproved dates, billing changes or provider adoption.

## 8. Acceptance and change control

Documentation milestone is accepted only when the owner can review the scope, scenarios, requirements, architecture, interface and storage design, traceability, testing and visuals without relying on informal chat. Open decisions must be explicitly identified instead of silently finalized.

Each implementation work package is accepted only against its approved requirement IDs and cases, including relevant regressions, access controls, locale and accessibility checks. Evidence must specify commit and environment; integration or cloud checks not run remain unverified. A failed mandatory criterion blocks acceptance until resolved or explicitly deferred by the owner. The owner approves scope changes before dependent code, and separately approves merge and deployment.

## 9. Quality enhancements (not substitute acceptance)

Build automation, focused CI checks, reproducible fixtures, browser tests, accessible previews and reviewable rollback evidence improve maintainability. Coverage counts or polished demonstrations alone do not prove product behavior.
