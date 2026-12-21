# tests/firestore-security

Tests that run in the Firestore emulator with isolated identities. They have their own `package.json` and lockfile. Run with `npm run test:firestore-rules` (needs the verified emulator jar in `FIRESTORE_EMULATOR_JAR`; see `scripts/test-firestore-rules.sh`).

| File                       | Checks                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| `rules.test.mjs`           | Security rules for every collection, including denied access                                     |
| `lifecycle-rules.mjs`      | Flight lifecycle and gate documents                                                              |
| `booking-transactions.mjs` | The real booking Worker against the emulator: concurrent reservation, nickname, ranking, removal |

Rules: [firestore.rules](../../firestore.rules). Do not use real accounts or production data.
