# Security review before 4.0.0

Date: 2026-12-21. Scope: changes since 3.13.1 (navigation, home page, Simulation entry,
administrator panel parts 1–3, Telegram alert details). Method: reading the code and tests,
`npm audit`, CI results. This is a self-review, not an external audit.

## Verified

| Area                        | Result                                                                                                                                                                                                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Owner-only Worker endpoints | `/admin/manifest`, `/admin/passengers`, `/admin/top/hide`, `/admin/flight-data`, `/admin/review` require `identity.owner`, which needs a verified Google account with the owner address and a matching token subject. Non-owners get 403, anonymous callers 401 (tests/admin-\*.cjs). |
| Unknown methods and paths   | Everything outside the allow-list returns 404; request bodies are size-limited JSON.                                                                                                                                                                                                  |
| Public `GET /flight-manual` | Returns only hand-entered, labelled fields bound to the current flight id; no telemetry, no personal data; cached 15 s.                                                                                                                                                               |
| Manifest data               | Owner only; returns seat, class, display name, time and ticket number; no email, no account id.                                                                                                                                                                                       |
| Hiding from the top three   | Stores a flag in a server-only collection; passenger data is kept; each change is logged with author and time.                                                                                                                                                                        |
| Firestore rules             | New collections `topHidden`, `adminLog`, `liveFlightManual` are closed to clients; the rules test lists them. The rules test runs in CI (green).                                                                                                                                      |
| Injection into the page     | Admin and live pages write server values with `textContent` only.                                                                                                                                                                                                                     |
| Dependencies                | `npm audit --omit=dev` found 0 vulnerabilities in the root project and in `functions/`.                                                                                                                                                                                               |
| CI                          | CodeQL, dependency review and secret scanning checks were green on every merged PR.                                                                                                                                                                                                   |

## Not verified

- Behaviour under the real owner sign-in on the deployed Worker (needs a deploy and the owner's browser).
- GitHub code-scanning and Dependabot alert lists: the integration used here has no access to them. Check the Security tab.
- Private vulnerability reporting: confirm it is enabled in the repository Security settings (SECURITY.md relies on it).
- Browser push delivery on real devices (issues #47–#51).

## Known limits (accepted, not changed)

- The administrator client page is public static HTML; protection is on the server.
- No rate limit on `/flight-manual` beyond the 15 s cache and Cloudflare defaults.
- The main branch has no required checks and release PRs are merged by the bot: this is the owner's decision.
