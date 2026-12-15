# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem.
Report it privately through **Security → Report a vulnerability** on this repository
(GitHub private vulnerability reporting).

Include the affected page or endpoint, steps to reproduce, and the impact you expect.
I reply within 7 days and will credit you in the fix unless you prefer otherwise.

## Scope

- The site at https://denis7kom.github.io/denis-aviation/
- Firestore security rules (`firestore.rules`)
- Cloud Functions in `functions/` and the Telegram worker in `telegram-notifier/`

Out of scope: third-party services (Firebase, Cloudflare, Telegram) themselves, and
denial of service by volume.

## How this repository is checked

| Check | What it does |
|---|---|
| CodeQL (`codeql.yml`) | Static analysis of JavaScript, Python and the workflows, on every PR and weekly |
| Dependency review | Blocks a PR that adds a dependency with a high or critical advisory |
| `npm audit` in CI | Fails on moderate or worse advisories in the Cloud Functions |
| Firestore rules tests | Run in the emulator with isolated identities on every push |
| Dependabot | Weekly updates for npm packages and GitHub Actions |
| Secret scanning + push protection | Blocks commits that contain known credential formats |
