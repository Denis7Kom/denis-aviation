# docs/test

Test planning and recording documents. The authoritative specification of test cases is [TEST_STRATEGY.md](../TEST_STRATEGY.md) (TCS); these files plan and record how they are executed.

| File                                                 | Purpose                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------- |
| [TP.md](TP.md)                                       | Test plan: levels, environments, entry and exit criteria            |
| [TEST_REPORT.md](TEST_REPORT.md)                     | Actual execution results with revision, environment and limitations |
| [TEST_RECORD_TEMPLATES.md](TEST_RECORD_TEMPLATES.md) | Templates for execution records                                     |

A test case describes expected behavior; only the report states what was actually run. Automated tests are in [tests/](../../tests/README.md). Never record a result that was not obtained.
