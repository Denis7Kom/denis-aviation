# Test plan

Reference: DA-TP · Version: 0.1.0 · Status: Review draft

Scope includes regression of existing 3.11.1 behavior and staged acceptance of future features. The [test strategy](../TEST_STRATEGY.md) is the authoritative test case specification (TCS); [accessibility specification](../ACCESSIBILITY_SPEC.md) adds A11Y-01–10. No future case is marked passed until executed against an implemented requirement.

| Level                | Environment                                                | Entry criteria                                          | Exit criteria                                                    |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------- |
| Static and automated | CI, locked dependencies                                    | Approved change and exact commit                        | Required checks pass; unresolved failure blocks review           |
| Isolated integration | Emulator or approved test environment                      | Test identities and fixtures, appropriate configuration | Ownership, validation, concurrency and failure cases recorded    |
| Browser regression   | Documented desktop/mobile browsers                         | Reviewable UI and known version                         | Relevant scenarios including locales, PWA and accessibility pass |
| Live integration     | Separately authorized test environment or production check | Defined operator, safe fixture, rollback and approval   | End-to-end evidence or recorded verified blocker                 |

Record result, expected and actual behavior, tester, date, exact commit and environment. Use the [test report](TEST_REPORT.md) and [incident/summary templates](TEST_RECORD_TEMPLATES.md). Owner determines release readiness from evidence, not from percentage of passing mocks.
