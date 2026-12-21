# scripts

Build, versioning and maintenance scripts run with Node (Python for the PDF guides). Run them through the `npm` scripts in `package.json` where one exists.

| Script                                                       | Purpose                                                                                                                                                  |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build.mjs`, `build-pages.mjs`                               | Generate the HTML pages from `src/pages` and the browser bundles from `src/` with esbuild. `npm run build`; `--check` fails if generated files are stale |
| `test.mjs`                                                   | Runs every `tests/*.cjs` file in order; stops at the first failure                                                                                       |
| `test-firestore-rules.sh`                                    | Runs the Firestore rules and booking transaction tests in the emulator (`FIRESTORE_EMULATOR_JAR` points to the verified emulator jar)                    |
| `semver-engine.mjs`, `auto-version.mjs`, `check-version.mjs` | Semantic version rules, automatic release classification and the consistency check                                                                       |
| `bump-version.mjs`, `set-version.mjs`                        | Create a release version; used by the release workflow. Do not set the version by hand                                                                   |
| `refresh-vatsim-hours.mjs`                                   | Refreshes `src/live-flight/pilot-hours.json` from the public VATSIM history                                                                              |
| `build-radio-guide.py`, `radio_guide_ru.py`                  | Generate the VATSIM radio communication guide PDFs in `assets/`                                                                                          |

Generated files (`*.js` bundles and pages in the root) must be rebuilt, never edited by hand. Related: [RELEASE](../docs/RELEASE.md), [workflows](../.github/workflows/README.md), [version test](../tests/version-policy.cjs).
