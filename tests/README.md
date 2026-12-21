# tests

Automated tests. `npm test` runs every `tests/*.cjs` file in name order (`scripts/test.mjs`) and stops at the first failure; `npm run check` also checks the version, generated files and formatting. Each test prints one `PASS:` line.

| Group                      | Files                                                                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Live flight and cabins     | `live-flight*.cjs`, `cabin-layouts.cjs`, `flight-*.cjs`                                                                                                      |
| Booking and passenger      | `booking*.cjs`, `loyalty.cjs`, `ranking.cjs`, `account-review-form.cjs`                                                                                      |
| Requests and notifications | `request-*.cjs`, `navbar-request-status.cjs`, `browser-push.cjs`, `telegram-notifier.cjs`, `email-request.cjs`                                               |
| Aircraft renderer          | `aircraft-*.cjs`, `model-gestures.cjs`, `aeroflot-livery.cjs`                                                                                                |
| Site and policy            | `refactor-contract.cjs`, `static-assets.cjs`, `pwa.cjs`, `legacy-navigation.cjs`, `version-policy.cjs`, `italian-localization.cjs`, `gallery-categories.cjs` |
| Subdirectories             | [firestore-security/](firestore-security/README.md), `fixtures/`, `helpers/`                                                                                 |

`refactor-contract.cjs` compares the home page and the stylesheet with reviewed hashes in `fixtures/refactor-contract.json`; update them only with a documented, intended change. `helpers/application.cjs` loads page scripts in a fake browser. Test cases are specified in [TEST_STRATEGY](../docs/TEST_STRATEGY.md); results go to [TEST_REPORT](../docs/test/TEST_REPORT.md).
