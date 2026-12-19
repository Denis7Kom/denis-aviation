# Denis Aviation — repository instructions

## Workflow

- One issue, one branch from updated origin/main, one pull request to main.
- Use feat/, fix/, docs/ or chore/ prefixes and reference the issue.
- Never push directly to main, force-push, rewrite history, merge or close issues without explicit owner approval.
- Before implementation, propose affected files and functions and obtain approval.
- Preserve backup/pre-v4. Do not use it as a development branch.

## Sources of truth

Read README, CONTRIBUTING, RAD, SDD, DPD, roadmap and relevant TCS before changes. Read ACCESSIBILITY.md and the accessibility specification for UI changes; check CODEOWNERS and follow owner review. Until the engineering baseline is approved, existing code and owner-approved refinements in docs/FUTURE_VATSIM_PASSENGER_EXPERIENCE.md are evidence, not permission to implement. Resolve conflicts with the owner.

## Stack and constraints

Check package.json and deployment configuration for actual versions. Node 22+ and esbuild generate app.js from src; never edit the generated bundle directly. Preserve RU/EN/IT, relative GitHub Pages paths, accessibility, reduced motion and PWA behaviour. Do not add dependencies, paid services or external scripts without approval.

## Verification

Run npm ci, npm run check and relevant TCS cases; run npm run test:firestore-rules for rule changes. Report actual results and unverified browser, cloud and device checks. Update documentation with code in the same PR. Never claim a mock test proves production delivery.

## Security

Never commit credentials or personal request data. Use dedicated authorized test identities. Do not change cloud configuration or deploy without approval. Follow SECURITY.md.

## Pull requests

Include scope, requirement IDs, evidence, tests, limitations and rollback considerations. Use Closes #N only for completed scope and Refs #N for partial work.
