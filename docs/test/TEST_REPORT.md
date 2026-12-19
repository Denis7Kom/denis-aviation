# Baseline test report

Reference: DA-TR · Version: 0.1.0 · Status: Review draft  
Evidence date: 2026-12-19/20. Documentation head tested by CI: 1405bea205ea46952e45bb8737b363bb828083e9.

| Check                                | Result | Evidence                                                                                   |
| ------------------------------------ | ------ | ------------------------------------------------------------------------------------------ |
| Code checks, including npm run check | Pass   | [GitHub Actions 401](https://github.com/Denis7Kom/denis-aviation/actions/runs/50552414507) |
| Firestore rules in isolated emulator | Pass   | Same run, firestore-rules job                                                              |
| Request service checks               | Pass   | Same run, request-service job                                                              |
| CodeQL                               | Pass   | [GitHub Actions 32](https://github.com/Denis7Kom/denis-aviation/actions/runs/50552414477)  |
| Dependency review                    | Pass   | [GitHub Actions 17](https://github.com/Denis7Kom/denis-aviation/actions/runs/50552414459)  |
| Release smoke                        | Pass   | [GitHub Actions 32](https://github.com/Denis7Kom/denis-aviation/actions/runs/50552414467)  |

These results apply only to the stated head. They supersede the earlier documentation formatting failure on that branch. Current head results are recorded in the PR after the new commit. No live Firebase/Cloudflare/Telegram or production browser tests were executed in this audit. User-reported Telegram failure #66 and browser-push issues #47–51 remain open. No future TCS or production accessibility case is accepted as passed.

## Documentation validation

Relative file references and exact committed contents were checked for the previous head. Re-run checks on the final review head. Static mockup results are recorded separately from deployed behavior.

## Static design artifacts — 2026-12-20

Local independent preview tools were installed outside the project; no project dependency or lockfile changed. Chromium 158.0.8127.0 and axe-core 4.14.1 inspected the three HTML documentation mockups at 320, 390, 768 and 1440 CSS px (12 combinations).

| Check                                                     | Result                                                                     |
| --------------------------------------------------------- | -------------------------------------------------------------------------- |
| Page load and JavaScript errors                           | 12/12 pages loaded; no page errors observed                                |
| Document horizontal overflow                              | 12/12 no overflow                                                          |
| Local fragment navigation targets                         | 12/12 present                                                              |
| Axe scan of WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tagged rules | 12/12 zero reported violations                                             |
| Screenshot review                                         | Desktop/mobile previews captured; representative screens visually reviewed |
| Mermaid diagrams                                          | 16/16 parsed and rendered using Mermaid 13.0.0                             |

See [mockup previews](../mockups/README.md). These scans cover static English concepts only; they do not prove accessibility conformance, translated UI behavior, authenticated workflows, real device support, or any production integration. Manual assistive-technology and WCAG checks remain future acceptance work under A11Y-01–10.

The completeness review corrected the illustrative fleet labels to match the actual renderer catalog; all twelve static viewport combinations and updated desktop/mobile previews were rechecked. Three additional diagrams were parsed and rendered. The earlier complete documentation head ae7a61c passed all four GitHub Actions workflows; the final review head is verified separately in PR #65.

## Formal content revision (2026-12-20)

The four static concepts were checked at 320, 390, 768 and 1440 CSS px: 16/16 page loads without page errors or document overflow; local fragment targets present; zero axe violations reported by the selected WCAG rules. The booking walkthrough now includes class, seat, details, review, pending/conflict and ticket screens. Desktop and mobile captures are attached to the RAD.

Mermaid parse and rendering result: 37/37 diagrams across the documentation.

This evidence is limited to documentation artifacts. The detailed test frames in the TCS remain unexecuted against future functionality; CI evidence for the new commit must be recorded separately.
